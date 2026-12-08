// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UXR round 2 (docs/reviews/2026-12-06-ux-reviewer-site-rollout.md, "Round 2") as SITE-49.., in a real browser on the built site:
//   SITE-49 / UXR-R11 390 px, Menu sheet open: the top-bar toggle's text box does not intersect the "Building Blocks" brand text.
//   SITE-50 / UXR-R12 390 px, Menu sheet open: the search input is a visible field (>=44 px, visible border that differs from
//                     the page, and a visible search icon or placeholder).
//   SITE-51 / UXR-R13 390 px, all pages: an API table fits its wrapper, OR the wrapper scrolls sideways while the page does not
//                     and no row is taller than 160 px (props wrap or stack, so no row is a tall column of blank space).
//   SITE-52 / UXR-R6  1280x800: on Menu, Select, Tabs and Mosaic the active sidebar link is inside the visible nav viewport.
// Needs Playwright with Chromium and skips, labeled, where it is missing. SITE_DIST=<built folder> reuses a build.
// Written first (red) by qa-tdd, 2026-12-06. Never edited to get green.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSite, hasPlaywright, serveUnder } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";

let site = null;
let srv = null;
let browser = null;
let slugs = [];

before(async () => {
  if (NO_PW) return;
  site = process.env.SITE_DIST || buildSite(ROOT);
  srv = await serveUnder(site);
  slugs = fs.readdirSync(path.join(site, "components")).filter((s) => fs.existsSync(path.join(site, "components", s, "index.html"))).sort();
  const { loadPlaywright } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);
  browser = await loadPlaywright().chromium.launch();
});

after(async () => {
  await browser?.close();
  srv?.server.close();
  if (site && !process.env.SITE_DIST) fs.rmSync(site, { recursive: true, force: true });
});

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };

async function open(slug, viewport, scheme = "light") {
  const page = await browser.newPage({ viewport, colorScheme: scheme });
  await page.goto(`${srv.base}components/${slug}/`, { waitUntil: "networkidle" });
  return page;
}
async function openSheet(slug, scheme) {
  const page = await open(slug, PHONE, scheme);
  await page.getByRole("button", { name: /^(Menu|Close menu|Close)$/ }).first().click({ timeout: 3000 });
  await page.getByRole("navigation", { name: "Site" }).waitFor({ state: "visible", timeout: 3000 });
  await page.waitForTimeout(300);
  return page;
}

// ---------------- SITE-49 / UXR-R11 ----------------
for (const scheme of ["light", "dark"]) {
  test(`SITE-49 UXR-R11 at 390 px (${scheme}) with the Menu sheet open the toggle's text does not overlap the Building Blocks brand`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await openSheet("select", scheme);
    try {
      const m = await page.evaluate(() => {
        const textBox = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width }; };
        const btn = document.querySelector("header.top button[aria-controls]");
        const label = btn.querySelector("span") || btn;
        const brand = document.querySelector("header.top .top-brand");
        return { label: label.textContent, a: textBox(label), brand: textBox(brand), btn: btn.getBoundingClientRect().toJSON() };
      });
      const overlapX = Math.min(m.a.r, m.brand.r) - Math.max(m.a.l, m.brand.l);
      const overlapY = Math.min(m.a.b, m.brand.b) - Math.max(m.a.t, m.brand.t);
      assert.ok(!(overlapX > 0 && overlapY > 0), `toggle text "${m.label}" (x ${m.a.l.toFixed(0)}-${m.a.r.toFixed(0)}) overlaps the brand (x ${m.brand.l.toFixed(0)}-${m.brand.r.toFixed(0)}) by ${overlapX.toFixed(0)} px`);
    } finally { await page.close(); }
  });
}

