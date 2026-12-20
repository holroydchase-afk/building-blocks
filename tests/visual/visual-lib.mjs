// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Pure helpers for the visual baselines (tests/visual/visual.browser.test.mjs). No browser, no network: VB-1..VB-6 in
// tests/visual/visual.test.ts drive them directly.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './png.mjs';
import { CHANNEL_TOLERANCE, MAX_DIFF_RATIO } from './components.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Where the committed baselines live. */
export const BASELINE_DIR = path.join(ROOT, 'tests', 'visual', 'baselines');

/** The file name of one baseline: <Name>-<mode>.png. */
export const baselineName = (name, mode) => `${name}-${mode}.png`;

/** VB-2: the baseline files (names) missing from dir, in list order, light before dark. */
export function missingBaselines(names, modes, dir = BASELINE_DIR) {
  return names.flatMap((n) => modes.map((m) => baselineName(n, m))).filter((f) => !fs.existsSync(path.join(dir, f)));
}

/** VB-2 (BUG-1): what one shot does. Update mode writes; otherwise a missing baseline fails, an existing one is compared. */
export const shotPlan = ({ update, exists }) => (update ? 'write' : exists ? 'compare' : 'missing');

/** VB-6: baselines are written only when VISUAL_UPDATE is exactly "1" (set by tests/visual/update-baselines.mjs). */
export const updateMode = (env) => env.VISUAL_UPDATE === '1';

const sanitize = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const exportToId = (name) => sanitize(String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([A-Za-z])([0-9])/g, '$1 $2'));

function nativeStories(root) {
  const dir = path.join(root, 'src', 'native', 'stories');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.stories.tsx')).sort().flatMap((f) => {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const title = /title:\s*'([^']+)'/.exec(text)?.[1];
    if (!title || !title.startsWith('Native/')) return [];
    return [{ name: title.slice('Native/'.length), title, file: f, stories: [...text.matchAll(/^export const ([A-Z][A-Za-z0-9]*)\b/gm)].map((m) => m[1]) }];
  });
}

/** A stand-in for Storybook's index.json built from the story files (ids as Storybook makes them). */
export function indexFromSources(root) {
  const entries = {};
  for (const s of nativeStories(root)) for (const story of s.stories) {
    const id = `${sanitize(s.title)}--${exportToId(story)}`;
    entries[id] = { id, title: s.title, name: story, type: 'story' };
  }
  return { v: 5, entries };
}

/** The story that shows a component in a mode: its Light story for light, its Dark story for dark; null when missing. */
export function storyFor(index, name, mode) {
  const id = `${sanitize(`Native/${name}`)}--${mode === 'dark' ? 'dark' : 'light'}`;
  const e = index?.entries?.[id];
  return e && e.type === 'story' ? id : null;
}

/**
 * How the list was picked: every Native component with a Light and a Dark story, ranked by how many times src renders
 * it (`<Name ` or `<Name>` or `<Name/`), leaving out tests and the component's own story; ties broken by name.
 */
export function rankComponents(root) {
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== '__tests__' && e.name !== 'node_modules') walk(p); } else if (e.name.endsWith('.tsx')) files.push(p);
  } };
  walk(path.join(root, 'src'));
  const texts = files.map((f) => ({ f, text: fs.readFileSync(f, 'utf8') }));
  return nativeStories(root).filter((s) => s.stories.includes('Light') && s.stories.includes('Dark')).map((s) => {
    const own = path.join(root, 'src', 'native', 'stories', s.file);
    const re = new RegExp(`<${s.name}[\\s/>]`, 'g');
    const uses = texts.filter((t) => t.f !== own).reduce((n, t) => n + (t.text.match(re)?.length ?? 0), 0);
    return { name: s.name, uses };
  }).sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name));
}

/**
 * VB-4: compares two PNGs. Same size, and at most MAX_DIFF_RATIO of pixels with a channel off by more than
 * CHANNEL_TOLERANCE. Returns { ok, reason, diffPixels, diff } where diff is a PNG with differing pixels in red.
 */
export function compareImages(baseline, actual, { tolerance = CHANNEL_TOLERANCE, maxRatio = MAX_DIFF_RATIO } = {}) {
  const a = decodePng(baseline);
  const b = decodePng(actual);
  if (a.width !== b.width || a.height !== b.height) return { ok: false, reason: `size changed from ${a.width}x${a.height} to ${b.width}x${b.height}`, diffPixels: -1, diff: null };
  const out = Buffer.alloc(a.data.length);
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const off = Math.abs(a.data[i] - b.data[i]) > tolerance || Math.abs(a.data[i + 1] - b.data[i + 1]) > tolerance
      || Math.abs(a.data[i + 2] - b.data[i + 2]) > tolerance || Math.abs(a.data[i + 3] - b.data[i + 3]) > tolerance;
    if (off) { n++; out[i] = 255; out[i + 1] = 0; out[i + 2] = 0; out[i + 3] = 255; }
    else { const g = Math.round((a.data[i] + a.data[i + 1] + a.data[i + 2]) / 3); out[i] = g; out[i + 1] = g; out[i + 2] = g; out[i + 3] = 60; }
  }
  const total = a.width * a.height;
  const ok = n / total <= maxRatio;
  return { ok, reason: ok ? `${n} pixels differ (within ${maxRatio * 100}%)` : `${n} pixels differ (${((n / total) * 100).toFixed(2)}% of ${total}; over ${maxRatio * 100}%)`, diffPixels: n, diff: encodePng({ width: a.width, height: a.height, data: out }) };
}

/** VB-5: why the browser run can't happen here, or null when it can. Checks Playwright, then Chromium, then the build. */
export function skipReason({ loadPlaywright, storybookDir, exists }) {
  let pw;
  try { pw = loadPlaywright(); } catch (e) { return `Playwright is not installed (${String(e?.message ?? e).split('\n')[0]})`; }
  let exe = '';
  try { exe = pw.chromium.executablePath(); } catch (e) { return `Chromium is not installed for Playwright (${String(e?.message ?? e).split('\n')[0]})`; }
  if (!exe || !exists(exe)) return `Chromium is not installed for Playwright (no ${exe || 'executable'}; run npx playwright install chromium)`;
  if (!exists(path.join(storybookDir, 'index.json'))) return `no Storybook build at ${storybookDir} (run npm run build-storybook)`;
  return null;
}
