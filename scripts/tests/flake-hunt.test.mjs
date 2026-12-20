// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FLAKE-1..FLAKE-8: scripts/flake-hunt.mjs runs the jest suite N times, collects every failing
// test by file and full name, and writes a markdown table. These tests use a fake runner: no
// real jest runs here.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseJestJson, aggregate, renderReport, hunt, parseArgs, readRunDir } from "../flake-hunt.mjs";

const ROOT = "/repo";

function jestJson({ failures = [], suiteErrors = [], passed = 3 } = {}) {
  const byFile = new Map();
  for (const f of failures) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push({ ancestorTitles: [], title: f.name, fullName: f.name, status: "failed", failureMessages: [f.message ?? "Error: boom\n    at x"] });
  }
  const testResults = [...byFile].map(([file, assertionResults]) => ({ name: path.join(ROOT, file), status: "failed", message: "", assertionResults }));
  for (const s of suiteErrors) testResults.push({ name: path.join(ROOT, s.file), status: "failed", message: s.message, assertionResults: [] });
  testResults.push({ name: path.join(ROOT, "tests/ok.test.ts"), status: "passed", message: "", assertionResults: Array.from({ length: passed }, (_, i) => ({ title: `ok ${i}`, fullName: `ok ${i}`, status: "passed", failureMessages: [] })) });
  return {
    success: failures.length === 0 && suiteErrors.length === 0,
    numTotalTests: passed + failures.length,
    numPassedTests: passed,
    numFailedTests: failures.length,
    numFailedTestSuites: byFile.size + suiteErrors.length,
    numRuntimeErrorTestSuites: suiteErrors.length,
    testResults,
  };
}

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "flake-hunt-"));
}

test("FLAKE-1 parseJestJson lists each failing test by repo-relative file and full name, with the first message line", () => {
  const run = parseJestJson(jestJson({ failures: [{ file: "src/a/__tests__/q.test.ts", name: "queue drains", message: "Error: condition never became true\n    at waitFor" }] }), ROOT);
  assert.equal(run.passed, 3);
  assert.equal(run.failed, 1);
  assert.equal(run.total, 4);
  assert.deepEqual(run.failures, [{ file: "src/a/__tests__/q.test.ts", name: "queue drains", message: "Error: condition never became true" }]);
});

test("FLAKE-2 a suite that failed to run (no assertions) is listed as its own row", () => {
  const run = parseJestJson(jestJson({ suiteErrors: [{ file: "tests/cli/x.test.ts", message: "\n  ● Test suite failed to run\n\n    Cannot find module" }] }), ROOT);
  assert.deepEqual(run.failures, [{ file: "tests/cli/x.test.ts", name: "(suite failed to run)", message: "● Test suite failed to run" }]);
});

test("FLAKE-3 aggregate counts how many runs each test failed in and which runs", () => {
  const a = { file: "a.test.ts", name: "one", message: "Error: x" };
  const b = { file: "b.test.ts", name: "two", message: "Error: y" };
  const rows = aggregate([
    { index: 1, failures: [a] },
    { index: 2, failures: [] },
    { index: 3, failures: [a, b] },
  ]);
  assert.deepEqual(rows.map((r) => [r.file, r.name, r.count, r.runs]), [
    ["a.test.ts", "one", 2, [1, 3]],
    ["b.test.ts", "two", 1, [3]],
  ]);
  assert.equal(rows[0].message, "Error: x");
});

