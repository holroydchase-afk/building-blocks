// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-1..A11Y-6 (docs/product/SPEC-SITE-A11Y-NOTES.md): accessibility notes and a full API table on every component
// page of the generated docs site (scripts/site-pages.mjs, site/main.tsx). Written first (red) by qa-tdd, 2026-12-15.
// Contract these tests pin (the engineer builds to it):
//   - NEW scripts/a11y-standards.mjs exports
//       WCAG22: a Map or plain object, criterion number ("2.5.8") -> exact WCAG 2.2 name ("Target Size (Minimum)"),
//         every WCAG 2.2 success criterion at A, AA and AAA; 4.1.1 is absent (obsolete and removed in 2.2);
//       HIG_PAGES: string[] of allowed Apple HIG page names; M3_COMPONENTS: string[] of allowed Material 3 components;
//       checkStandards(standards) -> string[] of errors ([] when all good). standards is [{ name, items }]; group names
//         exactly "WCAG 2.2", "Apple HIG", "Material 3"; a WCAG item is "<number> <exact name>" present in WCAG22.
//         Every error message names the offending item (or group name).
//   - scripts/site-pages.mjs gains
//       accessibilityOf(md) -> the "## Accessibility" prose: paragraphs joined by "\n\n", trimmed, without the
//         "Standards:" line and its bullets, and without any line or paragraph starting with "Stories:"; "" with no section;
//       standardsOf(md) -> [{ name, items }] from the bullets right after a "Standards:" line inside that section, each
//         "- <name>: <item>; <item>", items split on ";" and trimmed, in doc order; [] when none;
//       sectionsFor({ props, accessibility }) -> today's headings plus "Accessibility" last when accessibility is a
//         non-empty string (old calls without it unchanged);
//       pageData(name) also returns doc (the docs/components base name used, e.g. "Choice" for Checkbox),
//         accessibility, standards, and sections computed with accessibility.
//   - docs/product/A11Y-NOTES-PENDING.md lists the docs A11Y-4 skips, one "- Batch N: A, B, ..." line per batch,
//     a blank line between batch lines (a batch PR rewrites its own line to "- Batch N landed." in place, so parallel batch PRs merge without conflicts).
// Browser case (A11Y-6) needs Playwright with its Chromium and skips, labeled, where either is missing (CI's npm test
// job; a sandbox with no downloaded browser).
// SITE_DIST=<built folder> reuses a build you just made instead of building fresh.
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSite, hasPlaywright, serveUnder, SITE_BASE } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const NO_PW = hasPlaywright() ? false : "Playwright or its Chromium not installed here (CI npm test job); run locally";
const PENDING_FILE = path.join(ROOT, "docs", "product", "A11Y-NOTES-PENDING.md");
const BATCH_1 = ["Accordion", "AddCard", "AddTile", "AlertDialog", "AppTabBar", "Button", "Choice", "Toast"];

const sitePages = () => import(pathToFileURL(path.join(ROOT, "scripts", "site-pages.mjs")).href);
const standardsMod = () => import(pathToFileURL(path.join(ROOT, "scripts", "a11y-standards.mjs")).href);

/** Batch lines of the pending list: [{ batch, names }]. */
function pendingBatches() {
  return fs.readFileSync(PENDING_FILE, "utf8").split("\n").map((l) => l.match(/^- Batch (\d+): (.+)$/))
    .filter(Boolean).map((m) => ({ batch: Number(m[1]), names: m[2].split(",").map((s) => s.trim()).filter(Boolean) }));
}
const pendingNames = () => pendingBatches().flatMap((b) => b.names);

// ---------- A11Y-1 accessibilityOf / standardsOf ----------
const FULL = `# Thing

## What it is for
A thing for tests.

## Accessibility
Role \`button\`, named by its label, with the disabled state reported.

The target is at least 44 pt; Easy view makes it 48.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Buttons ;  Chips

Stories: \`src/native/stories/Thing.stories.tsx\` (Light, Dark).

## Notes
- WCAG 2.2: 1.1.1 Non-text Content
Standards:
- Apple HIG: Not In The Accessibility Section
`;