// ---------------- SITE-50 / UXR-R12 ----------------
for (const scheme of ["light", "dark"]) {
  test(`SITE-50 UXR-R12 at 390 px (${scheme}) the Menu sheet's search input is visibly a field: >=44 px, a visible border, an icon or placeholder`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await openSheet("banner", scheme);
    try {
      const m = await page.evaluate(() => {
        const input = document.querySelector('input[type="search"], [role=searchbox]');
        const wrap = input.closest("label") || input.parentElement;
        const colour = (c) => c.replace(/\s/g, "");
        const bg = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0,\s*0,\s*0,\s*0\)|transparent/.test(c)) return c; } return "rgb(255,255,255)"; };
        const side = (el) => { const c = getComputedStyle(el); return { w: parseFloat(c.borderTopWidth) || 0, style: c.borderTopStyle, colour: c.borderTopColor, bg: bg(el.parentElement || el), h: el.getBoundingClientRect().height, fill: c.backgroundColor }; };
        const icon = wrap.querySelector("svg");
        const ir = icon?.getBoundingClientRect();
        return { input: side(input), wrap: side(wrap), placeholder: input.getAttribute("placeholder"), icon: ir ? { w: ir.width, h: ir.height, shown: getComputedStyle(icon).visibility !== "hidden" && getComputedStyle(icon).display !== "none" } : null, c: colour("") };
      });
      // The field is whichever of the input or its label carries the border.
      const boxes = [["input", m.input], ["wrapper", m.wrap]].filter(([, b]) => b.w > 0 && b.style !== "none" && colour(b.colour) !== colour(b.bg));
      assert.ok(boxes.length > 0, `no visible border: input border ${m.input.w}px ${m.input.style} ${m.input.colour}, wrapper ${m.wrap.w}px ${m.wrap.style} ${m.wrap.colour}, page ${m.input.bg}`);
      const field = boxes[0];
      assert.ok(field[1].h >= 44, `the bordered ${field[0]} is ${field[1].h}px tall, need >= 44`);
      const hasIcon = m.icon && m.icon.shown && m.icon.w >= 12 && m.icon.h >= 12;
      assert.ok(hasIcon || (m.placeholder || "").trim().length > 0, "neither a search icon nor a visible placeholder");
    } finally { await page.close(); }
  });
}
function colour(c) { return String(c).replace(/\s/g, ""); }

// ---------------- SITE-51 / UXR-R13 ----------------
test("SITE-51 UXR-R13 at 390 px every API table fits its box, or scrolls sideways inside it with no row over 160 px tall (all 65 pages)", { skip: NO_PW, timeout: 300000 }, async () => {
  const bad = [];
  let tables = 0;
  const page = await browser.newPage({ viewport: PHONE });
  try {
    for (const slug of slugs) {
      await page.goto(`${srv.base}components/${slug}/`, { waitUntil: "networkidle" });
      const res = await page.evaluate(() => {
        const pageScrolls = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
        return [...document.querySelectorAll("main table")].map((t) => {
          const w = t.parentElement;
          const ox = getComputedStyle(w).overflowX;
          const rows = [...t.rows].map((r) => Math.round(r.getBoundingClientRect().height));
          return { fits: t.scrollWidth <= w.clientWidth + 1, tableW: t.scrollWidth, boxW: w.clientWidth, wrapScrolls: ["auto", "scroll"].includes(ox) && w.scrollWidth > w.clientWidth, pageScrolls, maxRow: Math.max(0, ...rows) };
        });
      });
      tables += res.length;
      res.forEach((r, i) => {
        const ok = r.fits || (r.wrapScrolls && !r.pageScrolls && r.maxRow <= 160);
        if (!ok) bad.push(`${slug}#${i}: table ${r.tableW}px in a ${r.boxW}px box, wrapper scrolls ${r.wrapScrolls}, page scrolls ${r.pageScrolls}, tallest row ${r.maxRow}px`);
      });
    }
  } finally { await page.close(); }
  assert.ok(tables > 0, "no API tables found: the test is not looking at the page");
  assert.equal(bad.length, 0, `${bad.length} API tables overflow or have tall rows at 390 px, e.g.\n${bad.slice(0, 10).join("\n")}`);
});

// ---------------- SITE-52 / UXR-R6 ----------------
for (const slug of ["menu", "select", "tabs", "mosaic"]) {
  test(`SITE-52 UXR-R6 at 1280x800 on ${slug} the active sidebar link is inside the visible nav viewport`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await open(slug, LAPTOP);
    try {
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="Site"]');
        const a = nav.querySelector('a[aria-current="page"], a[aria-current], a.active, a.current');
        if (!a) return { missing: true };
        let box = a.parentElement;
        while (box && box !== document.body && !(box.scrollHeight > box.clientHeight + 1 && ["auto", "scroll"].includes(getComputedStyle(box).overflowY))) box = box.parentElement;
        const view = box && box !== document.body ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
        const r = a.getBoundingClientRect();
        return { text: a.textContent.trim(), top: r.top, bottom: r.bottom, vTop: Math.max(0, view.top), vBottom: Math.min(window.innerHeight, view.bottom) };
      });
      assert.ok(!m.missing, "no active link (aria-current) in the Site nav");
      assert.ok(m.top >= m.vTop - 1 && m.bottom <= m.vBottom + 1, `active link "${m.text}" is at y ${Math.round(m.top)}-${Math.round(m.bottom)}, outside the visible nav ${Math.round(m.vTop)}-${Math.round(m.vBottom)}`);
    } finally { await page.close(); }
  });
}

