#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Flake hunt: run the jest suite N times, each with `--json --outputFile`, then list every test
// that failed in any run (file and full name), how many runs it failed in, and the first line of
// its message, as a markdown table. Spec: FLAKE-1..FLAKE-8 in scripts/tests/flake-hunt.test.mjs.
//
//   node scripts/flake-hunt.mjs --runs 10 --out <dir> --report <file.md> [--note "..."] [-- <jest args>]
//   node scripts/flake-hunt.mjs --runs 3 --start 4 --out <dir>      # runs 4..6 into the same dir
//   node scripts/flake-hunt.mjs --from <dir> --report <file.md>     # aggregate runs already in <dir>
//
// Every run keeps run-NN.json (jest's own results) and run-NN.meta.json (exit code, seconds,
// load average at the start) in --out, so batches can run separately and be aggregated later.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function firstLine(text) {
  for (const line of String(text ?? "").split("\n")) {
    const t = line.trim();
    if (t) return t;
  }
  return "";
}

function rel(rootDir, file) {
  const r = path.relative(rootDir, file);
  return r.startsWith("..") ? file : r.split(path.sep).join("/");
}

/** Failing tests in one jest `--json` result, with repo-relative file paths. */
export function parseJestJson(json, rootDir = REPO) {
  const failures = [];
  for (const suite of json.testResults ?? []) {
    const file = rel(rootDir, suite.name);
    const failed = (suite.assertionResults ?? []).filter((a) => a.status === "failed");
    for (const a of failed) {
      const name = a.fullName || [...(a.ancestorTitles ?? []), a.title].join(" ");
      failures.push({ file, name, message: firstLine((a.failureMessages ?? [])[0]) });
    }
    if (suite.status === "failed" && failed.length === 0) {
      failures.push({ file, name: "(suite failed to run)", message: firstLine(suite.message) });
    }
  }
  return {
    passed: json.numPassedTests ?? 0,
    failed: json.numFailedTests ?? 0,
    total: json.numTotalTests ?? 0,
    failures,
  };
}

/** One row per failing test: how many runs it failed in and which. Most frequent first. */
export function aggregate(runs) {
  const rows = new Map();
  for (const run of runs) {
    for (const f of run.failures ?? []) {
      const key = `${f.file}\u0000${f.name}`;
      if (!rows.has(key)) rows.set(key, { file: f.file, name: f.name, count: 0, runs: [], message: f.message });
      const row = rows.get(key);
      if (!row.runs.includes(run.index)) {
        row.runs.push(run.index);
        row.count += 1;
      }
    }
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.file.localeCompare(b.file) || a.name.localeCompare(b.name));
}

// Backslashes first, so an escaped pipe cannot be undone by a backslash before it.
function cell(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\s+/g, " ").slice(0, 160);
}

/** The markdown report: per-test table (or "none found"), then one line per run. */
export function renderReport(runs, { title = "Flake hunt", note = "" } = {}) {
  const lines = [`# ${title}`, ""];
  if (note) lines.push(note, "");
  const errored = runs.filter((r) => !r.ok);
  const rows = aggregate(runs.filter((r) => r.ok));
  const failedRuns = runs.filter((r) => r.ok && r.failures.length > 0).length;
  lines.push(`Runs: ${runs.length}. Runs with a failure: ${failedRuns} of ${runs.length}. Runs that wrote no results: ${errored.length}.`, "");
  const empty = runs.filter((r) => r.ok && r.total === 0);
  for (const r of errored) lines.push(`- Run ${r.index} wrote no results (exit ${r.exitCode}).`);
  for (const r of empty) lines.push(`- Run ${r.index} ran no tests (check the jest arguments).`);
  if (errored.length || empty.length) lines.push("");
  if (runs.length === 0) {
    lines.push("No runs found, so nothing was checked.", "");
  } else if (rows.length === 0 && errored.length === 0 && empty.length === 0) {
    lines.push(`No failing tests in ${runs.length} run${runs.length === 1 ? "" : "s"}.`, "");
  } else if (rows.length > 0) {
    lines.push("| File | Test | Failed in | Runs | First message |", "|---|---|---|---|---|");
    for (const row of rows) {
      lines.push(`| ${cell(row.file)} | ${cell(row.name)} | ${row.count} of ${runs.length} | ${row.runs.join(", ")} | ${cell(row.message)} |`);
    }
    lines.push("");
  }
  lines.push("| Run | Passed | Failed | Total | Seconds | Load (1 min) at start |", "|---|---|---|---|---|---|");
  for (const r of runs) {
    const load = (r.load ?? [0])[0] ?? 0;
    lines.push(`| ${r.index} | ${r.ok ? r.passed : "-"} | ${r.ok ? r.failed : "-"} | ${r.ok ? r.total : "-"} | ${Number(r.seconds ?? 0).toFixed(1)} | ${load.toFixed(2)} |`);
  }
  lines.push("");
  return lines.join("\n");
}

