// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UXR-R1 and UXR-R2 (docs/runs/2026-12-04-ux-reviewer-site-pr6.md, docs site PR 6) in a real browser: the shape of the
// docs site's Toast and Button previews, served under /building-blocks/ the way Pages serves it.
//   - UXR-R1 (AC-R1): after "Show toast" the toast is 280-420 px wide (at 390 px: the preview's width minus 32 px),
//     fully inside .preview, and "Saved." and Close share one row (vertical centres within 4 px). Round 1 measured
//     108x98 with Close wrapped under "Saved.", because the toast layer sits in the shrink-wrapped story box.
//   - UXR-R2 (AC-R2): the Button and Toast previews are both 450 px tall and each trigger's centre is within 4 px of
//     its preview's centre. Round 1 measured the Toast preview at 486 px with the trigger 33 px from its top.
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

const VIEWS = [
  { width: 1440, height: 900, mode: "light" },
  { width: 1440, height: 900, mode: "dark" },
  { width: 390, height: 844, mode: "light" },
  { width: 390, height: 844, mode: "dark" },
];

async function open(slug, { width, height, mode }) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: mode });
  await page.goto(`${srv.base}components/${slug}/?mode=${mode}`, { waitUntil: "networkidle" });
  return page;
}

const box = (r) => r && ({ x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 });

for (const view of VIEWS) {
  test(`UXR-R1 AC-R1 at ${view.width} px ${view.mode}, "Show toast" draws a one-row toast 280-420 px wide inside the preview`, { skip: NO_PW, timeout: 180000 }, async () => {
    const page = await open("toast", view);
    try {
      await page.getByRole("button", { name: "Show toast" }).click();
      await page.mouse.move(2, 2);
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => {
        const r = (e) => e && e.getBoundingClientRect().toJSON();
        const toast = document.querySelector('[data-testid="toast"]');
        const preview = document.querySelector(".preview");
        const text = toast && [...toast.querySelectorAll("*")].find((e) => e.children.length === 0 && e.textContent.trim() === "Saved.");
        const close = toast && [...toast.querySelectorAll('[role="button"], button')].find((e) => (e.getAttribute("aria-label") || e.textContent).trim() === "Close");
        return { toast: r(toast), preview: r(preview), text: r(text), close: r(close) };
      });
      assert.ok(m.toast && m.preview && m.text && m.close, `missing piece: ${JSON.stringify({ toast: !!m.toast, preview: !!m.preview, text: !!m.text, close: !!m.close })}`);
      const t = box(m.toast), p = box(m.preview);
      const where = `toast ${JSON.stringify(t)}, preview ${JSON.stringify(p)}`;
      assert.ok(t.w >= 280 && t.w <= 420, `toast is ${t.w} px wide, want 280-420 (${where})`);
      if (view.width === 390) {
        assert.ok(Math.abs(t.w - (p.w - 32)) <= 1, `at 390 px the toast should be the preview's width minus 32 (${p.w - 32}), got ${t.w} (${where})`);
      }
      assert.ok(t.x >= p.x - 0.5 && t.y >= p.y - 0.5 && t.x + t.w <= p.x + p.w + 0.5 && t.y + t.h <= p.y + p.h + 0.5,
        `toast is not fully inside .preview (${where})`);
      const textMid = m.text.y + m.text.height / 2, closeMid = m.close.y + m.close.height / 2;
      assert.ok(Math.abs(textMid - closeMid) <= 4,
        `"Saved." and Close are not on one row: centres ${textMid.toFixed(1)} and ${closeMid.toFixed(1)} (text ${JSON.stringify(box(m.text))}, Close ${JSON.stringify(box(m.close))})`);
    } finally { await page.close(); }
  });
}

for (const mode of ["light", "dark"]) {
  for (const [slug, trigger] of [["button", "Save changes"], ["toast", "Show toast"]]) {
    test(`UXR-R2 AC-R2 at 1440 px ${mode}, the ${slug} preview is 450 px tall with "${trigger}" centred in it`, { skip: NO_PW, timeout: 180000 }, async () => {
      const page = await open(slug, { width: 1440, height: 900, mode });
      try {
        const btn = page.locator(".preview").getByRole("button", { name: trigger, exact: true });
        assert.equal(await btn.count(), 1, `want one "${trigger}" button in the ${slug} preview`);
        const b = await btn.boundingBox();
        const p = await page.locator(".preview").boundingBox();
        const where = `preview ${JSON.stringify(box(p))}, "${trigger}" ${JSON.stringify(box(b))}`;
        assert.ok(Math.abs(p.height - 450) <= 0.5, `the ${slug} preview is ${p.height} px tall, want 450 (${where})`);
        const dx = (b.x + b.width / 2) - (p.x + p.width / 2), dy = (b.y + b.height / 2) - (p.y + p.height / 2);
        assert.ok(Math.abs(dx) <= 4 && Math.abs(dy) <= 4, `"${trigger}" is ${dx.toFixed(1)} px across and ${dy.toFixed(1)} px down from the preview's centre, want within 4 (${where})`);
      } finally { await page.close(); }
    });
  }
}