// ---------------- Round 3 (qa-tdd, 2026-12-06): SITE-53 / UXR-R12 stacking, SITE-54 / UXR-R14 icon ----------------
// SITE-50 only measured size and border, so it passed while the field was painted UNDER the nav list. These ask what is on top.
const visibleLinks = (page) => page.evaluate(() => [...document.querySelectorAll('nav[aria-label="Site"] a')].filter((a) => { const r = a.getBoundingClientRect(); const s = getComputedStyle(a); return r.width > 0 && r.height > 0 && s.display !== "none" && s.visibility !== "hidden" && !a.closest("[hidden]"); }).length);

for (const scheme of ["light", "dark"]) {
  test(`SITE-53 UXR-R12 at 390 px (${scheme}) with the Menu sheet open the search input and the toggle are on top (elementFromPoint), and the first nav link starts below the field`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await openSheet("banner", scheme);
    try {
      const m = await page.evaluate(() => {
        const input = document.querySelector('input[type="search"], [role=searchbox]');
        const label = input.closest("label");
        const ir = input.getBoundingClientRect();
        const box = (label || input).getBoundingClientRect();
        const hit = document.elementFromPoint(ir.left + ir.width / 2, ir.top + ir.height / 2);
        const btn = document.querySelector("header.top button[aria-controls]");
        const br = btn.getBoundingClientRect();
        const bhit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
        const first = [...document.querySelectorAll('nav[aria-label="Site"] a')].find((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
        const fr = first.getBoundingClientRect();
        const d = (e) => (e ? `${e.tagName.toLowerCase()}${e.className ? "." + String(e.className).split(" ")[0] : ""}` : "null");
        return {
          inputOk: hit === input || (!!label && label.contains(hit)), hit: d(hit),
          toggleOk: bhit === btn || btn.contains(bhit), bhit: d(bhit),
          fieldBottom: box.bottom, firstTop: fr.top,
        };
      });
      assert.ok(m.inputOk, `elementFromPoint at the search input's centre returns ${m.hit}, not the input (the field is painted under something)`);
      assert.ok(m.toggleOk, `elementFromPoint at the toggle's centre returns ${m.bhit}, not the toggle`);
      assert.ok(m.firstTop >= m.fieldBottom - 0.5, `first nav link top ${m.firstTop.toFixed(0)} is above the search field bottom ${m.fieldBottom.toFixed(0)}`);
    } finally { await page.close(); }
  });

  test(`SITE-53 UXR-R12 at 390 px (${scheme}) the placeholder reads "Search components"`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await openSheet("banner", scheme);
    try {
      const ph = await page.evaluate(() => document.querySelector('input[type="search"], [role=searchbox]').getAttribute("placeholder"));
      assert.equal(ph, "Search components");
    } finally { await page.close(); }
  });

  test(`SITE-53 UXR-R12 at 390 px (${scheme}) typing "select" with the real keyboard narrows the visible links and a tapped link navigates`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await openSheet("banner", scheme);
    try {
      const before = await visibleLinks(page);
      const input = page.locator('input[type="search"], [role=searchbox]').first();
      await input.click({ timeout: 3000 }); // a real tap: fails if something else covers the field
      await page.keyboard.type("select", { delay: 20 });
      await page.waitForTimeout(300);
      const after = await visibleLinks(page);
      assert.ok(after > 0 && after < before, `visible links before typing ${before}, after typing "select" ${after}; expected fewer but not zero`);
      await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: /^Select$/ }).first().click({ timeout: 3000 });
      await page.waitForURL(/\/components\/select\/?$/, { timeout: 5000 });
    } finally { await page.close(); }
  });
}

for (const scheme of ["light", "dark"]) {
  test(`SITE-54 UXR-R14 at 390 px (${scheme}) the menu icon in the toggle is at least 16x16, not squashed by flex (closed and open)`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await open("select", PHONE, scheme);
    try {
      const size = () => page.evaluate(() => { const i = document.querySelector("header.top button[aria-controls] svg, header.top button[aria-controls] img, header.top button[aria-controls] [class*=icon]"); if (!i) return null; const r = i.getBoundingClientRect(); return { w: r.width, h: r.height }; });
      const closed = await size();
      assert.ok(closed, "no icon (svg, img or .icon) inside the toggle button");
      assert.ok(closed.w >= 16 && closed.h >= 16, `closed: icon is ${closed.w.toFixed(0)}x${closed.h.toFixed(0)}, need >= 16x16`);
      await page.getByRole("button", { name: /^(Menu|Close menu|Close)$/ }).first().click({ timeout: 3000 });
      await page.waitForTimeout(300);
      const open_ = await size();
      assert.ok(open_ && open_.w >= 16 && open_.h >= 16, `open: icon is ${open_ ? open_.w.toFixed(0) + "x" + open_.h.toFixed(0) : "missing"}, need >= 16x16`);
    } finally { await page.close(); }
  });
}
