// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-FLOOR (queue item 21, Dec 19): a recorded coverage floor that can only go up. The floor file
// (scripts/coverage-floor.json) is data; scripts/check-coverage.mjs reads jest's coverage-summary.json and fails when the
// total or any src/<folder> drops below its floor on lines, statements, functions or branches.
// Written first (red), before the script and the floor file existed.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { METRICS, folderOf, summarize, checkFloor, raiseFloor, floorFrom } from "../check-coverage.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "check-coverage.mjs");
const FLOOR = path.join(ROOT, "scripts", "coverage-floor.json");

const m = (covered, total) => ({ total, covered, skipped: 0, pct: total === 0 ? 100 : Math.round((covered / total) * 10000) / 100 });
const file = (l, s, f, b) => ({ lines: m(...l), statements: m(...s), functions: m(...f), branches: m(...b) });

// A small jest coverage-summary.json: two folders, one root-level file, absolute paths as jest writes them.
function summaryFixture(root = "/repo") {
  return {
    total: file([0, 0], [0, 0], [0, 0], [0, 0]), // jest's own total is ignored; the script sums the files
    [`${root}/src/native/a.ts`]: file([8, 10], [8, 10], [2, 4], [1, 2]),
    [`${root}/src/native/components/b.tsx`]: file([10, 10], [10, 10], [4, 4], [2, 2]),
    [`${root}/src/media/c.ts`]: file([3, 4], [3, 4], [1, 1], [0, 0]),
  };
}

test("COV-FLOOR-1 METRICS are the four jest measures", () => {
  assert.deepEqual([...METRICS].sort(), ["branches", "functions", "lines", "statements"]);
});

test("COV-FLOOR-2 folderOf groups by the folder right under src/", () => {
  assert.equal(folderOf("/repo/src/native/components/_internal/x.ts", "/repo"), "src/native");
  assert.equal(folderOf("/repo/src/app-kit/format.ts", "/repo"), "src/app-kit");
  assert.equal(folderOf("src/media/expo/y.ts", "/repo"), "src/media");
  assert.equal(folderOf("/repo/src/index.ts", "/repo"), "src");
  assert.equal(folderOf("/repo/tests/cli/helpers.ts", "/repo"), null, "files outside src/ are not part of the floor");
});

test("COV-FLOOR-3 summarize sums covered and total per folder and overall, from the files (not jest's total row)", () => {
  const s = summarize(summaryFixture(), "/repo");
  assert.deepEqual(Object.keys(s.folders).sort(), ["src/media", "src/native"]);
  assert.equal(s.folders["src/native"].lines, 90); // 18 / 20
  assert.equal(s.folders["src/native"].functions, 75); // 6 / 8
  assert.equal(s.folders["src/native"].branches, 75); // 3 / 4
  assert.equal(s.folders["src/media"].branches, 100, "no branches at all counts as fully covered");
  assert.equal(s.total.lines, 87.5); // 21 / 24
  assert.equal(s.total.functions, 77.77, "rounded down to two places, never up");
  assert.equal(s.total.branches, 75);
});

test("COV-FLOOR-4 checkFloor passes at or above the floor and names every drop", () => {
  const actual = summarize(summaryFixture(), "/repo");
  assert.deepEqual(checkFloor(actual, floorFrom(actual)), [], "a floor taken from the same run passes");
  const floor = floorFrom(actual);
  floor.total.lines = 90;
  floor.folders["src/native"].branches = 80;
  const drops = checkFloor(actual, floor);
  assert.equal(drops.length, 2);
  assert.match(drops.join("\n"), /total lines 87\.5% is below the floor 90%/);
  assert.match(drops.join("\n"), /src\/native branches 75% is below the floor 80%/);
});

