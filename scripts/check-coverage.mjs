#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-FLOOR (queue item 21, Dec 19): coverage can only go up. Reads jest's coverage-summary.json, sums it per folder
// right under src/ and overall (from the files, not jest's own total row, so files outside src/ never count), and fails
// when any lines, statements, functions or branches figure drops below scripts/coverage-floor.json. The floor file is
// data: --raise rewrites it to the higher of floor and run, never lower.
//   npm run test:coverage                       (jest with coverage, then this check)
//   node scripts/check-coverage.mjs [--summary coverage/coverage-summary.json] [--floor scripts/coverage-floor.json]
//                                   [--root <repo>] [--raise]
// Exit 0 at or above the floor, 1 below it (each drop named), 2 a file is missing or unreadable, or the floor is malformed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const METRICS = Object.freeze(["lines", "statements", "functions", "branches"]);

/** Two decimal places, rounded down, so a floor taken from a run never sits above that run. */
const down2 = (n) => Math.floor(n * 100 + 1e-9) / 100;

/** "src/<folder>" for a file under src/<folder>/, "src" for a file directly in src/, null outside src/. */
export function folderOf(file, root) {
  const rel = path.isAbsolute(file) ? path.relative(root, file) : file;
  const parts = rel.split(/[\\/]/);
  if (parts[0] !== "src" || parts.length < 2) return null;
  return parts.length === 2 ? "src" : `src/${parts[1]}`;
}

/** Percent per metric, per folder and overall, from a jest coverage-summary.json object. */
export function summarize(summary, root) {
  const sums = { total: undefined, folders: {} };
  const add = (bucket, key, counts) => {
    const b = (bucket[key] ??= Object.fromEntries(METRICS.map((k) => [k, { covered: 0, total: 0 }])));
    for (const k of METRICS) {
      b[k].covered += counts[k].covered;
      b[k].total += counts[k].total;
    }
  };
  for (const [file, row] of Object.entries(summary)) {
    if (file === "total") continue;
    const folder = folderOf(file, root);
    if (!folder) continue;
    // A row that is not a count would sum to NaN (which compares false, so it would pass) or above 100%: refuse it.
    const counts = Object.fromEntries(METRICS.map((k) => {
      const covered = Number(row?.[k]?.covered ?? 0);
      const total = Number(row?.[k]?.total ?? 0);
      if (!Number.isFinite(covered) || !Number.isFinite(total) || covered < 0 || total < 0 || covered > total) {
        throw new Error(`coverage row for ${file} has a bad ${k} count (covered ${row?.[k]?.covered}, total ${row?.[k]?.total})`);
      }
      return [k, { covered, total }];
    }));
    add(sums.folders, folder, counts);
    add(sums, "total", counts);
  }
  // No file under src/ means a wrong --root or a broken coverage scope; every figure would read 100%, so refuse it.
  if (!sums.total) throw new Error(`no files under src/ were measured (is --root ${root} right, and does jest collect coverage from src/?)`);
  const pct = (b) => Object.fromEntries(METRICS.map((k) => [k, b[k].total === 0 ? 100 : down2((b[k].covered / b[k].total) * 100)]));
  return {
    total: pct(sums.total),
    folders: Object.fromEntries(Object.keys(sums.folders).sort().map((f) => [f, pct(sums.folders[f])])),
  };
}

function assertRow(name, row) {
  if (!row || typeof row !== "object") throw new Error(`floor for ${name} is missing`);
  for (const k of METRICS) {
    if (typeof row[k] !== "number" || !Number.isFinite(row[k])) throw new Error(`floor for ${name} has no number for ${k}`);
  }
}

function assertFloor(floor) {
  assertRow("total", floor?.total);
  for (const [f, row] of Object.entries(floor.folders ?? {})) assertRow(f, row);
}

/** Every drop below the floor, as a sentence. Throws on a malformed floor rather than passing it. */
export function checkFloor(actual, floor) {
  assertFloor(floor);
  const drops = [];
  const cmp = (name, got, want) => {
    for (const k of METRICS) if (got[k] < want[k]) drops.push(`${name} ${k} ${got[k]}% is below the floor ${want[k]}%`);
  };
  cmp("total", actual.total, floor.total);
  for (const [f, want] of Object.entries(floor.folders ?? {})) {
    const got = actual.folders[f];
    if (!got) drops.push(`${f} has a floor but no files were measured (was it removed from coverage?)`);
    else cmp(f, got, want);
  }
  return drops;
}

/** A floor taken from a run (the shape the floor file stores). */
export function floorFrom(actual) {
  return {
    total: { ...actual.total },
    folders: Object.fromEntries(Object.entries(actual.folders).map(([f, r]) => [f, { ...r }])),
  };
}

/** The higher of floor and run for every figure; new folders added, unmeasured ones kept. The input is not changed.
 *  Throws on a malformed floor, so --raise never writes a missing figure back as null. */
export function raiseFloor(actual, floor) {
  assertFloor(floor);
  const up = (want, got) => Object.fromEntries(METRICS.map((k) => [k, got ? Math.max(want[k], got[k]) : want[k]]));
  const folders = {};
  for (const f of new Set([...Object.keys(floor.folders ?? {}), ...Object.keys(actual.folders)])) {
    const want = floor.folders?.[f];
    folders[f] = want ? up(want, actual.folders[f]) : { ...actual.folders[f] };
  }
  return { ...floor, total: up(floor.total, actual.total), folders: Object.fromEntries(Object.keys(folders).sort().map((f) => [f, folders[f]])) };
}

function arg(argv, name, fallback) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw Object.assign(new Error(`cannot read ${file}: ${e.code ?? e.message}`), { exit: 2 });
  }
}

export function main(argv = process.argv.slice(2)) {
  const root = path.resolve(arg(argv, "--root", process.cwd()));
  const summaryFile = arg(argv, "--summary", path.join("coverage", "coverage-summary.json"));
  const floorFile = arg(argv, "--floor", path.join("scripts", "coverage-floor.json"));
  try {
    const actual = summarize(readJson(summaryFile), root);
    let floor = readJson(floorFile);
    if (argv.includes("--raise")) {
      floor = raiseFloor(actual, floor);
      fs.writeFileSync(floorFile, `${JSON.stringify(floor, null, 2)}\n`);
    }
    const drops = checkFloor(actual, floor);
    const t = actual.total;
    if (drops.length) {
      for (const d of drops) process.stderr.write(`coverage: ${d}\n`);
      process.stderr.write(`coverage: below the floor in ${floorFile}. Add tests; do not lower the floor or exclude files.\n`);
      return 1;
    }
    process.stdout.write(`coverage: at or above the floor (total lines ${t.lines}%, statements ${t.statements}%, functions ${t.functions}%, branches ${t.branches}%; ${Object.keys(actual.folders).length} folders)\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`coverage: ${e.message}\n`);
    return 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exitCode = main();
