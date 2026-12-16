#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-AXE: automated accessibility checks in a real browser over a built docs site (headless Chromium via Playwright,
// with axe-core), for the components the merged accessibility PRs 177-185 fixed, in light, dark and high contrast.
//   node scripts/site-axe-check.mjs site-dist [--slugs a,b,c] [--all]
// Serves the folder under /building-blocks/ and opens components/<slug>/ for every TARGET_SLUGS page (--slugs picks
// others, --all takes every components/<slug>/ folder) in each of MODES. Per page and mode it scans the "default"
// state (after load, preview attached, fonts ready, a short settle), then, when the preview holds a visible
// aria-expanded="false" control, clicks the first one and scans the "open" state. The scan covers the preview box
// [data-preview] and every direct child of <body> other than #root (react-native-web portals: menus, popovers, modals,
// toasts); the site chrome (header, nav, rail, page text) is out of scope. axe runs the AXE_TAGS rules, violations only,
// minus AXE_RULES_OFF; the sweep's own LABEL_RULE (label-in-name, WCAG 2.5.3) takes the place of the rule it turns off.
// Prints one line per page x mode x state: `ok <slug> <mode> <state>`, or one
// `FAIL <slug> <mode> <state> <rule-id> (<n> nodes): <first target>` per violated rule; a requested slug with no built
// page is `FAIL <slug> - - missing page`, never a silent skip; a scan that cannot run (no preview, an empty preview,
// a load or click failure) is rule-id `page-error`. Then
// `<pages> pages, <checks> checks, <fails> failing`. Exit 1 on any FAIL or 0 pages, 2 on a usage error or no folder.
// One bad page never stops the rest. Only network use: a static server on 127.0.0.1. Needs Playwright with Chromium
// (not part of `npm test`; the a11y-browser CI job runs it). Tests: scripts/tests/site-axe-check.test.mjs.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { loadPlaywright, serve, SITE_BASE } from "./site-code-check.mjs";

/**
 * The docs site slugs of every component whose src/native/components/<Name>.tsx, or whose export in
 * src/native/kit.tsx, changed in the merges of PRs 177 to 185. Derived with
 *   git log --merges --oneline -12 HEAD                       (#177 is 8086107, its first parent 6bff308)
 *   git diff --stat 8086107^1 6e7d6ed -- src/native           (6e7d6ed is the #185 merge)
 * Component files: Accordion, Avatar, DatePicker (also via _internal/CalendarGrid), FAB, FeedCard, ImageViewer,
 * InputGroup, Menu, OtpInput, PasswordField, Popover, Rating, Select, SensitiveField, Spinner, StatusAction, StepScale,
 * Stepper, StickySectionList, SwipeableRow, Switch, Tabs, UploadStatus, VideoPlayer. kit.tsx exports whose code
 * changed: AvatarTile, BottomSheet, Button, Chip, Choice, IconButton, ImageTile, ListRow, Loading, MenuRow, Screen.
 * (_internal/announce.ts is used only by Loading, Spinner, UploadStatus and VideoPlayer, all listed.) Every one has a
 * site page. Kept literal on purpose: a new PR does not widen the sweep by itself.
 */
export const TARGET_SLUGS = Object.freeze([
  "accordion", "avatar", "avatartile", "bottomsheet", "button", "chip", "choice", "datepicker", "fab", "feedcard",
  "iconbutton", "imagetile", "imageviewer", "inputgroup", "listrow", "loading", "menu", "menurow", "otpinput",
  "passwordfield", "popover", "rating", "screen", "select", "sensitivefield", "spinner", "statusaction", "stepper",
  "stepscale", "stickysectionlist", "swipeablerow", "switch", "tabs", "uploadstatus", "videoplayer",
]);

/** light and dark by the site's ?mode=; contrast is the light page with forced colors and more contrast emulated. */
export const MODES = Object.freeze([
  Object.freeze({ name: "light", query: "light", media: null }),
  Object.freeze({ name: "dark", query: "dark", media: null }),
  Object.freeze({ name: "contrast", query: "light", media: Object.freeze({ forcedColors: "active", contrast: "more" }) }),
]);

