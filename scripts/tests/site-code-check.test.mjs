// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-4 (docs/product/SPEC-SITE-REUSABLES.md, PR 2): the docs-page-renders-code check, scripts/site-code-check.mjs.
// Unit tests with fixtures only; the real built site is checked by running the script on its own (it is expected
// to fail until the page PRs land). Browser cases need Playwright and skip, labeled, where it is missing (CI).
// Written first (red) by qa-tdd, 2026-12-04.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fakeStorybook, hasPlaywright, tmpDir } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "site-code-check.mjs");
const mod = () => import(SCRIPT);
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8", timeout: 120000 });
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";

const CODE = '<pre><code>&lt;Button title="Save" onPress={save} /&gt;</code></pre>';
const page = (title, html) => ({ title, html });

test("SITE-4 default pages are Button, Checkbox, Accordion, Toast", async () => {
  const { SITE_PAGES } = await mod();
  assert.deepEqual(SITE_PAGES, ["Button", "Checkbox", "Accordion", "Toast"]);
});

test("SITE-4 an empty index.json fails with '0 docs pages', never passes quietly", async () => {
  const { findDocsPages } = await mod();
  assert.throws(() => findDocsPages({ entries: {} }, ["Button"]), /0 docs pages/);
  assert.throws(() => findDocsPages({}, ["Button"]), /0 docs pages/);
  // stories but no docs entries is still 0 docs pages
  assert.throws(() => findDocsPages({ entries: { "a--b": { id: "a--b", title: "Native/Button", name: "B", type: "story" } } }, ["Button"]), /0 docs pages/);
});

test("SITE-4 docs pages match the last title segment exactly, ignoring case; a missing page is named", async () => {
  const { findDocsPages } = await mod();
  const index = { entries: {
    "native-button--docs": { id: "native-button--docs", title: "Native/Button", type: "docs" },
    "native-buttongroup--docs": { id: "native-buttongroup--docs", title: "Native/ButtonGroup", type: "docs" },
    "native-iconbutton--docs": { id: "native-iconbutton--docs", title: "Native/IconButton", type: "docs" },
    "native-toast--docs": { id: "native-toast--docs", title: "native/toast", type: "docs" },
    "native-button--primary": { id: "native-button--primary", title: "Native/Button", type: "story" },
  } };
  const { found, missing } = findDocsPages(index, ["Button", "Checkbox", "Toast"]);
  assert.deepEqual(found, [{ name: "Button", id: "native-button--docs" }, { name: "Toast", id: "native-toast--docs" }]);
  assert.deepEqual(missing, ["Checkbox"]);
});

test("SITE-4 a code block counts only when its text is non-empty and contains '<'", async () => {
  const { hasCode } = await mod();
  assert.equal(hasCode(["<Button />"]), true);
  assert.equal(hasCode(["", "   "]), false);
  assert.equal(hasCode(["npm install @holroyd/building-blocks"]), false);
  assert.equal(hasCode([]), false);
  assert.equal(hasCode(["import x", "  <Checkbox checked />"]), true);
});

test("SITE-4 CLI: given an empty index.json, exits 1 with '0 docs pages'", () => {
  const dir = tmpDir("site4-empty");
  try {
    fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ v: 5, entries: {} }));
    const r = run("--storybook", dir);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /0 docs pages/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-4 CLI: a missing built site exits non-zero naming the folder", () => {
  const r = run("--storybook", path.join(tmpDir("site4-none"), "nope"));
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /index\.json/);
});

test("SITE-4 CLI: given a fixture docs page with no code, exits 1 naming that page; pages with code pass", { skip: NO_PW, timeout: 120000 }, () => {
  const dir = tmpDir("site4-fx");
  try {
    fakeStorybook(dir, {
      "native-button--docs": page("Native/Button", `<h1>Button</h1>${CODE}`),
      "native-checkbox--docs": page("Native/Checkbox", "<h1>Checkbox</h1><p>A box you tick.</p>"),
      "native-accordion--docs": page("Native/Accordion", "<h1>Accordion</h1><pre><code>npm install x</code></pre><pre></pre>"),
      "native-toast--docs": page("Native/Toast", `<h1>Toast</h1><pre style="display:none"><code>&lt;Toast /&gt;</code></pre>`),
    });
    const r = run("--storybook", dir);
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 1, out);
    assert.match(out, /PASS Button native-button--docs/);
    assert.match(out, /FAIL Checkbox native-checkbox--docs/);
    assert.match(out, /FAIL Accordion native-accordion--docs/, "a block without '<' and an empty block are not code");
    assert.match(out, /FAIL Toast native-toast--docs/, "a hidden code block is not rendered code");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-4 CLI: all four pages with code exit 0", { skip: NO_PW, timeout: 120000 }, () => {
  const dir = tmpDir("site4-ok");
  try {
    fakeStorybook(dir, Object.fromEntries(["Button", "Checkbox", "Accordion", "Toast"].map((n) =>
      [`native-${n.toLowerCase()}--docs`, page(`Native/${n}`, `<h1>${n}</h1><pre><code>&lt;${n} /&gt;</code></pre>`)])));
    const r = run("--storybook", dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal((r.stdout.match(/^PASS /gm) ?? []).length, 4);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("SITE-4 CLI: a page with no docs entry fails by name and the others are still checked", { skip: NO_PW, timeout: 120000 }, () => {
  const dir = tmpDir("site4-miss");
  try {
    fakeStorybook(dir, { "native-button--docs": page("Native/Button", CODE) });
    const r = run("--storybook", dir);
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 1, out);
    assert.match(out, /PASS Button/);
    for (const n of ["Checkbox", "Accordion", "Toast"]) assert.match(out, new RegExp(`FAIL ${n}: no docs page`));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