test("COV-FLOOR-5 a folder with a floor but no measured files fails, so a floor cannot be dodged by skipping it", () => {
  const actual = summarize(summaryFixture(), "/repo");
  const floor = floorFrom(actual);
  floor.folders["src/upload"] = { lines: 50, statements: 50, functions: 50, branches: 50 };
  assert.match(checkFloor(actual, floor).join("\n"), /src\/upload has a floor but no files were measured/);
});

test("COV-FLOOR-6 a new folder without a floor passes (it gets one on the next raise)", () => {
  const actual = summarize(summaryFixture(), "/repo");
  const floor = floorFrom(actual);
  delete floor.folders["src/media"];
  assert.deepEqual(checkFloor(actual, floor), []);
});

test("COV-FLOOR-7 a floor missing a metric or holding a non-number is refused, not silently passed", () => {
  const actual = summarize(summaryFixture(), "/repo");
  const floor = floorFrom(actual);
  delete floor.total.branches;
  assert.throws(() => checkFloor(actual, floor), /total.*branches/);
  const floor2 = floorFrom(actual);
  floor2.folders["src/native"].lines = "90";
  assert.throws(() => checkFloor(actual, floor2), /src\/native.*lines/);
});

test("COV-FLOOR-8 raiseFloor only ever goes up, and adds new folders", () => {
  const actual = summarize(summaryFixture(), "/repo");
  const floor = floorFrom(actual);
  floor.total.lines = 99; // higher than measured: kept
  floor.folders["src/native"].branches = 10; // lower than measured: raised
  delete floor.folders["src/media"]; // new folder: added
  floor.folders["src/upload"] = { lines: 50, statements: 50, functions: 50, branches: 50 }; // not measured: kept
  const raised = raiseFloor(actual, floor);
  assert.equal(raised.total.lines, 99);
  assert.equal(raised.folders["src/native"].branches, 75);
  assert.deepEqual(raised.folders["src/media"], actual.folders["src/media"]);
  assert.deepEqual(raised.folders["src/upload"], { lines: 50, statements: 50, functions: 50, branches: 50 });
  assert.equal(floor.folders["src/native"].branches, 10, "the input floor is not mutated");
});

function runCli(args, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cov-floor-"));
  try {
    for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), typeof body === "string" ? body : JSON.stringify(body));
    const r = spawnSync(process.execPath, [SCRIPT, "--root", "/repo", ...args.map((a) => a.replace("{dir}", dir))], { cwd: ROOT, encoding: "utf8" });
    const after = Object.fromEntries(fs.readdirSync(dir).map((n) => [n, fs.readFileSync(path.join(dir, n), "utf8")]));
    return { ...r, after };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("COV-FLOOR-9 the CLI exits 0 at the floor, 1 below it (naming the drop), 2 when a file is missing", () => {
  const summary = summaryFixture();
  const floor = floorFrom(summarize(summary, "/repo"));
  const ok = runCli(["--summary", "{dir}/s.json", "--floor", "{dir}/f.json"], { "s.json": summary, "f.json": floor });
  assert.equal(ok.status, 0, ok.stderr + ok.stdout);
  const high = { ...floor, total: { ...floor.total, statements: 99 } };
  const bad = runCli(["--summary", "{dir}/s.json", "--floor", "{dir}/f.json"], { "s.json": summary, "f.json": high });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /total statements .* is below the floor 99%/);
  const missing = runCli(["--summary", "{dir}/nope.json", "--floor", "{dir}/f.json"], { "f.json": floor });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /nope\.json/);
});

test("COV-FLOOR-10 --raise rewrites the floor file upward only and keeps its other fields", () => {
  const summary = summaryFixture();
  const floor = { note: "keep me", ...floorFrom(summarize(summary, "/repo")) };
  floor.folders["src/native"].lines = 1;
  floor.total.branches = 99;
  const r = runCli(["--summary", "{dir}/s.json", "--floor", "{dir}/f.json", "--raise"], { "s.json": summary, "f.json": floor });
  assert.equal(r.status, 1, "still fails: the total branches floor (99) is above the run, and raising never lowers it");
  const written = JSON.parse(r.after["f.json"]);
  assert.equal(written.note, "keep me");
  assert.equal(written.folders["src/native"].lines, 90);
  assert.equal(written.total.branches, 99);
});