export const AXE_TAGS = Object.freeze(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
/**
 * A11Y-AXE-46: the one axe rule turned off. axe 4.14's label-content-name-mismatch reads visible text by joining an
 * element's text nodes with no space ("Inbox" + "3" in two flex boxes reads "inbox3") and counts aria-hidden icon glyphs,
 * so every row drawn from several pieces failed it on the first CI sweep whatever its name. LABEL_RULE replaces it.
 */
export const AXE_RULES_OFF = Object.freeze(["label-content-name-mismatch"]);
/** The sweep's own WCAG 2.5.3 Label in Name check, reported like an axe rule. */
export const LABEL_RULE = "label-in-name";
export const AXE_SOURCE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
/** Marks the nodes axe scans; OPEN_ATTR marks the control clicked for the open state. */
export const SCOPE_ATTR = "data-axe-scope";
export const OPEN_ATTR = "data-axe-open";
export const VIEWPORT = Object.freeze({ width: 1280, height: 900 });
const SETTLE_MS = 400;
const USAGE = "usage: site-axe-check.mjs <built site folder> [--slugs a,b,c] [--all]";
const SLUG = /^[a-z0-9][a-z0-9-]*$/;

/** argv -> { site, slugs: string[] | null, all }. Throws an Error naming the problem on any usage error. */
export function parseArgs(argv) {
  let site = null;
  let slugs = null;
  let all = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--all") all = true;
    else if (a === "--slugs") {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new Error("--slugs needs a comma-separated list");
      const list = [...new Set(v.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
      if (list.length === 0) throw new Error("--slugs needs at least one slug");
      const bad = list.find((s) => !SLUG.test(s));
      if (bad) throw new Error(`--slugs: "${bad}" is not a page slug (lower-case letters, digits and dashes)`);
      slugs = list;
    } else if (a.startsWith("--")) throw new Error(`unknown argument: ${a}`);
    else if (site === null) site = a;
    else throw new Error(`one site folder only, got a second: ${a}`);
  }
  if (!site) throw new Error("no built site folder given");
  if (all && slugs) throw new Error("--slugs and --all cannot be used together");
  return { site, slugs, all };
}

/** Slugs of the built site: every components/<slug>/ folder that has an index.html. */
export function sitePages(site) {
  const dir = path.join(site, "components");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "index.html"))).sort();
}

const firstLine = (s) => String(s ?? "").split("\n")[0].trim().slice(0, 160);
const targetText = (t) => (Array.isArray(t) ? t.map(targetText).join(" >> ") : String(t));

export const formatLine = (slug, mode, state) => `ok ${slug} ${mode} ${state}`;

/** One FAIL line for one violated axe rule: its id, how many nodes, and the first node's selector. */
export function formatViolation(slug, mode, state, violation) {
  const nodes = Array.isArray(violation?.nodes) ? violation.nodes : [];
  const n = nodes.length;
  const first = n && nodes[0]?.target !== undefined ? targetText(nodes[0].target).slice(0, 200) : "(no target)";
  return `FAIL ${slug} ${mode} ${state} ${violation?.id ?? "unknown-rule"} (${n} ${n === 1 ? "node" : "nodes"}): ${first}`;
}

const oneLine = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

/** The indented detail line under a FAIL line: the first node's HTML and axe's reason, or null when axe gave neither. */
export function formatDetail(violation) {
  const node = Array.isArray(violation?.nodes) ? violation.nodes[0] : undefined;
  if (!node || (node.html === undefined && node.failureSummary === undefined)) return null;
  return `  html: ${oneLine(node.html).slice(0, 200)} | why: ${oneLine(node.failureSummary).slice(0, 200)}`;
}

export const formatMissing = (slug) => `FAIL ${slug} - - missing page (no components/${slug}/index.html)`;
export const formatPageError = (slug, mode, state, message) => `FAIL ${slug} ${mode} ${state} page-error: ${firstLine(message) || "unknown error"}`;

/** Counts from the output lines: pages (slugs), checks (slug x mode x state) and failing checks. */
export function summarize(lines) {
  const pages = new Set();
  const checks = new Set();
  const fails = new Set();
  for (const line of lines) {
    const m = /^(ok|FAIL) (\S+) (\S+) (\S+)/.exec(line);
    if (!m) continue;
    const key = `${m[2]} ${m[3]} ${m[4]}`;
    pages.add(m[2]);
    checks.add(key);
    if (m[1] === "FAIL") fails.add(key);
  }
  const counts = { pages: pages.size, checks: checks.size, fails: fails.size };
  return { ...counts, text: `${counts.pages} pages, ${counts.checks} checks, ${counts.fails} failing` };
}

/**
 * WCAG 2.5.3 Label in Name: true when every word of the visible `label` appears, in order and side by side, in the
 * accessible `name`, or when the label is the initials of the name's words (an avatar's "AT" for "Alan Turing"). Words
 * are letters and digits, lower-cased; punctuation and symbols are ignored. An empty label passes. Self-contained:
 * scanInPage rebuilds it inside the page from its source.
 */