const pad = (n) => String(n).padStart(2, "0");

function readRun(dir, index, rootDir) {
  const file = path.join(dir, `run-${pad(index)}.json`);
  const metaFile = path.join(dir, `run-${pad(index)}.meta.json`);
  let meta = {};
  try {
    if (fs.existsSync(metaFile)) meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
  } catch {
    meta = {}; // a cut-short meta file loses its timing, not the run
  }
  const base = { index, exitCode: meta.exitCode ?? null, seconds: meta.seconds ?? 0, load: meta.load ?? [0, 0, 0] };
  if (!fs.existsSync(file)) return { ...base, ok: false, passed: 0, failed: 0, total: 0, failures: [] };
  try {
    return { ...base, ok: true, ...parseJestJson(JSON.parse(fs.readFileSync(file, "utf8")), rootDir) };
  } catch {
    return { ...base, ok: false, passed: 0, failed: 0, total: 0, failures: [] };
  }
}

/** Every run-NN in a folder written by hunt(), in run order. */
export function readRunDir(dir, rootDir = REPO) {
  const indexes = fs
    .readdirSync(dir)
    .map((f) => /^run-(\d+)\.(?:meta\.)?json$/.exec(f))
    .filter(Boolean)
    .map((m) => Number(m[1]));
  return [...new Set(indexes)].sort((a, b) => a - b).map((i) => readRun(dir, i, rootDir));
}

/** The real runner: one jest process per run, results to `outputFile`. */
export function jestRunner(jestArgs = [], logDir = null) {
  return ({ index, outputFile }) =>
    new Promise((resolve) => {
      const args = [path.join(REPO, "node_modules/jest/bin/jest.js"), "--ci", "--json", "--outputFile", outputFile, ...jestArgs];
      const log = logDir ? fs.openSync(path.join(logDir, `run-${pad(index)}.log`), "w") : "ignore";
      const child = spawn(process.execPath, args, { cwd: REPO, stdio: ["ignore", log, log] });
      child.on("close", (code, signal) => {
        if (typeof log === "number") fs.closeSync(log);
        resolve({ exitCode: code ?? (signal ? 128 : 1) });
      });
    });
}

/** Run the suite `runs` times (numbered from `start`), keeping each run's JSON and meta in outDir. */
export async function hunt({ runs, start = 1, outDir, rootDir = REPO, runner, now = Date.now, loadavg = os.loadavg, onRun = () => {} }) {
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  for (let index = start; index < start + runs; index += 1) {
    const outputFile = path.join(outDir, `run-${pad(index)}.json`);
    // A reused --out folder may hold this run number from an earlier hunt: clear it, so a jest
    // crash that writes nothing is a run error, not the old run's results.
    fs.rmSync(outputFile, { force: true });
    const load = loadavg();
    const t0 = now();
    const { exitCode } = await runner({ index, outputFile });
    const seconds = (now() - t0) / 1000;
    fs.writeFileSync(path.join(outDir, `run-${pad(index)}.meta.json`), JSON.stringify({ exitCode, seconds, load }) + "\n");
    const run = readRun(outDir, index, rootDir);
    results.push(run);
    onRun(run);
  }
  return results;
}

export function parseArgs(argv) {
  const opts = { runs: 10, out: null, report: null, start: 1, from: null, note: "", jestArgs: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === "--") {
      opts.jestArgs = argv.slice(i + 1);
      break;
    } else if (a === "--runs" || a === "--start") {
      const n = Number(next());
      if (!Number.isInteger(n) || n < 1) throw new Error(`${a} must be a whole number of 1 or more`);
      opts[a.slice(2)] = n;
    } else if (a === "--out" || a === "--report" || a === "--from" || a === "--note") {
      opts[a.slice(2)] = next();
    } else {
      throw new Error(`unknown option ${a}`);
    }
  }
  return opts;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`flake-hunt: ${e.message}`);
    process.exit(2);
  }
  let runs;
  if (opts.from) {
    runs = readRunDir(path.resolve(opts.from));
  } else {
    const outDir = path.resolve(opts.out ?? fs.mkdtempSync(path.join(os.tmpdir(), "flake-hunt-")));
    console.log(`flake-hunt: ${opts.runs} run(s) into ${outDir}`);
    runs = await hunt({
      runs: opts.runs,
      start: opts.start,
      outDir,
      runner: jestRunner(opts.jestArgs, outDir),
      onRun: (r) => console.log(`run ${r.index}: ${r.ok ? `${r.passed} passed, ${r.failed} failed` : `no results (exit ${r.exitCode})`} in ${r.seconds.toFixed(1)} s`),
    });
  }
  const md = renderReport(runs, { note: opts.note });
  if (opts.report) fs.writeFileSync(opts.report, md);
  else process.stdout.write(md);
  const bad = runs.length === 0 || runs.some((r) => !r.ok || r.total === 0 || r.failures.length > 0);
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