test("COV-FLOOR-11 the recorded floor file holds the total and every src folder, each metric a number from 0 to 100", () => {
  const floor = JSON.parse(fs.readFileSync(FLOOR, "utf8"));
  // Folders holding library source (src/docs holds only Markdown, so it has nothing to measure).
  const hasSource = (dir) => fs.readdirSync(dir, { withFileTypes: true }).some((d) =>
    d.isDirectory() ? !["__tests__", "stories"].includes(d.name) && hasSource(path.join(dir, d.name)) : /\.tsx?$/.test(d.name) && !/\.(stories|d)\.tsx?$/.test(d.name));
  const srcFolders = fs.readdirSync(path.join(ROOT, "src"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && hasSource(path.join(ROOT, "src", d.name))).map((d) => `src/${d.name}`);
  assert.ok(srcFolders.length >= 10, "found the src folders");
  for (const f of srcFolders) assert.ok(floor.folders[f], `${f} has a floor`);
  for (const [name, row] of [["total", floor.total], ...Object.entries(floor.folders)]) {
    for (const k of METRICS) assert.ok(typeof row[k] === "number" && row[k] >= 0 && row[k] <= 100, `${name} ${k} is a number 0..100`);
  }
});

test("COV-FLOOR-12 jest measures every src source file (tests and stories aside), so an untested file counts as 0, not as absent", () => {
  const cfg = createRequire(import.meta.url)(path.join(ROOT, "jest.config.cjs"));
  assert.ok(Array.isArray(cfg.collectCoverageFrom), "collectCoverageFrom is set");
  assert.ok(cfg.collectCoverageFrom.includes("src/**/*.{ts,tsx}"));
  assert.ok(cfg.collectCoverageFrom.every((g) => g === "src/**/*.{ts,tsx}" || /__tests__|stories|\.d\.ts/.test(g)), "the only exclusions are tests, stories and type declarations");
});

test("COV-FLOOR-13 npm has a script that runs coverage and then the floor check", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.match(pkg.scripts["test:coverage"] ?? "", /jest .*--coverage.*json-summary.*&& node scripts\/check-coverage\.mjs/);
});

test("COV-FLOOR-14 npm test enforces the floor: jest runs with coverage and the check runs before the script tests", () => {
  // Measured Dec 19 on this shared machine: plain jest 191 s, jest with coverage 193 to 256 s, so the floor rides in npm test.
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.match(pkg.scripts.test ?? "", /^jest --ci --coverage .*json-summary.* && node scripts\/check-coverage\.mjs && npm run test:scripts$/);
});

// Post-build (qa-tdd, Dec 20): boundaries the build left untested.
test("COV-FLOOR-15 a figure exactly at the floor passes and one hundredth below fails, on every metric", () => {
  const actual = summarize(summaryFixture(), "/repo");
  for (const k of METRICS) {
    const at = floorFrom(actual);
    assert.deepEqual(checkFloor(actual, at), [], `${k} at the floor passes`);
    const above = floorFrom(actual);
    above.total[k] = Math.round((actual.total[k] + 0.01) * 100) / 100;
    assert.equal(checkFloor(actual, above).length, 1, `${k} one hundredth below the floor fails`);
  }
});

test("COV-FLOOR-16 percentages round down for every fraction, so a floor taken from a run never sits above it", () => {
  for (let total = 1; total <= 300; total += 1) {
    for (const covered of [1, Math.floor(total / 3), Math.floor((2 * total) / 3), total - 1]) {
      if (covered < 0 || covered > total) continue;
      const s = summarize({ "/repo/src/x/a.ts": file([covered, total], [covered, total], [covered, total], [covered, total]) }, "/repo");
      const exact = (covered / total) * 100;
      assert.ok(s.total.lines <= exact + 1e-9 && s.total.lines > exact - 0.01, `${covered}/${total} -> ${s.total.lines}`);
    }
  }
});