export function labelInName(label, name) {
  const words = (t) => String(t ?? "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
  const l = words(label);
  if (!l.length) return true;
  const n = words(name);
  for (let i = 0; i + l.length <= n.length; i++) if (l.every((w, j) => n[i + j] === w)) return true;
  return l.length === 1 && n.length > 1 && l[0] === n.map((w) => w[0]).join("");
}

/**
 * Runs INSIDE the page (page.evaluate sends its source, so it uses nothing from this module): tags the preview box and
 * every direct child of <body> other than #root, script, style, noscript and template with `attr`, then runs axe on
 * those nodes only. Returns { scoped, violations: [{ id, nodes: [{ target }] }] }.
 */
export async function scanInPage({ attr, tags, rulesOff = [], labelRule = null, labelInNameSource = null }) {
  const doc = globalThis.document;
  const axe = globalThis.axe;
  if (!axe) throw new Error("axe-core is not loaded in the page");
  for (const el of Array.from(doc.querySelectorAll(`[${attr}]`))) el.removeAttribute(attr);
  const box = doc.querySelector("[data-preview]");
  const scope = box ? [box] : [];
  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    if (el.id === "root" || ["script", "style", "noscript", "template"].includes(tag)) continue;
    if (box && el.contains(box)) continue;
    scope.push(el);
  }
  if (scope.length === 0) return { scoped: 0, violations: [] };
  for (const el of scope) el.setAttribute(attr, "");
  const rules = Object.fromEntries(rulesOff.map((id) => [id, { enabled: false }]));
  const result = await axe.run({ include: [`[${attr}]`] }, { runOnly: { type: "tag", values: tags }, rules, resultTypes: ["violations"] });
  const violations = result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ target: n.target, html: n.html, failureSummary: n.failureSummary })) }));
  // The label-in-name check: each control named by aria-label, against its visible label, the first visible text in it
  // that is not inside aria-hidden (an icon glyph or a badge beside the label is not the label).
  if (labelRule && labelInNameSource) {
    const labelInName = new Function(`return (${labelInNameSource})`)();
    const ROLES = ["button", "link", "tab", "option", "menuitem", "menuitemcheckbox", "menuitemradio", "switch", "checkbox", "radio", "combobox", "treeitem"];
    const shown = (el) => {
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
        const st = globalThis.getComputedStyle(e);
        if (st.display === "none" || st.visibility === "hidden") return false;
      }
      return true;
    };
    const firstLabel = (el) => {
      const walk = doc.createTreeWalker(el, 4);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        const text = (t.nodeValue ?? "").trim();
        if (!/[\p{L}\p{N}]/u.test(text)) continue;
        const parent = t.parentElement;
        if (!parent || parent.closest('[aria-hidden="true"]') || !shown(parent)) continue;
        return text;
      }
      return "";
    };
    const cssPath = (el) => (el.id ? `#${globalThis.CSS?.escape ? globalThis.CSS.escape(el.id) : el.id}` : `${el.tagName.toLowerCase()}[aria-label="${el.getAttribute("aria-label").replace(/"/g, '\\"')}"]`);
    const nodes = [];
    for (const root of scope) {
      const all = [root, ...Array.from(root.querySelectorAll("[aria-label]"))];
      for (const el of all) {
        if (!el.hasAttribute || !el.hasAttribute("aria-label") || el.closest('[aria-hidden="true"]') || !shown(el)) continue;
        const role = el.getAttribute("role") || (el.tagName === "BUTTON" ? "button" : el.tagName === "A" && el.hasAttribute("href") ? "link" : "");
        if (!ROLES.includes(role)) continue;
        const name = el.getAttribute("aria-label");
        const label = firstLabel(el);
        if (labelInName(label, name)) continue;
        nodes.push({ target: [cssPath(el)], html: el.outerHTML, failureSummary: `visible label "${label}" is not in the name "${name}"` });
      }
    }
    if (nodes.length) violations.push({ id: labelRule, nodes });
  }
  return { scoped: scope.length, violations };
}

