// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-4 on the static docs site (docs/eng/ADR-001-docs-site-base.md replaced Storybook as the page base in PR 4):
//   node scripts/site-code-check.mjs --site <built site>
// serves the folder under /building-blocks/ and checks components/<lowercase name>/ for Button, Checkbox, Accordion
// and Toast: at least one visible code block whose text is non-empty and contains "<". A page with no file fails by
// name; a site with 0 component pages exits 1 with "0 docs pages". The --storybook mode keeps its own tests
// (site-code-check.test.mjs). Browser cases need Playwright and skip, labeled, where it is missing (CI).
// Written first (red) by qa-tdd, 2026-12-04.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite, fakeStaticSite, hasPlaywright, tmpDir } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "site-code-check.mjs");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8", timeout: 120000 });
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";
const code = (n) => `<pre><code>&lt;${n} /&gt;</code></pre>`;

test("SITE-4 --site: a site with 0 component pages exits 1 with '0 docs pages'", () => {
  const dir = fakeStaticSite(tmpDir("site4s-empty"), {});
  try {
    const r = run("--site", dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /0 docs pages/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-4 --site: a page with no code fails by name, a missing page fails by name, the rest are still checked", { skip: NO_PW, timeout: 120000 }, () => {
  const dir = fakeStaticSite(tmpDir("site4s-fx"), {
    Button: code("Button"),
    Checkbox: "<p>A box you tick.</p>",
    Accordion: "<pre><code>npm install x</code></pre><pre></pre>",
  });
  try {
    const r = run("--site", dir);
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 1, out);
    assert.match(out, /PASS Button/);
    assert.match(out, /FAIL Checkbox/);
    assert.match(out, /FAIL Accordion/, "a block without '<' and an empty block are not code");
    assert.match(out, /FAIL Toast/, "a missing page fails by name");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-4 --site: the four pages of a fresh npm run build-site each show code (exit 0, 4 PASS)", { skip: NO_PW, timeout: 180000 }, () => {
  const dir = buildSite(ROOT);
  try {
    const r = run("--site", dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal((r.stdout.match(/^PASS /gm) ?? []).length, 4, r.stdout);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