test("COV-FLOOR-17 floors of 0 and 100 behave: 0 always passes, 100 passes only full coverage", () => {
  const actual = summarize(summaryFixture(), "/repo");
  const zero = { total: { lines: 0, statements: 0, functions: 0, branches: 0 }, folders: {} };
  assert.deepEqual(checkFloor(actual, zero), []);
  const full = { total: { lines: 0, statements: 0, functions: 0, branches: 0 }, folders: { "src/media": { lines: 0, statements: 0, functions: 0, branches: 100 } } };
  assert.deepEqual(checkFloor(actual, full), [], "src/media has no branches, so 100% branches");
  full.folders["src/native"] = { lines: 100, statements: 0, functions: 0, branches: 0 };
  assert.match(checkFloor(actual, full).join("\n"), /src\/native lines 90% is below the floor 100%/);
});

test("COV-FLOOR-18 Windows-style relative paths group like posix ones; paths outside the root or in a look-alike folder do not count", () => {
  assert.equal(folderOf("src\\media\\expo\\y.ts", "/repo"), "src/media");
  assert.equal(folderOf("/elsewhere/src/native/a.ts", "/repo"), null);
  assert.equal(folderOf("/repo/srcx/a.ts", "/repo"), null);
  assert.equal(folderOf("/repo/src", "/repo"), null);
});

test("COV-FLOOR-19 BUG-1 a coverage row that is not a count (not a number, negative, covered above total) is refused, not passed", () => {
  const floor = { total: { lines: 99, statements: 0, functions: 0, branches: 0 }, folders: {} };
  const rows = [
    { lines: { covered: "abc", total: 10 } },
    { lines: { covered: -5, total: 10 } },
    { lines: { covered: 20, total: 10 } },
    { lines: { covered: 5, total: Number.NaN } },
  ];
  for (const bad of rows) {
    const summary = { "/repo/src/native/a.ts": { ...file([1, 10], [1, 10], [1, 10], [1, 10]), ...bad } };
    let drops;
    assert.throws(() => { drops = checkFloor(summarize(summary, "/repo"), floor); }, /src\/native\/a\.ts.*lines/, `refused: ${JSON.stringify(bad)} (got drops ${JSON.stringify(drops)})`);
  }
  const r = runCli(["--summary", "{dir}/s.json", "--floor", "{dir}/f.json"], { "s.json": { "/repo/src/native/a.ts": { ...file([1, 10], [1, 10], [1, 10], [1, 10]), lines: { covered: "abc", total: 10 } } }, "f.json": floor });
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

test("COV-FLOOR-20 BUG-2 a summary with no files under src/ is refused (wrong --root or coverage scope), not passed at 100%", () => {
  const floor = { total: { lines: 99, statements: 99, functions: 99, branches: 99 }, folders: {} };
  for (const summary of [{}, { total: file([1, 100], [1, 100], [1, 100], [1, 100]) }, { "/elsewhere/src/native/a.ts": file([1, 100], [1, 100], [1, 100], [1, 100]) }]) {
    assert.throws(() => checkFloor(summarize(summary, "/repo"), floor), /no files under src/, JSON.stringify(Object.keys(summary)));
  }
});

test("COV-FLOOR-21 BUG-3 --raise with a malformed floor leaves the floor file untouched and exits 2", () => {
  const summary = summaryFixture();
  const floor = floorFrom(summarize(summary, "/repo"));
  floor.folders["src/native"] = { lines: 1 }; // three metrics missing
  const before = JSON.stringify(floor);
  const r = runCli(["--summary", "{dir}/s.json", "--floor", "{dir}/f.json", "--raise"], { "s.json": summary, "f.json": floor });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /src\/native/);
  assert.equal(r.after["f.json"], before, "the floor file is not rewritten (no null figures written into it)");
});
