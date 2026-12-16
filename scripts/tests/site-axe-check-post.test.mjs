// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-AXE-30..: post-build cases for scripts/site-axe-check.mjs, written by qa-tdd after reading the build
// (2026-12-16). The per-page flow (scanMode: emulate, load, wait for the preview, scan default, find and click a
// closed control, scan open) runs against a jsdom stand-in for the browser (site-axe-fakepage.mjs), so its branches
// are proven where no Chromium can run; the real-browser cases stay in site-axe-check.test.mjs (a11y-browser CI job).
// jsdom cases skip, labeled, where jsdom is missing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpDir } from "./site-fixture.mjs";
import { axeSite, fakeBrowser, FAKE_BASE, loadJsdom } from "./site-axe-fakepage.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "scripts", "site-axe-check.mjs");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: "utf8", timeout: 60000 });
const mod = () => import(pathToFileURL(SCRIPT).href);
const NO_JSDOM = loadJsdom() ? false : "jsdom not installed here; the real-browser cases cover the flow on CI";
const IMG = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const CLEAN = `<p>Hello there</p><button type="button">Save</button>`;

/** scanMode over one fixture page in each named mode, with the jsdom browser. Returns { lines, browser }. */
async function sweep(pages, slug, modeNames, opts) {
  const { scanMode, MODES } = await mod();
  const dir = axeSite(tmpDir("axe-post"), pages);
  try {
    const browser = fakeBrowser(dir, opts);
    const lines = [];
    for (const name of modeNames) lines.push(...await scanMode(browser, FAKE_BASE, slug, MODES.find((m) => m.name === name)));
    // Result lines only (ok and FAIL): the indented detail line under a FAIL (A11Y-AXE-43) is not a result.
    return { lines: lines.filter((l) => /^(ok|FAIL) /.test(l)), raw: lines, browser };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const OPENER = `document.getElementById("opener").addEventListener("click", function () {
  this.setAttribute("aria-expanded", "true");
  var d = document.createElement("div"); d.className = "menu-portal"; d.innerHTML = '<img src="${IMG}">';
  document.body.appendChild(d);
});`;

test("A11Y-AXE-30 scanMode: a clean page gives one ok line per mode and closes every page it opened", { skip: NO_JSDOM }, async () => {
  const { lines, browser } = await sweep({ Clean: { preview: CLEAN } }, "clean", ["light", "dark", "contrast"]);
  assert.deepEqual(lines, ["ok clean light default", "ok clean dark default", "ok clean contrast default"]);
  assert.equal(browser.pages.length, 3);
  assert.ok(browser.pages.every((p) => p.closed), "every page closed");
});

test("A11Y-AXE-31 scanMode: only the contrast mode emulates forced colors and more contrast, before the page loads", { skip: NO_JSDOM }, async () => {
  const script = `if (matchMedia("(forced-colors: active)").matches) document.getElementById("icon").removeAttribute("aria-label");`;
  const { lines, browser } = await sweep({ Forced: { preview: `<button type="button" id="icon" aria-label="Save"><svg aria-hidden="true"></svg></button>`, script } },
    "forced", ["light", "dark", "contrast"]);
  assert.deepEqual(lines.slice(0, 2), ["ok forced light default", "ok forced dark default"]);
  assert.match(lines[2], /^FAIL forced contrast default button-name \(1 node\): #icon$/);
  assert.deepEqual(browser.pages.map((p) => p.media()), [{}, {}, { forcedColors: "active", contrast: "more" }]);
});

test("A11Y-AXE-32 scanMode: a closed control is clicked; default ok, open FAILs on the portal it adds", { skip: NO_JSDOM }, async () => {
  const { lines } = await sweep({ Opens: { preview: `<button type="button" id="opener" aria-expanded="false">Open menu</button>`, script: OPENER } }, "opens", ["light"]);
  assert.equal(lines.length, 2, lines.join("\n"));
  assert.equal(lines[0], "ok opens light default");
  assert.match(lines[1], /^FAIL opens light open image-alt \(1 node\): /);
});

test("A11Y-AXE-33 scanMode: a hidden aria-expanded control, or one outside the preview, is not clicked (no open line)", { skip: NO_JSDOM }, async () => {
  const { lines } = await sweep({
    Hidden: {
      preview: `<button type="button" id="opener" aria-expanded="false" style="display:none">Open</button><p>Text</p>`,
      header: `<button type="button" aria-expanded="false">Menu</button>`,
      script: OPENER,
    },
  }, "hidden", ["light"]);
  assert.deepEqual(lines, ["ok hidden light default"]);
});

test("A11Y-AXE-34 scanMode: a page with no preview box is one page-error line, never ok", { skip: NO_JSDOM }, async () => {
  const { lines } = await sweep({ Bare: { noPreview: true } }, "bare", ["light"]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^FAIL bare light default page-error: no preview box/);
});

test("A11Y-AXE-35 scanMode never throws: a load failure and a click failure are page-error lines naming the state", { skip: NO_JSDOM }, async () => {
  const down = await sweep({ Clean: { preview: CLEAN } }, "clean", ["dark"], { failGoto: true });
  assert.equal(down.lines.length, 1);
  assert.match(down.lines[0], /^FAIL clean dark default page-error: net::ERR_CONNECTION_REFUSED/);
  assert.ok(down.browser.pages.every((p) => p.closed), "the page is closed after a failed load");
  const stuck = await sweep({ Opens: { preview: `<button type="button" id="opener" aria-expanded="false">Open menu</button>`, script: OPENER } }, "opens", ["light"], { failClick: true });
  assert.deepEqual(stuck.lines.slice(0, 1), ["ok opens light default"]);
  assert.match(stuck.lines[1], /^FAIL opens light open page-error: Timeout 5000ms exceeded/);
});

test("A11Y-AXE-36 scanMode: when the click reloads the page (axe gone), axe is injected again and the open state is scanned", { skip: NO_JSDOM }, async () => {
  const { lines } = await sweep({ Opens: { preview: `<button type="button" id="opener" aria-expanded="false">Open menu</button>` } }, "opens", ["light"], { reloadOnClick: true });
  assert.deepEqual(lines, ["ok opens light default", "ok opens light open"]);
});

test("A11Y-AXE-37 scanInPage: stale scope marks are cleared and a body-level wrapper around #root is not scanned whole", { skip: NO_JSDOM }, async () => {
  const { scanInPage, SCOPE_ATTR, AXE_TAGS, AXE_SOURCE } = await mod();
  const { JSDOM } = loadJsdom();
  const dom = new JSDOM(`<!doctype html><html><body><div class="wrap"><header class="other"><img src="${IMG}" class="in-wrap"></header>
<div id="root"><header class="top" ${SCOPE_ATTR}=""><img src="${IMG}" class="stale"></header>
<main><div data-preview="x"><p>Fine</p></div></main></div></div></body></html>`, { runScripts: "outside-only" });
  dom.window.eval(fs.readFileSync(AXE_SOURCE, "utf8"));
  const r = await dom.window.eval(`(${scanInPage.toString()})`)({ attr: SCOPE_ATTR, tags: [...AXE_TAGS] });
  assert.equal(r.scoped, 1, "only the preview box");
  assert.equal(r.violations.length, 0, JSON.stringify(r.violations));
  assert.equal(dom.window.document.querySelector("header.top").hasAttribute(SCOPE_ATTR), false, "the stale mark is gone");
});

test("A11Y-AXE-38 --slugs refuses anything but a page slug (no path walking)", () => {
  const dir = axeSite(tmpDir("axe-slugs"), { Alpha: { preview: CLEAN } });
  try {
    for (const bad of ["../alpha", "alpha/..", "a b", "a%2F..", "-x"]) {
      const r = run(dir, "--slugs", bad);
      assert.equal(r.status, 2, `${bad}: ${r.stdout}${r.stderr}`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("A11Y-AXE-39 formatViolation: frame and shadow targets joined with >>, long targets cut at 200, no nodes says so", async () => {
  const { formatViolation } = await mod();
  assert.equal(formatViolation("a", "light", "default", { id: "x", nodes: [{ target: ["iframe#f", "img"] }] }), "FAIL a light default x (1 node): iframe#f >> img");
  assert.equal(formatViolation("a", "light", "default", { id: "x", nodes: [{ target: [["my-host", "img"]] }] }), "FAIL a light default x (1 node): my-host >> img");
  const long = formatViolation("a", "light", "default", { id: "x", nodes: [{ target: ["#" + "z".repeat(300)] }] });
  assert.equal(long.split(": ")[1].length, 200);
  assert.equal(formatViolation("a", "light", "default", { id: "x", nodes: [] }), "FAIL a light default x (0 nodes): (no target)");
});

test("A11Y-AXE-40 summarize ignores lines that are not results ('FAIL 0 pages', the summary itself, blank lines)", async () => {
  const { summarize } = await mod();
  const s = summarize(["FAIL 0 pages", "", "2 pages, 3 checks, 1 failing", "ok a light default"]);
  assert.deepEqual([s.pages, s.checks, s.fails], [1, 1, 0]);
});

test("A11Y-AXE-41 formatPageError keeps the first line only, cut at 160, and never leaves the reason blank", async () => {
  const { formatPageError } = await mod();
  assert.equal(formatPageError("a", "dark", "open", "x".repeat(400) + "\nstack"), `FAIL a dark open page-error: ${"x".repeat(160)}`);
  assert.equal(formatPageError("a", "dark", "open", ""), "FAIL a dark open page-error: unknown error");
});

// BUG-1 (found post-build): a preview that rendered nothing (only its empty wrappers) was scanned and reported ok, so a
// component that failed to draw passed the accessibility sweep. A scan of nothing must fail, never pass.
test("A11Y-AXE-42 BUG-1 an empty preview (no text, no image, control or named element) is a page-error, not ok; an icon-only preview is still scanned", { skip: NO_JSDOM }, async () => {
  const empty = await sweep({ Hollow: { preview: `<div><div style="width:10px"></div></div>` } }, "hollow", ["light", "contrast"]);
  assert.equal(empty.lines.length, 2, empty.lines.join("\n"));
  assert.match(empty.lines[0], /^FAIL hollow light default page-error: empty preview/);
  assert.match(empty.lines[1], /^FAIL hollow contrast default page-error: empty preview/);
  const icon = await sweep({ Icon: { preview: `<svg role="img" aria-label="Star" width="16" height="16"></svg>` } }, "icon", ["light"]);
  assert.deepEqual(icon.lines, ["ok icon light default"]);
});

// A11Y-AXE-43 (found on the first CI run, PR 187): a FAIL line names only the rule and a generated selector such as
// `.r-1loqt21`, which says nothing about which element failed or why. Each FAIL line is followed by one indented detail
// line with the first node's HTML (cut at 200) and axe's reason (first line of the failure summary, cut at 200).
test("A11Y-AXE-43 formatDetail gives the first node's HTML and axe's reason on one indented line, or nothing", async () => {
  const { formatDetail, summarize } = await mod();
  assert.equal(
    formatDetail({ id: "x", nodes: [{ target: ["#a"], html: '<div aria-label="Go">\n  Next</div>', failureSummary: "Fix any of the following:\n  Text inside the element is not in the name" }] }),
    '  html: <div aria-label="Go"> Next</div> | why: Fix any of the following: Text inside the element is not in the name');
  const long = formatDetail({ id: "x", nodes: [{ html: "<b>" + "y".repeat(400), failureSummary: "z".repeat(400) }] });
  assert.equal(long.split(" | why: ")[0].length, "  html: ".length + 200);
  assert.equal(long.split(" | why: ")[1].length, 200);
  assert.equal(formatDetail({ id: "x", nodes: [{ target: ["#a"] }] }), null);
  assert.equal(formatDetail({ id: "x", nodes: [] }), null);
  const s = summarize(["FAIL a light default x (1 node): #a", "  html: <i> | why: r", "ok a dark default"]);
  assert.deepEqual([s.pages, s.checks, s.fails], [1, 2, 1]);
});
