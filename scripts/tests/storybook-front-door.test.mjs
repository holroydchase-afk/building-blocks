// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SB-10, SB-11, SB-13 (docs/product/SPEC-STORYBOOK-FRONT-DOOR.md): the BUILT Storybook index opens on Introduction and
// Getting started, then Native, and lost no story. Run `npm run build-storybook -- -o storybook-static` first; without
// storybook-static/ every test here skips with a message (the Storybook CI job builds it, so it runs there).
// Optional: SB_BUILD_LOG=<file> points at a saved build log to scan for MDX compile errors (SB-11).
// Baseline: scripts/tests/fixtures/storybook-story-ids.txt is the story and docs id list from the build before the front
// door existed (239 ids, Dec 4; 212 after SITE-2 removed the 27 Easy View stories, QA-R10). Lines starting with # are
// comments. Adding stories is fine; losing one fails. Written first (red) by qa-tdd, 2026-12-04.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const INDEX = path.join(ROOT, "storybook-static", "index.json");
const BASELINE = path.join(ROOT, "scripts", "tests", "fixtures", "storybook-story-ids.txt");
const missing = !fs.existsSync(INDEX);
const skip = missing ? "storybook-static/index.json not found: run `npm run build-storybook -- -o storybook-static` first" : false;
if (missing) console.log(`# SKIP storybook-front-door: ${skip}`);

const keys = () => Object.keys(JSON.parse(fs.readFileSync(INDEX, "utf8")).entries ?? {});

test("SB-10 the first two index keys are introduction--docs and getting-started--docs", { skip }, () => {
  const k = keys();
  assert.ok(k.length > 0, "0 entries found in index.json");
  assert.deepEqual(k.slice(0, 2), ["introduction--docs", "getting-started--docs"]);
});

test("SB-10 native- entries come before any other group", { skip }, () => {
  const rest = keys().slice(2);
  const firstNative = rest.findIndex((id) => id.startsWith("native-"));
  assert.notEqual(firstNative, -1, "no native- entries found after the two docs pages");
  const firstOther = rest.findIndex((id) => !id.startsWith("native-"));
  const lastNative = rest.map((id) => id.startsWith("native-")).lastIndexOf(true);
  assert.equal(firstNative, 0, `first entry after the docs pages is ${rest[0]}, not native-`);
  assert.ok(firstOther === -1 || lastNative < firstOther, "a non-native entry appears before the last native- entry");
});

test("SB-13 index.json lacking either docs entry fails with the count found", { skip }, () => {
  const k = keys();
  const found = ["introduction--docs", "getting-started--docs"].filter((id) => k.includes(id));
  assert.equal(found.length, 2, `${found.length} of 2 front-door entries found (${k.length} entries in index.json)`);
});

test("SB-11 the front-door entries are docs pages compiled from src/docs/*.mdx", { skip }, () => {
  const entries = JSON.parse(fs.readFileSync(INDEX, "utf8")).entries ?? {};
  for (const id of ["introduction--docs", "getting-started--docs"]) {
    assert.ok(entries[id], `${id} missing`);
    assert.equal(entries[id].type, "docs", `${id} is not a docs entry`);
    assert.match(entries[id].importPath, /^\.\/src\/docs\/.+\.mdx$/, `${id} does not come from src/docs/*.mdx`);
  }
});

test("SB-11 index.json still lists every story id from before the front door", { skip }, () => {
  const before = fs.readFileSync(BASELINE, "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  assert.ok(before.length > 0, "baseline fixture is empty");
  const now = new Set(keys());
  const lost = before.filter((id) => !now.has(id));
  assert.deepEqual(lost, [], `${lost.length} story ids lost`);
  assert.ok(now.size >= before.length, `count ${now.size} is lower than the baseline ${before.length}`);
});

test("SB-11 a saved build log (SB_BUILD_LOG) has no MDX compile error", { skip: skip || (process.env.SB_BUILD_LOG ? false : "set SB_BUILD_LOG=<saved build output> to scan the log") }, () => {
  const log = fs.readFileSync(process.env.SB_BUILD_LOG, "utf8");
  assert.doesNotMatch(log, /MDX|mdx[^\n]*(error|failed)|Could not parse|Unexpected character|Expected a closing tag/i, "MDX compile error in the build log");
});