/** Runs INSIDE the page: marks the first visible aria-expanded="false" control in the preview with `attr`. */
export function markOpener(attr) {
  const doc = globalThis.document;
  for (const el of Array.from(doc.querySelectorAll(`[${attr}]`))) el.removeAttribute(attr);
  const box = doc.querySelector("[data-preview]");
  if (!box) return false;
  for (const el of Array.from(box.querySelectorAll('[aria-expanded="false"]'))) {
    const r = el.getBoundingClientRect();
    const s = globalThis.getComputedStyle(el);
    if (r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none") { el.setAttribute(attr, ""); return true; }
  }
  return false;
}

/**
 * Runs INSIDE the page: true when the preview box drew nothing, that is no text and no image, media, control or named
 * element, only empty wrappers. A scan of nothing would pass, so the sweep reports it as a page-error (BUG-1).
 */
export function previewIsEmpty() {
  const box = globalThis.document.querySelector("[data-preview]");
  if (!box) return true;
  if ((box.textContent ?? "").trim() !== "") return false;
  return !box.querySelector("img,svg,canvas,video,audio,picture,iframe,object,embed,input,select,textarea,button,a[href],[role],[aria-label],[aria-labelledby],[title]");
}

async function settle(page) {
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true));
  await page.waitForTimeout(SETTLE_MS);
}

/** Lines for one state: one ok, or one FAIL per violated rule. Injects axe again if the page lost it. */
async function scanState(page, slug, mode, state) {
  if (!(await page.evaluate(() => typeof globalThis.axe === "object"))) await page.addScriptTag({ path: AXE_SOURCE });
  const { scoped, violations } = await page.evaluate(scanInPage, { attr: SCOPE_ATTR, tags: [...AXE_TAGS], rulesOff: [...AXE_RULES_OFF], labelRule: LABEL_RULE, labelInNameSource: labelInName.toString() });
  if (scoped === 0) return [formatPageError(slug, mode, state, "nothing to scan: no preview box")];
  if (!violations.length) return [formatLine(slug, mode, state)];
  return violations.flatMap((v) => { const detail = formatDetail(v); return detail ? [formatViolation(slug, mode, state, v), detail] : [formatViolation(slug, mode, state, v)]; });
}

/** Every line for one page in one mode. Never throws: a scan that cannot run is a page-error line. */
export async function scanMode(browser, base, slug, mode) {
  const out = [];
  let state = "default";
  let page = null;
  try {
    page = await browser.newPage({ viewport: { ...VIEWPORT } });
    if (mode.media) await page.emulateMedia({ ...mode.media }); // before navigation, so the page's first scripts see it
    await page.goto(`${base}components/${slug}/?mode=${mode.query}`, { waitUntil: "load", timeout: 30000 });
    try {
      await page.locator("[data-preview]").first().waitFor({ state: "attached", timeout: 15000 });
    } catch {
      return [formatPageError(slug, mode.name, state, "no preview box [data-preview] after 15 s")];
    }
    await settle(page);
    if (await page.evaluate(previewIsEmpty)) return [formatPageError(slug, mode.name, state, "empty preview: the component drew nothing to scan")];
    out.push(...await scanState(page, slug, mode.name, state));
    if (await page.evaluate(markOpener, OPEN_ATTR)) {
      state = "open";
      await page.click(`[${OPEN_ATTR}]`, { timeout: 5000 });
      await settle(page);
      out.push(...await scanState(page, slug, mode.name, state));
    }
  } catch (e) {
    out.push(formatPageError(slug, mode.name, state, e?.message ?? e));
  } finally {
    await page?.close().catch(() => {});
  }
  return out;
}

async function main(argv) {
  let opts;
  try { opts = parseArgs(argv); } catch (e) { console.error(`${USAGE}\n${e.message}`); return 2; }
  const { site, slugs, all } = opts;
  if (!fs.existsSync(site) || !fs.statSync(site).isDirectory()) { console.error(`site-axe-check: no ${site}: build the site first (npm run build-site)`); return 2; }
  const have = sitePages(site);
  if (have.length === 0) {
    console.error(`site-axe-check: 0 pages in ${site}: no components/<slug>/index.html`);
    console.log("FAIL 0 pages");
    return 1;
  }
  const wanted = all ? have : slugs ?? [...TARGET_SLUGS];
  const found = wanted.filter((s) => have.includes(s));
  const lines = [];
  const say = (l) => { lines.push(l); console.log(l); };
  for (const slug of wanted.filter((s) => !have.includes(s))) say(formatMissing(slug));
  if (found.length) {
    const { chromium } = loadPlaywright();
    const { server, base } = await serve(site, SITE_BASE);
    let browser = null;
    try {
      browser = await chromium.launch();
      for (const slug of found) for (const mode of MODES) for (const l of await scanMode(browser, base, slug, mode)) say(l);
    } finally { await browser?.close(); server.close(); }
  }
  const s = summarize(lines);
  console.log(s.text);
  return s.fails ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(`site-axe-check: ${e?.message ?? e}`); process.exit(2); });
}
