#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-27, SITE-43 (docs/product/SPEC-SITE-ROLLOUT.md): the render sweep over a built docs site.
//   node scripts/site-render-check.mjs site-dist
// Serves the folder under /building-blocks/, opens components/<slug>/ for every page at 390 x 844 in light and dark
// (?mode=), and prints one line per page: `ok <slug>` or `FAIL <slug> <reasons>`. Exit 1 when any page has a page error,
// a console error, an empty preview, no code, sideways scroll, or a preview taller than one screen (the Button page may
// be three). One bad page never stops the rest. 0 pages: exit 1 with "0 pages". Usage error or no folder: exit 2.
// Only network use: a static server on 127.0.0.1. Needs Playwright with Chromium (not part of `npm test`).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadPlaywright, serve, SITE_BASE } from "./site-code-check.mjs";

export const WIDTH = 390;
export const HEIGHT = 844;
const MODES = ["light", "dark"];
/** Preview budget in px: one screen, three for the Button page (SITE-43). */
export const budgetFor = (slug) => (slug === "button" ? HEIGHT * 3 : HEIGHT);

/** Slugs of the built site: every components/<slug>/ folder that has an index.html. */
export function sitePages(site) {
  const dir = path.join(site, "components");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "index.html"))).sort();
}

/** The reasons one page fails in one mode (empty list = fine). */
async function inspect(browser, base, slug, mode) {
  const reasons = [];
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  try {
    page.on("pageerror", (e) => reasons.push(`page error: ${String(e?.message ?? e).split("\n")[0].slice(0, 100)}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      if (/favicon/.test(m.location()?.url ?? "")) return;
      reasons.push(`console error: ${m.text().split("\n")[0].slice(0, 100)}`);
    });
    await page.goto(`${base}components/${slug}/?mode=${mode}`, { waitUntil: "load" });
    await page.locator(".preview,[data-preview]").first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const box = document.querySelector(".preview,[data-preview]");
      const r = box?.getBoundingClientRect();
      const pres = [...document.querySelectorAll("pre")].filter((el) => {
        const b = el.getBoundingClientRect(); const s = getComputedStyle(el);
        return b.width > 0 && b.height > 0 && s.visibility !== "hidden";
      }).map((el) => el.innerText);
      return { hasBox: !!box, children: box?.childElementCount ?? 0, h: r?.height ?? 0, w: r?.width ?? 0, scroll: document.documentElement.scrollWidth, pres };
    });
    if (!m.hasBox || m.children === 0 || m.h <= 0 || m.w <= 0) reasons.push("empty preview");
    if (m.scroll > WIDTH) reasons.push(`sideways scroll: scrollWidth ${m.scroll} > ${WIDTH}`);
    if (Math.ceil(m.h) > budgetFor(slug)) reasons.push(`preview too tall: ${Math.ceil(m.h)} px > ${budgetFor(slug)}`);
    if (!m.pres.some((t) => t.trim() !== "" && t.includes("<"))) reasons.push("no code");
  } catch (e) {
    reasons.push(`page did not render: ${String(e?.message ?? e).split("\n")[0].slice(0, 100)}`);
  } finally { await page.close(); }
  return reasons;
}

async function main(argv) {
  const site = argv[0];
  if (!site || argv.length !== 1) { console.error("usage: site-render-check.mjs <built site folder>"); return 2; }
  if (!fs.existsSync(site)) { console.error(`site-render-check: no ${site}: build the site first (npm run build-site)`); return 2; }
  const slugs = sitePages(site);
  if (slugs.length === 0) { console.error(`site-render-check: 0 pages in ${site}: no components/<slug>/index.html`); console.log("FAIL 0 pages"); return 1; }
  const { chromium } = loadPlaywright();
  const { server, base } = await serve(site, SITE_BASE);
  const browser = await chromium.launch();
  let failed = 0;
  try {
    for (const slug of slugs) {
      const found = [];
      for (const mode of MODES) {
        for (const r of await inspect(browser, base, slug, mode)) {
          const t = `${r} (${mode})`;
          if (!found.some((f) => f.startsWith(r))) found.push(t);
        }
      }
      if (found.length) { failed++; console.log(`FAIL ${slug} ${found.join("; ")}`); } else console.log(`ok ${slug}`);
    }
  } finally { await browser.close(); server.close(); }
  console.log(failed ? `site-render-check: ${failed} of ${slugs.length} page(s) failed` : `site-render-check: all ${slugs.length} pages ok`);
  return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(`site-render-check: ${e?.message ?? e}`); process.exit(2); });
}
