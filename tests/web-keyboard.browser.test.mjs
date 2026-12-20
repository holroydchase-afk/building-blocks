// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Keyboard reachability sweep for the web (queue issue abundance-town#381). For every INTERACTIVE Native component
// (tests/web-keyboard-components.mjs) it opens the component's Light story in a BUILT Storybook in headless Chromium,
// presses Tab from the top of the page and records each focus stop: whether it is inside the story, its role and name,
// and whether the focused element visibly changes (pixels around it, focused vs blurred, caret hidden). Then for up to
// three stops it reloads the story, tabs back to the stop and presses the keys its role must answer (Enter, Space, or an
// arrow for sliders) and checks something handled them. Findings get stable ids (KB-<Name>-<kind>[-<n>]); a filed one
// goes in KNOWN with its reason and is reported, not failed.
//   node --test tests/web-keyboard.browser.test.mjs
// Env: WEB_KEYBOARD_STORYBOOK (default storybook-static), WEB_KEYBOARD_OUT (writes keyboard-report.md and .json there),
// WEB_KEYBOARD_ONLY (comma list of names), WEB_KEYBOARD_REQUIRE_BROWSER=1 (a missing browser or build fails instead
// of skipping: the Mac dispatch job in abundance-town sets it).
// Without Playwright, Chromium or a build it skips and prints "web-keyboard: SKIP <reason>" (this cloud sandbox, `npm test`).
// Network: a static server on 127.0.0.1 only; every other request from the page is aborted.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ACTIVATION_STOPS, TAB_LIMIT, analyzeWalk, formatReport, judgeActivation, keysFor, pickStory, skipReason } from './web-keyboard-lib.mjs';
import { INTERACTIVE, KNOWN } from './web-keyboard-components.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORYBOOK = path.resolve(ROOT, process.env.WEB_KEYBOARD_STORYBOOK || 'storybook-static');
const OUT = process.env.WEB_KEYBOARD_OUT || '';
const REQUIRE = process.env.WEB_KEYBOARD_REQUIRE_BROWSER === '1';
const ONLY = (process.env.WEB_KEYBOARD_ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
const NAMES = ONLY.length ? INTERACTIVE.filter((n) => ONLY.includes(n)) : INTERACTIVE;

const site = await import(pathToFileURL(path.join(ROOT, 'scripts', 'site-code-check.mjs')).href);
const reason = skipReason({ loadPlaywright: site.loadPlaywright, storybookDir: STORYBOOK, exists: fs.existsSync });

if (reason) {
  console.log(`web-keyboard: SKIP ${reason}`);
  if (REQUIRE) test('web keyboard sweep needs a browser and a build (WEB_KEYBOARD_REQUIRE_BROWSER=1)', () => assert.fail(`cannot run: ${reason}`));
  else test('web keyboard sweep', { skip: reason }, () => {});
} else {
  const QUIET = '*, *::before, *::after { caret-color: transparent !important; transition: none !important; animation: none !important; }';
  let browser;
  let server;
  let base;
  let index;
  const results = [];

  before(async () => {
    index = site.readIndex(STORYBOOK);
    ({ server, base } = await site.serve(STORYBOOK));
    browser = await site.loadPlaywright().chromium.launch();
  });

  after(async () => {
    await browser?.close();
    server?.close();
    if (OUT) {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, 'keyboard-report.md'), formatReport(results, KNOWN));
      fs.writeFileSync(path.join(OUT, 'keyboard-report.json'), JSON.stringify(results, null, 2) + '\n');
    }
    console.log(formatReport(results, KNOWN));
  });

  /** Opens a story fresh, with the caret, transitions and animations off and only 127.0.0.1 reachable. */
  async function open(page, id) {
    await site.openEntry(page, base, id, 'light');
    await page.addStyleTag({ content: QUIET });
    await page.evaluate(() => { document.activeElement?.blur?.(); });
  }

  /**
   * What has focus now, or null at the page body. "Inside the story" means inside #storybook-root or in a layer the
   * story drew outside it (react-native-web's Modal portals to the body), i.e. anywhere but Storybook's own parts.
   */
  const describeActive = () => {
    const STORYBOOK_CHROME = '#storybook-docs, .sb-errordisplay, .sb-nopreview, .sb-preparing-story, .sb-preparing-docs';
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return null;
    const keyOf = (n) => { const parts = []; for (let e = n; e && e !== document.body; e = e.parentElement) parts.unshift(`${e.tagName}:${e.parentElement ? [...e.parentElement.children].indexOf(e) : 0}`); return parts.join('/'); };
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || '').toLowerCase();
    const implicit = tag === 'button' ? 'button' : tag === 'a' && el.hasAttribute('href') ? 'link' : tag === 'textarea' ? 'textbox' : tag === 'select' ? 'combobox'
      : tag === 'input' ? ({ checkbox: 'checkbox', radio: 'radio', range: 'slider', button: 'button', submit: 'button', search: 'searchbox' }[type] ?? 'textbox') : '';
    const byIds = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    const label = el.getAttribute('aria-label') || byIds || [...(el.labels ?? [])].map((l) => l.textContent).join(' ') || (el.innerText || '').trim() || el.getAttribute('placeholder') || el.getAttribute('title') || '';
    const r = el.getBoundingClientRect();
    return { key: keyOf(el), tag, role: el.getAttribute('role') || implicit, label: label.trim().slice(0, 120), inRoot: !!document.querySelector('#storybook-root')?.contains(el) || !el.closest(STORYBOOK_CHROME),
      rect: { x: r.x, y: r.y, width: r.width, height: r.height }, width: r.width, height: r.height };
  };

  const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

  /** Focused vs blurred pixels in a box 8 px around the element; refocuses it afterwards so Tab carries on from it. */
  async function focusVisible(page) {
    const rect = await page.evaluate(() => { const el = document.activeElement; el?.scrollIntoView?.({ block: 'center', inline: 'center' }); const r = el?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : { x: 0, y: 0, width: 0, height: 0 }; });
    if (!(rect.width > 0 && rect.height > 0)) return false;
    const vp = page.viewportSize();
    if (rect.x >= vp.width || rect.y >= vp.height || rect.x + rect.width <= 0 || rect.y + rect.height <= 0) return false;
    const x = Math.max(0, Math.floor(rect.x - 8));
    const y = Math.max(0, Math.floor(rect.y - 8));
    const clip = { x, y, width: Math.max(1, Math.min(vp.width - x, Math.ceil(rect.width + 16))), height: Math.max(1, Math.min(vp.height - y, Math.ceil(rect.height + 16))) };
    await frame(page);
    const focused = await page.screenshot({ clip });
    await page.evaluate(() => { window.__kbLast = document.activeElement; window.__kbLast?.blur?.(); });
    await frame(page);
    await page.waitForTimeout(50);
    const blurred = await page.screenshot({ clip });
    await page.evaluate(() => { window.__kbLast?.focus?.({ preventScroll: true }); });
    await frame(page);
    return !focused.equals(blurred);
  }

  async function walk(page) {
    const stops = [];
    for (let i = 0; i < TAB_LIMIT; i++) {
      await page.keyboard.press('Tab');
      await frame(page);
      const info = await page.evaluate(describeActive);
      if (!info) break;
      const last = stops.length;
      if (last >= 2 && stops[last - 1].key === info.key && stops[last - 2].key === info.key) { stops.push({ ...stops[last - 1] }); break; } // third time on one element: trapped
      if (last > 1 && info.key === stops[0].key && info.key !== stops[last - 1].key) break; // wrapped round
      if (!info.inRoot && stops.some((s) => s.inRoot)) break; // left the story
      info.visible = info.inRoot ? await focusVisible(page) : false;
      stops.push(info);
    }
    return stops;
  }

  /** Reloads the story, tabs to the n-th press, presses key and reports what changed. */
  async function activate(page, id, presses, stop, key) {
    await open(page, id);
    for (let i = 0; i < presses; i++) await page.keyboard.press('Tab');
    await frame(page);
    const now = await page.evaluate(describeActive);
    if (!now || now.key !== stop.key) return { ok: false, how: `could not tab back to stop ${presses}`, skipped: true };
    await page.evaluate(() => {
      const w = window;
      const stateOf = (e) => ['aria-checked', 'aria-pressed', 'aria-expanded', 'aria-selected', 'aria-valuenow', 'aria-valuetext'].map((a) => e.getAttribute(a)).join('|') + '|' + (e.value ?? '');
      w.__kb = { captured: false, bubbled: false, prevented: false, dom: false, el: document.activeElement, state: stateOf(document.activeElement), stateOf };
      window.addEventListener('keydown', (e) => { w.__kb.captured = true; setTimeout(() => { if (e.defaultPrevented) w.__kb.prevented = true; }, 0); }, true);
      window.addEventListener('keydown', () => { w.__kb.bubbled = true; }, false);
      new MutationObserver(() => { w.__kb.dom = true; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    // BUG-1: watch a quiet moment first; a page that changes with no key pressed can't prove the key did anything.
    await page.waitForTimeout(300);
    const domNoisy = await page.evaluate(() => { const n = window.__kb.dom; window.__kb.dom = false; return n; });
    const url = page.url();
    await page.keyboard.press(key === ' ' ? 'Space' : key);
    await page.waitForTimeout(300);
    let obs;
    try {
      obs = await page.evaluate(() => { const k = window.__kb; return { keyCaptured: k.captured, keyBubbled: k.bubbled, defaultPrevented: k.prevented, domChanged: k.dom, focusMoved: document.activeElement !== k.el, stateChanged: k.el.isConnected && k.stateOf(k.el) !== k.state }; });
    } catch {
      obs = { keyCaptured: true, keyBubbled: false, defaultPrevented: false, domChanged: true, focusMoved: page.url() !== url, stateChanged: false };
    }
    return judgeActivation({ role: stop.role, tag: stop.tag, key, domNoisy, ...obs });
  }

  for (const name of NAMES) {
    test(`KB ${name}: every control is reached by Tab, shows focus and answers its keys`, { timeout: 180000 }, async () => {
      const id = pickStory(index, name);
      const row = { name, storyId: id, stops: 0, checks: 0, findings: [] };
      results.push(row);
      if (!id) {
        row.findings.push({ id: `KB-${name}-no-story`, kind: 'no-story', detail: `no Native/${name} story in the build` });
      } else {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await context.route((u) => !/^https?:\/\/127\.0\.0\.1[:/]/.test(u.toString()), (r) => r.abort());
        const page = await context.newPage();
        try {
          await open(page, id);
          const stops = await walk(page);
          row.stops = stops.filter((s) => s.inRoot).length;
          row.findings.push(...analyzeWalk(name, stops));
          const targets = stops.map((s, i) => ({ s, presses: i + 1 })).filter(({ s }) => s.inRoot && keysFor(s.role).length > 0)
            .filter(({ s }, i, all) => all.findIndex((t) => t.s.key === s.key) === i).slice(0, ACTIVATION_STOPS);
          for (const { s, presses } of targets) {
            for (const key of keysFor(s.role)) {
              const v = await activate(page, id, presses, s, key);
              row.checks++;
              if (!v.ok) row.findings.push({ id: `KB-${name}-no-activation-${presses}-${key === ' ' ? 'space' : key.toLowerCase()}`, kind: v.skipped ? 'refocus' : 'no-activation', detail: `stop ${presses} (${s.role} "${s.label.slice(0, 60)}"): ${v.how}` });
            }
          }
        } finally { await context.close(); }
      }
      const open_ = row.findings.filter((f) => !KNOWN[f.id]);
      assert.deepEqual(open_.map((f) => `${f.id}: ${f.detail}`), []);
    });
  }

  test('KB KNOWN has no stale ids (a filed finding that no longer happens must come out of the list)', { skip: ONLY.length > 0 && 'WEB_KEYBOARD_ONLY set' }, () => {
    const seen = new Set(results.flatMap((r) => r.findings.map((f) => f.id)));
    assert.deepEqual(Object.keys(KNOWN).filter((id) => !seen.has(id)), []);
  });
}
