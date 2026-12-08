// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UXR-R1..R5 (docs/reviews/2026-12-06-ux-reviewer-site-rollout.md) as SITE-44..SITE-48, in a real browser on the built site:
//   SITE-44 / UXR-R1  390 px: a visible "Menu" button (>=44x44) opens the nav with search and the component links; Escape or a
//                     second tap closes; a link tap navigates. 1280 px: the nav is always visible and there is no Menu button.
//   SITE-45 / UXR-R2  the Menu and Select popups stay inside the .preview box (390 and 1280, open the trigger, measure).
//   SITE-46 / UXR-R3  no page's lead, paragraph or API-table cell shows a raw backtick (all pages).
//   SITE-47 / UXR-R4  at 390 an API table's prop name never wraps or breaks mid-word (all pages with a table).
//   SITE-48 / UXR-R5  at 390 the prev/next arrows, the Docs and API Reference chips and the Preview/Code tabs are >=44x44.
// Needs Playwright with Chromium and skips, labeled, where it is missing (CI's npm test job). SITE_DIST=<built folder> reuses a
// build; otherwise a fresh `npm run build-site`. Written first (red) by qa-tdd, 2026-12-06. Never edited to get green.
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

async function open(slug, viewport) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${srv.base}components/${slug}/`, { waitUntil: "networkidle" });
  return page;
}
const visible = (loc) => loc.first().isVisible().catch(() => false);

// ---------------- SITE-44 / UXR-R1 ----------------
test("SITE-44 UXR-R1 at 390 px a visible 'Menu' button (>=44x44) opens the nav with search and component links", { skip: NO_PW, timeout: 120000 }, async () => {
  const page = await open("banner", PHONE);
  try {
    const nav = page.getByRole("navigation", { name: "Site" });
    assert.equal(await visible(nav), false, "the nav should be closed before the Menu button is tapped");
    const btn = page.getByRole("button", { name: "Menu", exact: true });
    assert.ok(await visible(btn), "no visible button named 'Menu' at 390 px");
    const r = await btn.first().boundingBox();
    assert.ok(r.width >= 44 && r.height >= 44, `Menu button is ${r.width}x${r.height}, need >= 44x44`);
    await btn.first().click();
    assert.ok(await visible(nav), "nav not visible after tapping Menu");
    assert.ok(await visible(page.getByRole("searchbox")), "no visible search field in the open nav");
    const links = await nav.locator('a[href*="/components/"]').evaluateAll((as) => as.length);
    assert.ok(links >= 65, `only ${links} component links in the nav, need 65`);
  } finally { await page.close(); }
});

test("SITE-44 UXR-R1 at 390 px Escape closes the Menu sheet", { skip: NO_PW, timeout: 120000 }, async () => {
  const page = await open("banner", PHONE);
  try {
    await page.getByRole("button", { name: "Menu", exact: true }).first().click({ timeout: 3000 });
    const nav = page.getByRole("navigation", { name: "Site" });
    assert.ok(await visible(nav), "nav not open");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    assert.equal(await visible(nav), false, "nav still visible after Escape");
  } finally { await page.close(); }
});

test("SITE-44 UXR-R1 at 390 px a second tap on the Menu button closes the sheet", { skip: NO_PW, timeout: 120000 }, async () => {
  const page = await open("banner", PHONE);
  try {
    const btn = page.getByRole("button", { name: /^(Menu|Close menu)$/ });
    await btn.first().click({ timeout: 3000 });
    const nav = page.getByRole("navigation", { name: "Site" });
    assert.ok(await visible(nav), "nav not open");
    await btn.first().click({ timeout: 3000 });
    await page.waitForTimeout(200);
    assert.equal(await visible(nav), false, "nav still visible after the second tap");
  } finally { await page.close(); }
});

test("SITE-44 UXR-R1 at 390 px tapping a link in the Menu sheet navigates to that page", { skip: NO_PW, timeout: 120000 }, async () => {
  const page = await open("banner", PHONE);
  try {
    await page.getByRole("button", { name: "Menu", exact: true }).first().click({ timeout: 3000 });
    await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Button", exact: true }).click({ timeout: 3000 });
    await page.waitForURL(/\/components\/button\/$/, { timeout: 5000 });
    assert.match(page.url(), /\/components\/button\/$/);
  } finally { await page.close(); }
});

test("SITE-44 UXR-R1 at 1280 px the nav and search are always visible and there is no Menu button", { skip: NO_PW, timeout: 120000 }, async () => {
  const page = await open("banner", LAPTOP);
  try {
    assert.ok(await visible(page.getByRole("navigation", { name: "Site" })), "nav not visible at 1280");
    assert.ok(await visible(page.getByRole("searchbox")), "search not visible at 1280");
    assert.equal(await page.getByRole("button", { name: "Menu", exact: true }).count(), 0, "a Menu button exists at 1280");
  } finally { await page.close(); }
});

// ---------------- SITE-45 / UXR-R2 ----------------
for (const view of [PHONE, LAPTOP]) {
  for (const [slug, trigger, popup] of [["menu", /More actions/, "menu"], ["select", /Choose/, "listbox"]]) {
    test(`SITE-45 UXR-R2 at ${view.width} px the ${slug} popup stays inside the preview box`, { skip: NO_PW, timeout: 120000 }, async () => {
      const page = await open(slug, view);
      try {
        await page.getByText(trigger).first().click();
        await page.locator(`[role=${popup}]`).first().waitFor({ state: "visible", timeout: 3000 });
        await page.waitForTimeout(300);
        const m = await page.evaluate((role) => {
          const pv = document.querySelector(".preview").getBoundingClientRect();
          const pop = document.querySelector(`[role=${role}]`).getBoundingClientRect();
          return { pvTop: pv.top, pvBottom: pv.bottom, pvLeft: pv.left, pvRight: pv.right, top: pop.top, bottom: pop.bottom, left: pop.left, right: pop.right };
        }, popup);
        assert.ok(m.bottom <= m.pvBottom, `popup bottom ${m.bottom} is below the preview bottom ${m.pvBottom} (${Math.round(m.bottom - m.pvBottom)} px out)`);
        assert.ok(m.top >= m.pvTop, `popup top ${m.top} is above the preview top ${m.pvTop}`);
        assert.ok(m.left >= m.pvLeft && m.right <= m.pvRight, `popup x ${m.left}-${m.right} is outside the preview ${m.pvLeft}-${m.pvRight}`);
      } finally { await page.close(); }
    });
  }
}

// ---------------- SITE-46 / UXR-R3 ----------------
test("SITE-46 UXR-R3 no page's lead, paragraph or API cell shows a raw backtick; inline code is <code>", { skip: NO_PW, timeout: 300000 }, async () => {
  const bad = [];
  const page = await browser.newPage({ viewport: PHONE });
  try {
    for (const slug of slugs) {
      await page.goto(`${srv.base}components/${slug}/`, { waitUntil: "networkidle" });
      const hits = await page.evaluate(() =>
        [...document.querySelectorAll("main .lead, main p, main td, main li, main h2, main h3")]
          .filter((e) => (e.textContent || "").includes("`")).map((e) => (e.textContent || "").slice(0, 80)));
      for (const h of hits) bad.push(`${slug}: ${h}`);
    }
  } finally { await page.close(); }
  assert.equal(bad.length, 0, `${bad.length} text blocks show a raw backtick:\n${bad.slice(0, 10).join("\n")}`);
});

