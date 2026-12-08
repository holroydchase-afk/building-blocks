// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-33 (docs/product/SPEC-SITE-ROLLOUT.md, PR 2): the KeyboardAvoidingForm page at 390 x 844 has no sideways scroll
// (document scrollWidth 390, was 440), in light and dark, on a FRESH `npm run build-site`. SITE_DIST=<folder> reuses a build.
// The page exists only once the page list is derived (SITE-26), so until then this is red for "no page"; after that it is
// red for 440 until the story's Frame is capped to its container. Skips, labeled, without Playwright (CI's npm test job).
// Written first (red) by qa-tdd, 2026-12-06. Never edited to get green.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSite, hasPlaywright, serveUnder } from "./site-fixture.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const NO_PW = hasPlaywright() ? false : "Playwright not installed here (CI npm test job); run locally";

test("SITE-33 KeyboardAvoidingForm page: scrollWidth is 390 at 390 px, light and dark", { skip: NO_PW, timeout: 240000 }, async () => {
  const site = process.env.SITE_DIST || buildSite(ROOT);
  const srv = await serveUnder(site);
  const { loadPlaywright } = await import(pathToFileURL(path.join(ROOT, "scripts", "site-code-check.mjs")).href);
  const browser = await loadPlaywright().chromium.launch();
  try {
    assert.ok(fs.existsSync(path.join(site, "components", "keyboardavoidingform", "index.html")), "no components/keyboardavoidingform/ page in the built site");
    for (const mode of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.goto(`${srv.base}components/keyboardavoidingform/?mode=${mode}`, { waitUntil: "networkidle" });
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      const previewW = await page.evaluate(() => (document.querySelector(".preview,[data-preview]")?.scrollWidth ?? -1));
      assert.equal(w, 390, `${mode}: scrollWidth ${w}, preview ${previewW}`);
      await page.close();
    }
  } finally { await browser.close(); srv.server.close(); if (!process.env.SITE_DIST) fs.rmSync(site, { recursive: true, force: true }); }
});