test("A11Y-1 accessibilityOf returns the two prose paragraphs, without Standards, its bullets or the Stories line", async () => {
  const { accessibilityOf } = await sitePages();
  assert.equal(typeof accessibilityOf, "function", "scripts/site-pages.mjs does not export accessibilityOf");
  assert.equal(accessibilityOf(FULL),
    "Role `button`, named by its label, with the disabled state reported.\n\nThe target is at least 44 pt; Easy view makes it 48.");
});

test("A11Y-1 standardsOf returns the three groups in doc order, items split on ';' and trimmed; nothing from other sections", async () => {
  const { standardsOf } = await sitePages();
  assert.equal(typeof standardsOf, "function", "scripts/site-pages.mjs does not export standardsOf");
  assert.deepEqual(standardsOf(FULL), [
    { name: "WCAG 2.2", items: ["1.4.3 Contrast (Minimum)", "2.5.8 Target Size (Minimum)", "4.1.2 Name, Role, Value"] },
    { name: "Apple HIG", items: ["Buttons"] },
    { name: "Material 3", items: ["Buttons", "Chips"] },
  ]);
});

const NO_STANDARDS = `# Thing

## Accessibility
Role \`checkbox\` with the checked state.

Stories: \`src/native/stories/Thing.stories.tsx\` (Light).
`;

test("A11Y-1 a doc with no Standards block gives [] and keeps its prose", async () => {
  const { accessibilityOf, standardsOf } = await sitePages();
  assert.deepEqual(standardsOf(NO_STANDARDS), []);
  assert.equal(accessibilityOf(NO_STANDARDS), "Role `checkbox` with the checked state.");
});

test("A11Y-1 a paragraph starting with Stories: is dropped, also mid-section; a Stories: line right under prose is dropped", async () => {
  const { accessibilityOf } = await sitePages();
  const md = `## Accessibility
First paragraph.

Stories: \`Tiles.stories.tsx\` (Light, Dark).

Last paragraph.
Stories: \`Other.stories.tsx\`.
`;
  assert.equal(accessibilityOf(md), "First paragraph.\n\nLast paragraph.");
});

test("A11Y-1 prose bullets that are not under Standards: stay prose and are not read as standards", async () => {
  const { accessibilityOf, standardsOf } = await sitePages();
  const md = `## Accessibility
Keys on the web:

- Enter: presses the header

Standards:
- WCAG 2.2: 2.1.1 Keyboard
`;
  assert.deepEqual(standardsOf(md), [{ name: "WCAG 2.2", items: ["2.1.1 Keyboard"] }]);
  assert.equal(accessibilityOf(md), "Keys on the web:\n\n- Enter: presses the header");
});

test("A11Y-1 no Accessibility section gives \"\" and []", async () => {
  const { accessibilityOf, standardsOf } = await sitePages();
  const md = "# Thing\n\n## What it is for\nA thing.\n\n## Props\n- label: the words\n";
  assert.equal(accessibilityOf(md), "");
  assert.deepEqual(standardsOf(md), []);
});

// ---------- A11Y-2 sectionsFor ----------
test("A11Y-2 sectionsFor with accessibility prose puts Accessibility last (5 headings with props, 4 without)", async () => {
  const { sectionsFor } = await sitePages();
  assert.deepEqual(sectionsFor({ props: [{ name: "label" }], accessibility: "Role button." }),
    ["Preview", "Installation", "Usage", "API Reference", "Accessibility"]);
  assert.deepEqual(sectionsFor({ props: [], accessibility: "Role button." }),
    ["Preview", "Installation", "Usage", "Accessibility"]);
});

