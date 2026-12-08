// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-26 (docs/product/SPEC-SITE-ROLLOUT.md, PR 1): the page list is derived. A component is a page iff it has exactly
// one stories file titled .../<Name> and a docs/components/<Name>.md. siteData(root) with no names argument and NO
// environment switch returns exactly those pages; SITE_PAGES stays the four pinned live-example pages and no longer
// gates the build. The BB_SITE_ALL switch is a scratch hack and is deleted here on purpose: no test may rely on it.
// Contract: scripts/site-pages.mjs `pageNames(root)` returns the derived names (sorted); `siteData(root).pages` uses it.
// Written first (red) by qa-tdd, 2026-12-06. Never edited to get green.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpDir } from "./site-fixture.mjs";

delete process.env.BB_SITE_ALL;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const mod = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
const { SITE_PAGES } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);

const story = (name) => `import React from 'react';
import { ${name} } from '..';

export default { title: 'Native/${name}', component: ${name} };

const render = () => (
  <${name} />
);

export const Light = { render };
`;
const doc = (name) => `# ${name}\n\n## What it is for\n\nA ${name} thing. Second sentence.\n\n## Props\n\n- \`size\`: how big.\n`;

/** Fixture repo: Solo (1 stories file + docs), Twin (2 stories files + docs), NoDoc (1 stories file, no docs page). */
function fixtureRepo() {
  const root = tmpDir("pages-derived");
  const st = path.join(root, "src", "native", "stories");
  fs.mkdirSync(st, { recursive: true });
  fs.mkdirSync(path.join(root, "docs", "components"), { recursive: true });
  fs.writeFileSync(path.join(root, "docs", "GETTING-STARTED.md"), "# Start\n\nnpm install @holroyd/building-blocks\n");
  fs.writeFileSync(path.join(st, "Solo.stories.tsx"), story("Solo"));
  fs.writeFileSync(path.join(st, "Twin.stories.tsx"), story("Twin"));
  fs.writeFileSync(path.join(st, "TwinMore.stories.tsx"), story("Twin"));
  fs.writeFileSync(path.join(st, "NoDoc.stories.tsx"), story("NoDoc"));
  for (const n of ["Solo", "Twin"]) fs.writeFileSync(path.join(root, "docs", "components", `${n}.md`), doc(n));
  return root;
}

test("SITE-26 fixture with 3 components (one with 2 stories files, one with no docs page): pages -> 1 (Solo)", () => {
  const root = fixtureRepo();
  try {
    assert.deepEqual(mod.pageNames(root), ["Solo"]);
    assert.deepEqual(mod.siteData(root).pages.map((p) => p.name), ["Solo"], "siteData(root) must derive the list itself, with no env switch and no SITE_PAGES gate");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("SITE-26 a component with docs but 0 stories files is not a page, and the list is sorted case-insensitively", () => {
  const root = fixtureRepo();
  try {
    fs.writeFileSync(path.join(root, "docs", "components", "Ghost.md"), doc("Ghost"));
    const st = path.join(root, "src", "native", "stories");
    fs.writeFileSync(path.join(st, "alpha.stories.tsx"), story("alpha"));
    fs.writeFileSync(path.join(root, "docs", "components", "alpha.md"), doc("alpha"));
    assert.deepEqual(mod.siteData(root).pages.map((p) => p.name), ["alpha", "Solo"]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("SITE-26 SITE_PAGES stays exactly the four pinned live-example pages", () => {
  assert.deepEqual([...SITE_PAGES].sort(), ["Accordion", "Button", "Checkbox", "Toast"]);
});

test("SITE-26 real repo: siteData() with no env switch -> every page, equal to stories-file + docs-page components", () => {
  // Independent count, not using the module under test: stories files per last title segment, one file, docs page present.
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.stories\.tsx?$/.test(e.name)) files.push(p); } };
  walk(path.join(ROOT, "src"));
  const counts = new Map();
  const components = new Map(); // page name -> the `component:` identifier of its stories file (docs may live under it)
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    const t = src.match(/export default\s*\{[^}]*?title:\s*['"]([^'"]+)['"]/)?.[1];
    if (t) {
      const n = t.split("/").pop().trim();
      counts.set(n, (counts.get(n) ?? 0) + 1);
      const c = src.match(/export default\s*\{[^}]*?component:\s*([A-Za-z_$][\w$]*)/)?.[1];
      if (c) components.set(n, c);
    }
  }
  // A docs page counts under the page name OR the stories file's `component:` name (Checkbox and Tiles use the latter).
  const hasDocs = (n) => [n, components.get(n)].filter(Boolean).some((d) => fs.existsSync(path.join(ROOT, "docs", "components", `${d}.md`)));
  const want = [...counts].filter(([n, c]) => c === 1 && hasDocs(n)).map(([n]) => n).sort((a, b) => a.localeCompare(b));
  assert.ok(want.length >= 70, "at least the 70 pages the spec counted; new components add pages, so the count is derived, not pinned");
  const got = mod.siteData().pages.map((p) => p.name);
  assert.equal(got.length, want.length);
  assert.deepEqual(got, want);
  assert.equal(new Set(got.map((n) => n.toLowerCase())).size, want.length, "no slug twice");
});
