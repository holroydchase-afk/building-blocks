// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-2 (docs/product/SPEC-SITE-REUSABLES.md, PR 1 Track A): the BUILT Storybook index has 0 entries named Easy View.
// The build takes about 15 s, so this test builds a fresh Storybook into a temp folder every run (a stale
// storybook-static/ can never give a false green) and runs inside `npm test` (test:scripts) locally and on CI.
// SITE_SB_INDEX=<path to index.json> reuses an index you just built instead. Written first (red) by qa-tdd, 2026-12-04.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const EASY = /easy ?view/i;

/** Ids of index entries whose name matches /easy ?view/i, as "id (name)". Throws on an index with 0 entries. */
export function easyViewEntries(index) {
  const entries = Object.values(index?.entries ?? {});
  if (entries.length === 0) throw new Error("0 entries in index.json: the build produced nothing to check");
  return entries.filter((e) => EASY.test(e.name ?? "")).map((e) => `${e.id} (${e.name})`);
}

let tmp = null;
let indexPath = process.env.SITE_SB_INDEX || null;

before(() => {
  if (indexPath) return;
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site2-sb-"));
  const r = spawnSync("npm", ["run", "build-storybook", "--", "-o", tmp, "--quiet"], {
    cwd: ROOT, encoding: "utf8", env: { ...process.env, STORYBOOK_DISABLE_TELEMETRY: "1" },
  });
  assert.equal(r.status, 0, `storybook build failed (exit ${r.status}):\n${(r.stderr || r.stdout).slice(-2000)}`);
  indexPath = path.join(tmp, "index.json");
});

after(() => { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); });

test("SITE-2 checker: a fixture index with one EasyView story fails naming that story id", () => {
  const fixture = { entries: {
    "native-button--primary": { id: "native-button--primary", name: "Primary", type: "story" },
    "native-button--easy-view": { id: "native-button--easy-view", name: "Easy View", type: "story" },
    "native-card--easyview": { id: "native-card--easyview", name: "EasyView", type: "story" },
  } };
  assert.deepEqual(easyViewEntries(fixture), ["native-button--easy-view (Easy View)", "native-card--easyview (EasyView)"]);
});

test("SITE-2 checker: an empty index fails with '0 entries', never passes quietly", () => {
  assert.throws(() => easyViewEntries({ entries: {} }), /0 entries/);
  assert.throws(() => easyViewEntries({}), /0 entries/);
});

test("SITE-2 built storybook index.json has 0 entries named Easy View", () => {
  assert.ok(fs.existsSync(indexPath), `index.json not found at ${indexPath}`);
  const found = easyViewEntries(JSON.parse(fs.readFileSync(indexPath, "utf8")));
  assert.deepEqual(found, [], `${found.length} Easy View entries left: ${found.join(", ")}`);
});