test("A11Y-2 sectionsFor with empty accessibility, or the old calls without it, has no Accessibility", async () => {
  const { sectionsFor } = await sitePages();
  assert.deepEqual(sectionsFor({ props: [{ name: "label" }], accessibility: "" }), ["Preview", "Installation", "Usage", "API Reference"]);
  assert.deepEqual(sectionsFor({ props: [] }), ["Preview", "Installation", "Usage"]);
  assert.deepEqual(sectionsFor({ props: [{ name: "label" }] }), ["Preview", "Installation", "Usage", "API Reference"]);
});

// ---------- A11Y-3 the standards table and checkStandards ----------
const wcagGet = (table, n) => (table instanceof Map ? table.get(n) : table?.[n]);
const wcagKeys = (table) => (table instanceof Map ? [...table.keys()] : Object.keys(table ?? {}));

test("A11Y-3 WCAG22 has the exact WCAG 2.2 names, 86 criteria, and no 4.1.1", async () => {
  const { WCAG22 } = await standardsMod();
  assert.equal(wcagGet(WCAG22, "2.5.8"), "Target Size (Minimum)");
  assert.equal(wcagGet(WCAG22, "2.5.5"), "Target Size (Enhanced)");
  assert.equal(wcagGet(WCAG22, "2.4.11"), "Focus Not Obscured (Minimum)");
  assert.equal(wcagGet(WCAG22, "3.3.8"), "Accessible Authentication (Minimum)");
  assert.equal(wcagGet(WCAG22, "4.1.2"), "Name, Role, Value");
  assert.equal(wcagGet(WCAG22, "1.4.3"), "Contrast (Minimum)");
  assert.equal(wcagGet(WCAG22, "4.1.1"), undefined, "4.1.1 Parsing is obsolete and removed in WCAG 2.2");
  // Count: WCAG 2.0 has 61 success criteria, 2.1 adds 17 (78), 2.2 adds 9 (2.4.11, 2.4.12, 2.4.13, 2.5.7, 2.5.8,
  // 3.2.6, 3.3.7, 3.3.8, 3.3.9) for 87 numbered, and marks 4.1.1 Parsing obsolete and removed: 86 (W3C, "What's New
  // in WCAG 2.2", and the 2.2 Recommendation's own list).
  assert.equal(wcagKeys(WCAG22).length, 86);
  for (const k of wcagKeys(WCAG22)) assert.match(k, /^[1-4]\.\d+\.\d+$/, `WCAG22 key ${k} is not a criterion number`);
});

test("A11Y-3 HIG_PAGES and M3_COMPONENTS are non-empty string lists with Buttons (the spec's own example)", async () => {
  const { HIG_PAGES, M3_COMPONENTS } = await standardsMod();
  for (const [what, list] of [["HIG_PAGES", HIG_PAGES], ["M3_COMPONENTS", M3_COMPONENTS]]) {
    assert.ok(Array.isArray(list) && list.length > 0, `${what} is not a non-empty array`);
    assert.ok(list.every((s) => typeof s === "string" && s.trim() === s && s), `${what} has a blank or untrimmed entry`);
    assert.ok(list.includes("Buttons"), `${what} lacks "Buttons"`);
  }
});

test("A11Y-3 checkStandards accepts a good list", async () => {
  const { checkStandards } = await standardsMod();
  assert.deepEqual(checkStandards([
    { name: "WCAG 2.2", items: ["1.4.3 Contrast (Minimum)", "2.5.8 Target Size (Minimum)", "4.1.2 Name, Role, Value"] },
    { name: "Apple HIG", items: ["Buttons"] },
    { name: "Material 3", items: ["Buttons"] },
  ]), []);
});