test("FLAKE-4 renderReport writes a markdown table with escaped pipes and a per-run summary", () => {
  const runs = [
    { index: 1, ok: true, passed: 3, failed: 0, total: 3, seconds: 120.4, load: [3.1, 2.0, 1.5], failures: [] },
    { index: 2, ok: true, passed: 2, failed: 1, total: 3, seconds: 130, load: [6.2, 4, 3], failures: [{ file: "a.test.ts", name: "a | b", message: "Error: x|y" }] },
  ];
  const md = renderReport(runs, { title: "Flake hunt", note: "4-core box" });
  assert.match(md, /^# Flake hunt/m);
  assert.match(md, /4-core box/);
  assert.match(md, /\| File \| Test \| Failed in \| Runs \| First message \|/);
  assert.match(md, /\| a\.test\.ts \| a \\\| b \| 1 of 2 \| 2 \| Error: x\\\|y \|/);
  assert.match(md, /\| 2 \| 2 \| 1 \| 3 \| 130\.0 \| 6\.20 \|/);
  assert.match(md, /Runs with a failure: 1 of 2/);
});

test("FLAKE-4b a backslash in a test name or message is escaped too, so it cannot undo a pipe escape", () => {
  const runs = [
    { index: 1, ok: true, passed: 0, failed: 1, total: 1, seconds: 1, load: [0, 0, 0], failures: [{ file: "c.test.ts", name: "ends with \\", message: "path C:\\x|y" }] },
  ];
  const md = renderReport(runs, {});
  const row = md.split("\n").find((l) => l.startsWith("| c.test.ts"));
  assert.equal(row, "| c.test.ts | ends with \\\\ | 1 of 1 | 1 | path C:\\\\x\\|y |");
  assert.equal(row.split(/(?<!\\)\|/).length - 2, 5, "row still has exactly five cells");
});

test("FLAKE-5 renderReport says none found when every run passed", () => {
  const md = renderReport([{ index: 1, ok: true, passed: 3, failed: 0, total: 3, seconds: 1, load: [0, 0, 0], failures: [] }], {});
  assert.match(md, /No failing tests in 1 run\./);
  assert.doesNotMatch(md, /\| File \| Test \|/);
});

test("FLAKE-6 hunt calls the runner N times with its own --outputFile each, and keeps the JSON files", async () => {
  const dir = tmpDir();
  try {
    const calls = [];
    const runner = async ({ index, outputFile }) => {
      calls.push({ index, outputFile });
      const failures = index === 2 ? [{ file: "src/x/__tests__/t.test.ts", name: "flaky one" }] : [];
      fs.writeFileSync(outputFile, JSON.stringify(jestJson({ failures })));
      return { exitCode: failures.length ? 1 : 0 };
    };
    let t = 0;
    const runs = await hunt({ runs: 3, outDir: dir, rootDir: ROOT, runner, now: () => (t += 1000), loadavg: () => [1, 2, 3] });
    assert.deepEqual(calls.map((c) => c.index), [1, 2, 3]);
    assert.deepEqual(calls.map((c) => path.basename(c.outputFile)), ["run-01.json", "run-02.json", "run-03.json"]);
    for (const c of calls) assert.ok(fs.existsSync(c.outputFile));
    assert.deepEqual(runs.map((r) => r.failed), [0, 1, 0]);
    assert.equal(runs[1].failures[0].name, "flaky one");
    assert.equal(runs[0].seconds, 1);
    assert.deepEqual(runs[0].load, [1, 2, 3]);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, "run-02.meta.json"), "utf8"));
    assert.equal(meta.exitCode, 1);
    assert.deepEqual(readRunDir(dir, ROOT).map((r) => r.failed), [0, 1, 0]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-7 a run that writes no JSON (jest crashed) is kept as a run error, not dropped", async () => {
  const dir = tmpDir();
  try {
    const runner = async () => ({ exitCode: 137 });
    const runs = await hunt({ runs: 1, outDir: dir, rootDir: ROOT, runner, now: () => 0, loadavg: () => [0, 0, 0] });
    assert.equal(runs[0].ok, false);
    assert.equal(runs[0].exitCode, 137);
    const md = renderReport(runs, {});
    assert.match(md, /Run 1 wrote no results \(exit 137\)/);
    assert.doesNotMatch(md, /No failing tests/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-8 parseArgs reads --runs, --out, --report, --start, --from and passes the rest to jest", () => {
  assert.deepEqual(parseArgs(["--runs", "4", "--out", "logs", "--report", "r.md", "--start", "5", "--", "--maxWorkers=2", "tests/cli"]), {
    runs: 4, out: "logs", report: "r.md", start: 5, from: null, note: "", jestArgs: ["--maxWorkers=2", "tests/cli"],
  });
  assert.deepEqual(parseArgs(["--from", "logs", "--report", "r.md", "--note", "loaded box"]), {
    runs: 10, out: null, report: "r.md", start: 1, from: "logs", note: "loaded box", jestArgs: [],
  });
  assert.throws(() => parseArgs(["--runs", "0"]), /--runs/);
  assert.throws(() => parseArgs(["--bogus"]), /unknown/);
});

// Post-build tests (qa-tdd, Dec 20): boundaries, empty and error states the build revealed.

test("FLAKE-P1 parseArgs refuses negative, fractional, not-a-number and missing counts for --runs and --start", () => {
  for (const bad of [["--runs", "-1"], ["--runs", "2.5"], ["--runs", "ten"], ["--runs", ""], ["--start", "0"], ["--start", "-3"], ["--start", "NaN"]]) {
    assert.throws(() => parseArgs(bad), new RegExp(bad[0]), `should refuse ${bad.join(" ")}`);
  }
  assert.throws(() => parseArgs(["--runs"]), /--runs needs a value/);
  assert.throws(() => parseArgs(["--out"]), /--out needs a value/);
  assert.equal(parseArgs(["--runs", "1"]).runs, 1);
  assert.deepEqual(parseArgs(["--"]).jestArgs, []);
});

test("FLAKE-P2 a run whose JSON is cut short (jest killed mid-write) is a run error, not a clean run", () => {
  const dir = tmpDir();
  try {
    fs.writeFileSync(path.join(dir, "run-01.json"), '{"numPassedTests": 3, "testResults": [');
    fs.writeFileSync(path.join(dir, "run-01.meta.json"), JSON.stringify({ exitCode: 137, seconds: 2, load: [1, 1, 1] }));
    const runs = readRunDir(dir, ROOT);
    assert.equal(runs.length, 1);
    assert.equal(runs[0].ok, false);
    const md = renderReport(runs, {});
    assert.match(md, /Run 1 wrote no results \(exit 137\)/);
    assert.doesNotMatch(md, /No failing tests/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-P3 readRunDir orders runs numerically past 9 and ignores logs and other files", () => {
  const dir = tmpDir();
  try {
    for (const i of [10, 2, 1]) fs.writeFileSync(path.join(dir, `run-${String(i).padStart(2, "0")}.json`), JSON.stringify(jestJson({})));
    fs.writeFileSync(path.join(dir, "run-01.log"), "noise");
    fs.writeFileSync(path.join(dir, "hunt-report.md"), "# old");
    assert.deepEqual(readRunDir(dir, ROOT).map((r) => r.index), [1, 2, 10]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-P4 the same test failing twice in one run counts once for that run", () => {
  const a = { file: "a.test.ts", name: "dup", message: "Error: x" };
  const rows = aggregate([{ index: 1, failures: [a, a] }, { index: 2, failures: [a] }]);
  assert.deepEqual(rows.map((r) => [r.count, r.runs]), [[2, [1, 2]]]);
});

test("FLAKE-P5 a multi-line or very long name stays on one table row, cut to 160 characters", () => {
  const long = "x".repeat(400);
  const runs = [{ index: 1, ok: true, passed: 0, failed: 1, total: 1, seconds: 1, load: [0, 0, 0], failures: [{ file: "d.test.ts", name: "line one\nline two\ttab", message: long }] }];
  const md = renderReport(runs, {});
  const row = md.split("\n").find((l) => l.startsWith("| d.test.ts"));
  assert.ok(row, "row present");
  assert.match(row, /\| line one line two tab \|/);
  assert.match(row, new RegExp(`\\| ${"x".repeat(160)} \\|$`));
});

test("FLAKE-P6 a parsed failing assertion with no fullName falls back to its describe titles and title", () => {
  const json = {
    numPassedTests: 0, numFailedTests: 1, numTotalTests: 1,
    testResults: [{ name: path.join(ROOT, "e.test.ts"), status: "failed", message: "", assertionResults: [{ ancestorTitles: ["Queue", "retry"], title: "gives up", status: "failed", failureMessages: [] }] }],
  };
  assert.deepEqual(parseJestJson(json, ROOT).failures, [{ file: "e.test.ts", name: "Queue retry gives up", message: "" }]);
});

test("FLAKE-P7 a file outside the root keeps its absolute path instead of a ../ path", () => {
  const json = { testResults: [{ name: "/elsewhere/f.test.ts", status: "failed", message: "", assertionResults: [{ fullName: "f", status: "failed", failureMessages: ["Error: f"] }] }] };
  assert.equal(parseJestJson(json, ROOT).failures[0].file, "/elsewhere/f.test.ts");
});

test("FLAKE-P8 BUG-1 a crashed run in a reused --out folder is not reported from the last hunt's stale JSON", async () => {
  const dir = tmpDir();
  try {
    fs.writeFileSync(path.join(dir, "run-01.json"), JSON.stringify(jestJson({})));
    const runner = async () => ({ exitCode: 137 });
    const runs = await hunt({ runs: 1, outDir: dir, rootDir: ROOT, runner, now: () => 0, loadavg: () => [0, 0, 0] });
    assert.equal(runs[0].ok, false, "jest wrote nothing this run, so the run has no results");
    assert.doesNotMatch(renderReport(runs, {}), /No failing tests/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-P9 BUG-2 --from a folder with no runs (wrong or empty folder) is not a clean hunt", async () => {
  const { spawnSync } = await import("node:child_process");
  const dir = tmpDir();
  try {
    const script = new URL("../flake-hunt.mjs", import.meta.url).pathname;
    const res = spawnSync(process.execPath, [script, "--from", dir], { encoding: "utf8" });
    assert.notEqual(res.status, 0, "zero runs must not exit 0");
    assert.doesNotMatch(res.stdout, /No failing tests/);
    assert.doesNotMatch(renderReport([], {}), /No failing tests/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-P10 BUG-3 one cut-short meta file does not stop --from reading every other run", () => {
  const dir = tmpDir();
  try {
    fs.writeFileSync(path.join(dir, "run-01.json"), JSON.stringify(jestJson({})));
    fs.writeFileSync(path.join(dir, "run-01.meta.json"), '{"exitCode": 0, "sec');
    fs.writeFileSync(path.join(dir, "run-02.json"), JSON.stringify(jestJson({ failures: [{ file: "g.test.ts", name: "g" }] })));
    const runs = readRunDir(dir, ROOT);
    assert.deepEqual(runs.map((r) => [r.index, r.ok, r.failed]), [[1, true, 0], [2, true, 1]]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("FLAKE-P11 BUG-4 a run where jest found no tests (a mistyped path) is not a clean hunt", async () => {
  const { spawnSync } = await import("node:child_process");
  const dir = tmpDir();
  try {
    fs.writeFileSync(path.join(dir, "run-01.json"), JSON.stringify({ numPassedTests: 0, numFailedTests: 0, numTotalTests: 0, testResults: [] }));
    fs.writeFileSync(path.join(dir, "run-01.meta.json"), JSON.stringify({ exitCode: 0, seconds: 0.7, load: [0, 0, 0] }));
    const md = renderReport(readRunDir(dir, ROOT), {});
    assert.doesNotMatch(md, /No failing tests/);
    assert.match(md, /Run 1 ran no tests/);
    const script = new URL("../flake-hunt.mjs", import.meta.url).pathname;
    const res = spawnSync(process.execPath, [script, "--from", dir], { encoding: "utf8" });
    assert.notEqual(res.status, 0, "a hunt that ran no tests must not exit 0");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