// ---------------- SITE-47 / UXR-R4 ----------------
test("SITE-47 UXR-R4 at 390 px no API-table prop name wraps or breaks mid-word (all pages)", { skip: NO_PW, timeout: 300000 }, async () => {
  const bad = [];
  let tables = 0;
  const page = await browser.newPage({ viewport: PHONE });
  try {
    for (const slug of slugs) {
      await page.goto(`${srv.base}components/${slug}/`, { waitUntil: "networkidle" });
      const res = await page.evaluate(() => {
        const out = [];
        const rows = document.querySelectorAll("main table tbody tr");
        for (const tr of rows) {
          const td = tr.querySelector("td:first-child");
          const code = td?.querySelector("code");
          if (!td || !code) continue;
          const lines = new Set([...code.getClientRects()].map((r) => Math.round(r.top / 4)));
          const cell = td.getBoundingClientRect();
          const c = code.getBoundingClientRect();
          out.push({ name: code.textContent, lines: lines.size, wraps: lines.size > 1, overflow: td.scrollWidth > td.clientWidth + 1 || c.right > cell.right + 1, ws: getComputedStyle(code).whiteSpace + "/" + getComputedStyle(td).whiteSpace });
        }
        return { n: document.querySelectorAll("main table").length, out };
      });
      tables += res.n;
      for (const o of res.out) if (o.wraps || o.overflow) bad.push(`${slug}.${o.name} (${o.lines} lines, white-space ${o.ws}, overflow ${o.overflow})`);
    }
  } finally { await page.close(); }
  assert.ok(tables > 0, "no API tables found: the test is not looking at the page");
  assert.equal(bad.length, 0, `${bad.length} prop names wrap or overflow at 390 px, e.g.\n${bad.slice(0, 10).join("\n")}`);
});

// ---------------- SITE-48 / UXR-R5 ----------------
for (const slug of ["banner", "menu", "keyboardavoidingform"]) {
  test(`SITE-48 UXR-R5 at 390 px on ${slug} the arrows, Docs and API Reference chips and Preview/Code tabs are >=44x44`, { skip: NO_PW, timeout: 120000 }, async () => {
    const page = await open(slug, PHONE);
    try {
      const groups = await page.evaluate(() => {
        const sizes = (sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; });
        return { arrows: sizes(".arrows a"), chips: sizes(".chips a"), tabs: sizes('.tabs [role="tab"]') };
      });
      const small = [];
      for (const [g, list] of Object.entries(groups)) {
        assert.ok(list.length > 0, `no ${g} found on ${slug}`);
        for (const s of list) if (s.w < 44 || s.h < 44) small.push(`${g} "${s.t}" ${s.w}x${s.h}`);
      }
      assert.equal(small.length, 0, `under 44x44: ${small.join("; ")}`);
    } finally { await page.close(); }
  });
}
