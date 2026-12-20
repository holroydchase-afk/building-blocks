// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Visual baselines (queue issue abundance-town#386): each of the 20 components in tests/visual/components.mjs is shot
// in its Light and Dark story in a BUILT Storybook in headless Chromium at 390 px (deviceScaleFactor 1, caret hidden,
// animations off) and compared with tests/visual/baselines/<Name>-<mode>.png. A missing baseline fails; so does a
// change over the threshold. Updating is a separate step: VISUAL_UPDATE=1 (what tests/visual/update-baselines.mjs
// sets) writes the shots as the new baselines instead of comparing.
//   node --test tests/visual/visual.browser.test.mjs
// Env: VISUAL_STORYBOOK (default storybook-static), VISUAL_BASELINES (default tests/visual/baselines), VISUAL_OUT
// (writes actual/ and diff/ images of failures, baselines/ in update mode, and visual-report.md), VISUAL_ONLY (comma
// list of names), VISUAL_REQUIRE_BROWSER=1 (a missing browser or build fails instead of skipping; the Mac job sets it).
// Without Playwright, Chromium or a build it skips and prints "visual: SKIP <reason>" (this cloud sandbox, `npm test`).
// Network: a static server on 127.0.0.1 only; every other request from the page is aborted.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BASELINE_DIR, baselineName, compareImages, shotPlan, skipReason, storyFor, updateMode } from './visual-lib.mjs';
import { MAX_HEIGHT, MODES, VIEWPORT, VISUAL_COMPONENTS } from './components.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const STORYBOOK = path.resolve(ROOT, process.env.VISUAL_STORYBOOK || 'storybook-static');
const BASELINES = path.resolve(ROOT, process.env.VISUAL_BASELINES || BASELINE_DIR);
const OUT = process.env.VISUAL_OUT || '';
const UPDATE = updateMode(process.env);
const REQUIRE = process.env.VISUAL_REQUIRE_BROWSER === '1';
const ONLY = (process.env.VISUAL_ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
const NAMES = ONLY.length ? VISUAL_COMPONENTS.filter((n) => ONLY.includes(n)) : VISUAL_COMPONENTS;

const site = await import(pathToFileURL(path.join(ROOT, 'scripts', 'site-code-check.mjs')).href);
const reason = skipReason({ loadPlaywright: site.loadPlaywright, storybookDir: STORYBOOK, exists: fs.existsSync });

if (reason) {
  console.log(`visual: SKIP ${reason}`);
  if (REQUIRE) test('visual baselines need a browser and a build (VISUAL_REQUIRE_BROWSER=1)', () => assert.fail(`cannot run: ${reason}`));
  else test('visual baselines', { skip: reason }, () => {});
} else {
  const QUIET = '*, *::before, *::after { caret-color: transparent !important; transition: none !important; animation: none !important; }';
  let browser;
  let server;
  let base;
  let index;
  const rows = [];
  const write = (sub, file, buf) => { if (!OUT) return; const d = path.join(OUT, sub); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, file), buf); };

  before(async () => {
    index = site.readIndex(STORYBOOK);
    ({ server, base } = await site.serve(STORYBOOK));
    browser = await site.loadPlaywright().chromium.launch();
    if (UPDATE) fs.mkdirSync(BASELINES, { recursive: true });
  });

  after(async () => {
    await browser?.close();
    server?.close();
    const report = ['# Visual baselines', '', `${UPDATE ? 'Update run: wrote' : 'Compare run:'} ${rows.length} shots at ${VIEWPORT.width} px.`, '',
      '| Shot | Size | Result |', '|---|---|---|', ...rows.map((r) => `| ${r.file} | ${r.size} | ${r.result} |`)].join('\n') + '\n';
    if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'visual-report.md'), report); }
    console.log(report);
  });

  /** One shot of the page from its top, the window's width wide, at least one window and at most MAX_HEIGHT tall. */
  async function shoot(id, mode) {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, colorScheme: mode === 'dark' ? 'dark' : 'light', reducedMotion: 'reduce' });
    await context.route((u) => !/^https?:\/\/127\.0\.0\.1[:/]/.test(u.toString()), (r) => r.abort());
    const page = await context.newPage();
    try {
      await site.openEntry(page, base, id, mode);
      await page.addStyleTag({ content: QUIET });
      await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
      // From the top of the page, at least one window tall: a Modal or BottomSheet draws in a layer outside the story
      // root, so the root's own box can be empty while the story shows plenty.
      const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, window.innerHeight));
      const clip = { x: 0, y: 0, width: VIEWPORT.width, height: Math.max(1, Math.min(MAX_HEIGHT, Math.ceil(height))) };
      return await page.screenshot({ clip, fullPage: true, animations: 'disabled', caret: 'hide', type: 'png' });
    } finally { await context.close(); }
  }

  for (const name of NAMES) {
    for (const mode of MODES) {
      const file = baselineName(name, mode);
      test(`VB ${name} ${mode}: ${UPDATE ? 'writes the baseline' : 'matches its baseline'}`, { timeout: 120000 }, async () => {
        const id = storyFor(index, name, mode);
        assert.ok(id, `no Native/${name} ${mode === 'dark' ? 'Dark' : 'Light'} story in the build`);
        const shot = await shoot(id, mode);
        const size = `${(shot.length / 1024).toFixed(1)} KB`;
        const basePath = path.join(BASELINES, file);
        const plan = shotPlan({ update: UPDATE, exists: fs.existsSync(basePath) });
        if (plan === 'write') {
          fs.writeFileSync(path.join(BASELINES, file), shot);
          write('baselines', file, shot);
          rows.push({ file, size, result: 'written' });
          return;
        }
        if (plan === 'missing') {
          write('actual', file, shot);
          rows.push({ file, size, result: 'no baseline' });
          assert.fail(`no baseline ${path.relative(ROOT, basePath)}: make it on purpose with node tests/visual/update-baselines.mjs on the Mac (docs/eng/VISUAL-BASELINES.md)`);
        }
        const v = compareImages(fs.readFileSync(basePath), shot);
        rows.push({ file, size, result: v.ok ? `same (${v.reason})` : `CHANGED: ${v.reason}` });
        if (!v.ok) {
          write('actual', file, shot);
          if (v.diff) write('diff', file, v.diff);
          assert.fail(`${file}: ${v.reason}. If the change is meant, update this baseline on purpose (docs/eng/VISUAL-BASELINES.md).`);
        }
      });
    }
  }
}
