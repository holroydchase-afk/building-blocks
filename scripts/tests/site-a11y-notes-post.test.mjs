// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Post-build tests for SPEC-SITE-A11Y-NOTES (docs/product/SPEC-SITE-A11Y-NOTES.md), written by qa-tdd on 2026-12-15
// after reading the PR 1 diff (3f21037..8284d03). Every test here runs without a browser. That matters because A11Y-6
// and SITE-9 need Chromium, which is missing in some sandboxes: the page-data tests below check what the page will
// draw, the Accessibility h2 and each Standards line, one step before the browser.
// What the diff revealed:
//   - sectionsFor adds "Accessibility" to EVERY page whose doc has Accessibility prose, pending pages included, so a
//     pending doc's inline "Stories:" mention reaches the live page (QA-R6: DateStamp, the same shape as QA-R4 AddTile);
//   - the Standards parser stops at the first blank line after its bullets, trims CRLF, and drops empty items;
//   - React keys the Standards list by group name, so a group listed twice must be refused;
//   - a cited WCAG criterion should be backed by words on the page (Accessibility prose or the API/Props rows).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const sp = await import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
const { checkStandards } = await import(pathToFileURL(path.join(ROOT, "scripts", "a11y-standards.mjs")).href);
const PAGES = sp.pageNames();
const BATCH_1 = ["Accordion", "AddCard", "AddTile", "AlertDialog", "AppTabBar", "Button", "Choice", "Toast"];
const docMd = (doc) => fs.readFileSync(path.join(ROOT, "docs", "components", `${doc}.md`), "utf8");

// ---------- A11Y-1 post: what every live page shows ----------
test("A11Y-1 post: no page's Accessibility prose keeps a Stories: mention (all pages, pending docs too, since each page with prose shows it)", () => {
  const bad = PAGES.map((n) => sp.pageData(n)).filter((p) => /Stories:/.test(p.accessibility))
    .map((p) => `${p.name} (docs/components/${p.doc}.md)`);
  assert.deepEqual(bad, [], `move the inline "Stories:" mention to its own paragraph in: ${bad.join(", ")}`);
});

test("A11Y-1 post: a blank line after the Standards bullets ends the list; prose after it stays prose", () => {
  const md = "# T\n\n## Accessibility\nFirst.\n\nStandards:\n- WCAG 2.2: 2.5.8 Target Size (Minimum)\n\nAfter the list.\n\nStories: `x`.\n";
  assert.equal(sp.accessibilityOf(md), "First.\n\nAfter the list.");
  assert.deepEqual(sp.standardsOf(md), [{ name: "WCAG 2.2", items: ["2.5.8 Target Size (Minimum)"] }]);
});

test("A11Y-1 post: a Standards: line with no bullets gives [] and is not shown as prose", () => {
  const md = "# T\n\n## Accessibility\nFirst.\n\nStandards:\n\n## Other\nx\n";
  assert.deepEqual(sp.standardsOf(md), []);
  assert.equal(sp.accessibilityOf(md), "First.");
});

test("A11Y-1 post: a trailing or doubled semicolon gives no empty item", () => {
  const md = "# T\n\n## Accessibility\nP.\n\nStandards:\n- WCAG 2.2: 2.5.8 Target Size (Minimum);; 4.1.2 Name, Role, Value;\n";
  assert.deepEqual(sp.standardsOf(md), [{ name: "WCAG 2.2", items: ["2.5.8 Target Size (Minimum)", "4.1.2 Name, Role, Value"] }]);
});

test("A11Y-1 post: a CRLF doc (Windows checkout) parses the same as LF", () => {
  const lf = docMd("Button");
  const crlf = lf.replace(/\n/g, "\r\n");
  assert.deepEqual(sp.standardsOf(crlf), sp.standardsOf(lf));
  assert.equal(sp.accessibilityOf(crlf).replace(/\r/g, ""), sp.accessibilityOf(lf));
});

// ---------- A11Y-2 post: boundaries ----------
test("A11Y-2 post: whitespace-only accessibility adds no Accessibility heading; undefined props with prose gives 4 headings", () => {
  assert.deepEqual(sp.sectionsFor({ props: [{ name: "a" }], accessibility: "  \n\n\t" }), ["Preview", "Installation", "Usage", "API Reference"]);
  assert.deepEqual(sp.sectionsFor({ accessibility: "Role button." }), ["Preview", "Installation", "Usage", "Accessibility"]);
});

// ---------- A11Y-4 / A11Y-6 post: the page data the built page draws (runs without Chromium) ----------
for (const name of [...BATCH_1.filter((n) => n !== "Choice"), "Checkbox"]) {
  test(`A11Y-6 post (no browser): ${name} page data ends with API Reference then Accessibility, with a WCAG 2.2 line and an HIG or Material 3 line`, () => {
    const p = sp.pageData(name);
    assert.deepEqual(p.sections.slice(-2), ["API Reference", "Accessibility"]);
    assert.ok(p.accessibility.length > 20, "Accessibility prose");
    const groups = p.standards.map((g) => g.name);
    assert.ok(groups.includes("WCAG 2.2") && (groups.includes("Apple HIG") || groups.includes("Material 3")), groups.join(", "));
    assert.deepEqual(checkStandards(p.standards), []);
  });
}

test("A11Y-3 post: any doc with a Standards list (pending docs too) passes checkStandards and names each group once", () => {
  const errs = [];
  for (const n of PAGES) {
    const p = sp.pageData(n);
    for (const e of checkStandards(p.standards)) errs.push(`${p.doc}: ${e}`);
    const names = p.standards.map((g) => g.name);
    if (new Set(names).size !== names.length) errs.push(`${p.doc}: a Standards group is listed twice (${names.join(", ")})`);
  }
  assert.deepEqual([...new Set(errs)], []);
});

// A cited criterion should be backed by words the page shows (Accessibility prose, or the API/Props rows). Only the
// criteria below are checked; a criterion not in this table is not judged here (a human reviews it per batch).
const SUPPORT = new Map([
  ["1.3.1", /header|heading|region|tablist|modal|role/i],
  ["1.4.1", /colou?r alone|not colou?r/i],
  ["1.4.3", /4\.5:1|contrast/i],
  ["1.4.4", /text size|grows|large text|scales/i],
  ["2.1.1", /keyboard|Enter|Space|Arrow/],
  ["2.2.1", /durationMs|times? out|until dismissed|pauses/i],
  ["2.3.3", /Reduce Motion/],
  ["2.4.7", /focus ring|useWebFocusRing|focus/i],
  ["2.5.8", /\d+ pt|minTarget|target/i],
  ["4.1.2", /role|named|label/i],
  ["4.1.3", /live region|announced/i],
]);
for (const name of BATCH_1) {
  test(`A11Y-4 post: every checked WCAG criterion ${name} cites is backed by words on its page`, () => {
    const md = docMd(name);
    const shown = `${sp.accessibilityOf(md)}\n${sp.propsOf(md).map((r) => JSON.stringify(r)).join("\n")}`;
    const wcag = sp.standardsOf(md).find((g) => g.name === "WCAG 2.2")?.items ?? [];
    const unbacked = wcag.filter((i) => SUPPORT.has(i.split(" ")[0]) && !SUPPORT.get(i.split(" ")[0]).test(shown));
    assert.deepEqual(unbacked, []);
  });
}