const BAD = [
  ["4.1.1 Parsing (obsolete in 2.2)", { name: "WCAG 2.2", items: ["4.1.1 Parsing"] }, "4.1.1 Parsing"],
  ["2.5.8 with a wrong name", { name: "WCAG 2.2", items: ["2.5.8 Target Size"] }, "2.5.8 Target Size"],
  ["2.5.5 with its WCAG 2.1 name", { name: "WCAG 2.2", items: ["2.5.5 Target Size"] }, "2.5.5 Target Size"],
  ["a name in the wrong case", { name: "WCAG 2.2", items: ["2.5.8 target size (minimum)"] }, "2.5.8 target size (minimum)"],
  ["a made-up number", { name: "WCAG 2.2", items: ["9.9.9 Made Up"] }, "9.9.9 Made Up"],
  ["a number with no name", { name: "WCAG 2.2", items: ["2.5.8"] }, "2.5.8"],
  ["group WCAG 2.1", { name: "WCAG 2.1", items: ["1.4.3 Contrast (Minimum)"] }, "WCAG 2.1"],
  ["an unknown HIG page", { name: "Apple HIG", items: ["Hoverboards Made Up"] }, "Hoverboards Made Up"],
  ["an unknown Material 3 component", { name: "Material 3", items: ["Hoverboards Made Up"] }, "Hoverboards Made Up"],
];

for (const [what, group, item] of BAD) {
  test(`A11Y-3 checkStandards refuses ${what}, naming "${item}"`, async () => {
    const { checkStandards } = await standardsMod();
    const errors = checkStandards([{ name: "Apple HIG", items: ["Buttons"] }, group]);
    assert.ok(Array.isArray(errors) && errors.length >= 1, `no error for ${JSON.stringify(group)}`);
    assert.ok(errors.some((e) => String(e).includes(item)), `no error names "${item}": ${JSON.stringify(errors)}`);
  });
}

// ---------- A11Y-4 every non-pending page ----------
const PAGE_NAMES = (await sitePages()).pageNames();

test("A11Y-4 pageData returns the doc base name it used (Checkbox -> Choice, Button -> Button)", async () => {
  const { pageData } = await sitePages();
  assert.equal(pageData("Checkbox").doc, "Choice");
  assert.equal(pageData("Button").doc, "Button");
});

for (const name of PAGE_NAMES) {
  test(`A11Y-4 ${name} page has a lead, props, Accessibility prose, a WCAG 2.2 list, an Apple HIG or Material 3 list, all valid`, async (t) => {
    const { pageData } = await sitePages();
    const d = pageData(name);
    assert.ok(d.doc, `${name}: pageData has no doc (the docs/components base name it used)`);
    const pending = pendingNames();
    // Listed in docs/product/A11Y-NOTES-PENDING.md: skipped, labeled, until its batch PR marks the line landed.
    if (pending.includes(d.doc)) { t.skip(`${d.doc} is pending in docs/product/A11Y-NOTES-PENDING.md`); return; }
    const { checkStandards } = await standardsMod();
    assert.ok(d.lead && d.lead.trim(), `${name} (${d.doc}.md): empty lead`);
    assert.ok(d.props.length >= 1, `${name} (${d.doc}.md): no documented props`);
    assert.ok(typeof d.accessibility === "string" && d.accessibility.trim(), `${name} (${d.doc}.md): no Accessibility prose`);
    const groups = d.standards ?? [];
    const wcag = groups.find((g) => g.name === "WCAG 2.2");
    assert.ok(wcag && wcag.items.length >= 1, `${name} (${d.doc}.md): no "WCAG 2.2" Standards line with an item`);
    assert.ok(groups.some((g) => (g.name === "Apple HIG" || g.name === "Material 3") && g.items.length >= 1),
      `${name} (${d.doc}.md): needs an "Apple HIG" or "Material 3" Standards line`);
    assert.deepEqual(checkStandards(groups), [], `${name} (${d.doc}.md): bad Standards`);
    assert.equal(d.sections.at(-1), "Accessibility", `${name}: Accessibility is not the last section`);
  });
}

