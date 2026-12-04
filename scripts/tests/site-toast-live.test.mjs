// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-22 (B2, docs/product/SPEC-SITE-REUSABLES.md PR 6) in a real browser: the docs site's Toast preview, served under
// /building-blocks/ the way Pages serves it. The jest SITE-22 tests run on iOS with the native AccessibilityInfo mock
// (screen reader off), so they never saw the web path. Found by qa-tdd's PR 6 green check, 2026-12-04 (QA-R6, QA-R7):
//   - QA-R6: react-native-web's AccessibilityInfo.isScreenReaderEnabled() always resolves true, so on the web every
//     toast is treated as "screen reader on" and never leaves; presses 2 and 3 queue behind it and never show.
//   - QA-R7: in the docs-site preview the toast layer gets about 1100 px of bottom padding, so the toast is drawn above
//     the top of the window (y about -437) and nobody sees it.
// Browser cases need Playwright with Chromium and skip, labeled, where it is missing (CI's npm test job).
// SITE_DIST=<built folder> reuses a build you just made instead of building fresh. Written first (red) by qa-tdd.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSite, hasPlaywright, serveUnder } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";

let srv = null;
let browser = null;

before(async () => {
  if (NO_PW) return;
  const site = process.env.SITE_DIST || buildSite(ROOT);
  srv = await serveUnder(site);
  const { loadPlaywright } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);
  browser = await loadPlaywright().chromium.launch();
});

after(async () => {
  await browser?.close();
  srv?.server.close();
});

/** Every toast on the page with whether it is inside the window. */
const toasts = (page) => page.evaluate(() => [...document.querySelectorAll('[data-testid="toast"]')].map((e) => {
  const r = e.getBoundingClientRect();
  return { y: Math.round(r.y), inView: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
}));

async function open(viewport) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${srv.base}components/toast/`, { waitUntil: "networkidle" });
  return page;
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`SITE-22 QA-R7 at ${viewport.width} px, pressing "Show toast" draws the toast inside the window`, { skip: NO_PW, timeout: 180000 }, async () => {
    const page = await open(viewport);
    try {
      await page.getByRole("button", { name: "Show toast" }).click();
      await page.waitForTimeout(500);
      const shown = await toasts(page);
      assert.equal(shown.length, 1, `want 1 toast after one press, got ${JSON.stringify(shown)}`);
      assert.ok(shown[0].inView, `the toast is outside the window (y ${shown[0].y})`);
    } finally { await page.close(); }
  });
}

test('SITE-22 QA-R6 on the web, each of 3 presses of "Show toast" (6 s apart) shows a toast that goes away on its own', { skip: NO_PW, timeout: 180000 }, async () => {
  const page = await open({ width: 1280, height: 900 });
  try {
    const btn = page.getByRole("button", { name: "Show toast" });
    const after = [];
    for (let i = 1; i <= 3; i++) {
      await btn.click();
      await page.mouse.move(2, 2);
      await page.waitForTimeout(300);
      const now = await toasts(page);
      assert.equal(now.length, 1, `press ${i}: want 1 toast, got ${now.length}`);
      await page.waitForTimeout(6000);
      after.push((await toasts(page)).length);
    }
    assert.deepEqual(after, [0, 0, 0], `toasts still on screen 6 s after each press: ${after.join(", ")}`);
  } finally { await page.close(); }
});
