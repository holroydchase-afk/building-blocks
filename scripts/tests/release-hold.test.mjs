// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Release hold tests (docs/product/SPEC-LEAN-CORE-WAVE2.md, QA-R1). Written first (red) by qa-tdd, 2026-12-06; moved verbatim out of lean-core-wave2.test.mjs so PR 0 can land alone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const mk = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

// ---- release hold -----------------------------------------------------------------------------------------------------------------
// Chase: one breaking release carries everything, so no tag until themes step 2. The marker docs/RELEASE-HOLD.md pauses release.yml
// (scheduled and by hand). The test runs the workflow's own shell with a fake gh in a throwaway git repo.
function releaseScript() {
  const y = read(".github/workflows/release.yml");
  const m = y.match(/run: \|\n((?: {10}.*\n?|\n)+)/);
  assert.ok(m, "no run block found in release.yml");
  return m[1].split("\n").map((l) => l.slice(10)).join("\n");
}
function runRelease({ hold }) {
  const dir = mk("hold-");
  const bin = path.join(dir, "bin"); fs.mkdirSync(bin);
  const log = path.join(dir, "gh.log");
  fs.writeFileSync(path.join(bin, "gh"), `#!/bin/sh\necho "$@" >> "${log}"\nif [ "$1" = api ]; then echo green; fi\n`, { mode: 0o755 });
  const g = (...a) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { cwd: dir, encoding: "utf8" });
  g("init", "-q", "-b", "main");
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "a.txt"), "1"); g("add", "."); g("commit", "-qm", "one"); g("tag", "v0.2.0");
  fs.writeFileSync(path.join(dir, "a.txt"), "2");
  if (hold) fs.writeFileSync(path.join(dir, "docs", "RELEASE-HOLD.md"), "Held until themes step 2.\n");
  g("add", "."); g("commit", "-qm", "two");
  const r = spawnSync("bash", ["-c", releaseScript()], { cwd: dir, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GH_REPO: "o/r", BUMP: "patch", GITHUB_STEP_SUMMARY: path.join(dir, "summary.md") } });
  const calls = fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "";
  fs.rmSync(dir, { recursive: true, force: true });
  return { r, calls };
}

test("RELEASE-HOLD control: with no marker file and a green head, release.yml creates the next patch release", () => {
  const { r, calls } = runRelease({ hold: false });
  assert.equal(r.status, 0, r.stderr);
  assert.match(calls, /release create v0\.2\.1/);
});

test("RELEASE-HOLD with docs/RELEASE-HOLD.md present, release.yml exits 0, says it is held, and never calls gh release create", () => {
  const { r, calls } = runRelease({ hold: true });
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(calls, /release create/);
  assert.match(r.stdout, /held/i);
  assert.match(r.stdout, /RELEASE-HOLD/);
});

test("RELEASE-HOLD the workflow comment tells a reader how to lift the hold (delete the marker)", () => {
  assert.match(read(".github/workflows/release.yml"), /RELEASE-HOLD\.md/);
});