// ---------- A11Y-5 the pending list ----------
test("A11Y-5 pending list format: title, one sentence, batch lines (pending or landed) with a blank line between each", () => {
  const text = fs.readFileSync(PENDING_FILE, "utf8");
  const ls = text.split("\n");
  assert.match(ls[0], /^# \S/, "first line is not a title");
  assert.match(text, /skipped by A11Y-4/);
  // A pending line is "- Batch N: A, B"; a batch PR rewrites its own line to "- Batch N landed." in place
  // (not a delete), so parallel batch PRs never touch the same lines and merge without conflicts.
  const at = ls.map((l, i) => (/^- Batch \d+(: \S| landed\.$)/.test(l) ? i : -1)).filter((i) => i >= 0);
  assert.ok(at.length >= 1, "no batch lines");
  assert.deepEqual(ls.filter((l) => /^- Batch/.test(l) && !/^- Batch \d+(: \S| landed\.$)/.test(l)), [], "batch lines in neither form");
  for (let k = 1; k < at.length; k++) {
    assert.equal(at[k] - at[k - 1], 2, `batch lines at ${at[k - 1] + 1} and ${at[k] + 1} are not separated by one blank line`);
    assert.equal(ls[at[k] - 1], "", `line ${at[k]} between batch lines is not blank`);
  }
});

test("A11Y-5 no pending name twice, and no batch-1 doc is pending", () => {
  const names = pendingNames();
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], "pending names listed twice");
  assert.deepEqual(names.filter((n) => BATCH_1.includes(n)), [], "batch-1 docs still pending");
});

test("A11Y-5 every pending name is the doc of some page (a stale name fails, named)", async () => {
  const { pageData } = await sitePages();
  const docs = new Set(PAGE_NAMES.map((n) => pageData(n).doc));
  assert.ok(!docs.has(undefined), "pageData has no doc field");
  assert.deepEqual(pendingNames().filter((n) => !docs.has(n)), [], "pending names that are no page's doc");
});

// ---------- A11Y-6 the built page (Playwright) ----------
// Browser setup lives inside this describe so a missing browser never fails the unit criteria above.
describe("A11Y-6 built site", { skip: NO_PW }, () => {
  let site = null;
  let srv = null;
  let browser = null;

  before(async () => {
    site = process.env.SITE_DIST || buildSite(ROOT);
    srv = await serveUnder(site);
    const { loadPlaywright } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);
    browser = await loadPlaywright().chromium.launch();
  });

  after(async () => {
    await browser?.close();
    srv?.server.close();
    if (site && !process.env.SITE_DIST) fs.rmSync(site, { recursive: true, force: true });
  });

  test("A11Y-6 built Button page: Accessibility is the last h2, shows prose and standards lines, no Stories line; the rail lists it", { timeout: 90000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1886, height: 858 } });
    try {
      const res = await page.goto(`${srv.base}components/button/`, { waitUntil: "load" });
      assert.equal(res?.status(), 200, `no page at ${SITE_BASE}components/button/`);
      await page.getByRole("heading", { level: 1, name: "Button", exact: true }).waitFor({ timeout: 15000 });
      const heads = (await page.getByRole("heading", { level: 2 }).allInnerTexts()).map((t) => t.trim());
      assert.equal(heads.at(-1), "Accessibility", `h2s: ${heads.join(", ")}`);
      const text = await page.evaluate(() => {
        const hs = [...document.querySelectorAll("h2")];
        const h = hs[hs.length - 1];
        let t = "";
        for (let el = h?.nextElementSibling; el && el.tagName !== "H2"; el = el.nextElementSibling) t += `\n${el.innerText}`;
        return t;
      });
      assert.match(text, /The minimum target is 44 by 44 pt/, "Button's Accessibility prose is not shown");
      assert.match(text, /WCAG 2\.2/);
      assert.ok(text.includes("2.5.8 Target Size (Minimum)"), `no "2.5.8 Target Size (Minimum)" under Accessibility:\n${text}`);
      assert.match(text, /Apple HIG|Material 3/);
      assert.doesNotMatch(text, /Stories:/, "the Stories line leaked onto the page");
      const rail = (await page.getByRole("complementary", { name: /on this page/i }).locator("a").allInnerTexts()).map((t) => t.trim());
      assert.ok(rail.includes("Accessibility"), `rail: ${rail.join(", ")}`);
    } finally { await page.close(); }
  });
});
