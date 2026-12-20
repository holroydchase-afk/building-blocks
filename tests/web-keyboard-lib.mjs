// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Pure helpers for the keyboard reachability sweep (tests/web-keyboard.browser.test.mjs). No browser, no network:
// KB-1..KB-7 in tests/web-keyboard.test.ts drive them directly.
import fs from 'node:fs';
import path from 'node:path';

/** At most this many Tab presses per story: enough for the largest story (PinPad's 12 keys plus extras). */
export const TAB_LIMIT = 40;
/** Activation is checked on at most this many stops per story (each check reloads the story). */
export const ACTIVATION_STOPS = 3;

const HANDLER = /\bon[A-Z][A-Za-z]*\s*[=:]/;
const PRESSABLE = /\bPressable\b|\bTextInput\b|\bonKeyDown\b/;

/** Storybook's id for a title or story name: lower case, runs of anything else become one dash. */
export const sanitize = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** A story export (SeveralOpenLight) as Storybook names it in the id (several-open-light). */
export const exportToId = (name) => sanitize(String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([A-Za-z])([0-9])/g, '$1 $2'));

/** Every src/native/stories/*.stories.tsx: { name, title, file, stories, handlers }. */
export function readNativeStories(root) {
  const dir = path.join(root, 'src', 'native', 'stories');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.stories.tsx')).sort().flatMap((f) => {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const title = /title:\s*'([^']+)'/.exec(text)?.[1];
    if (!title || !title.startsWith('Native/')) return [];
    const stories = [...text.matchAll(/^export const ([A-Z][A-Za-z0-9]*)\b/gm)].map((m) => m[1]);
    return [{ name: title.slice('Native/'.length), title, file: path.join('src', 'native', 'stories', f), stories, handlers: HANDLER.test(text) }];
  });
}

/** True when src/native/components/<name>.tsx uses Pressable, TextInput or a key handler. */
export function sourceLooksInteractive(root, name) {
  const f = path.join(root, 'src', 'native', 'components', `${name}.tsx`);
  return fs.existsSync(f) && PRESSABLE.test(fs.readFileSync(f, 'utf8'));
}

/** KB-1/KB-2: compares the lists ({ INTERACTIVE, STATIC }) with the story files. Every array is empty when all is well. */
export function classify(root, lists) {
  const stories = readNativeStories(root);
  const names = new Set(stories.map((s) => s.name));
  const inter = new Set(lists.INTERACTIVE);
  const stat = new Set(Object.keys(lists.STATIC));
  return {
    missing: [...names].filter((n) => !inter.has(n) && !stat.has(n)),
    both: [...inter].filter((n) => stat.has(n)),
    unknown: [...inter, ...stat].filter((n) => !names.has(n)),
    staticWithoutReason: Object.entries(lists.STATIC).filter(([, why]) => typeof why !== 'string' || why.trim() === '').map(([n]) => n),
    mustBeInteractive: stories.filter((s) => stat.has(s.name) && (s.handlers || sourceLooksInteractive(root, s.name))).map((s) => s.name),
  };
}

/** A stand-in for Storybook's index.json built from the story files (ids as Storybook makes them), for KB-3. */
export function indexFromSources(root) {
  const entries = {};
  for (const s of readNativeStories(root)) {
    for (const story of s.stories) {
      const id = `${sanitize(s.title)}--${exportToId(story)}`;
      entries[id] = { id, title: s.title, name: story, type: 'story' };
    }
  }
  return { v: 5, entries };
}

/** The story to sweep for a Native component: its Light story, else its first story; null when it has none. */
export function pickStory(index, name) {
  const title = `Native/${name}`;
  const mine = Object.values(index?.entries ?? {}).filter((e) => e?.type === 'story' && e.title === title);
  return (mine.find((e) => e.id.endsWith('--light')) ?? mine[0])?.id ?? null;
}

/**
 * KB-4: findings for one story's Tab walk. Each stop: { key, inRoot, role, label, visible, width, height }.
 * Only stops inside the story root count. Ids are stable: KB-<Name>-<kind>[-<stop number>].
 */
export function analyzeWalk(name, stops) {
  const mine = stops.filter((s) => s.inRoot);
  if (mine.length === 0) return [{ id: `KB-${name}-unreachable`, kind: 'unreachable', detail: `Tab never reached anything inside the ${name} story` }];
  const out = [];
  for (let i = 2; i < mine.length; i++) {
    if (mine[i].key === mine[i - 1].key && mine[i].key === mine[i - 2].key) {
      out.push({ id: `KB-${name}-trap`, kind: 'trap', detail: `Tab stayed on ${describe(mine[i])} three times in a row` });
      break;
    }
  }
  const seen = new Set();
  mine.forEach((s, i) => {
    if (seen.has(s.key)) return;
    seen.add(s.key);
    const n = i + 1;
    if (!s.visible || !(s.width > 0) || !(s.height > 0)) out.push({ id: `KB-${name}-invisible-focus-${n}`, kind: 'invisible-focus', detail: `stop ${n} (${describe(s)}) shows no visible change when focused` });
    if (!String(s.label ?? '').trim()) out.push({ id: `KB-${name}-unnamed-${n}`, kind: 'unnamed', detail: `stop ${n} (${s.role || 'no role'}) has no accessible name` });
  });
  return out;
}

const describe = (s) => `${s.role || 'no role'} "${String(s.label ?? '').slice(0, 60)}"`;

/** KB-5: the keys a focused element of this role must answer (APG). An empty list means typing is the operation. */
export function keysFor(role) {
  switch (role) {
    case 'button': case 'tab': return ['Enter', ' '];
    case 'checkbox': case 'switch': case 'radio': return [' '];
    case 'link': case 'menuitem': case 'option': return ['Enter'];
    case 'slider': case 'adjustable': return ['ArrowRight'];
    default: return [];
  }
}

const NATIVE_TAGS = new Set(['a', 'button', 'input', 'select', 'textarea']);
const TYPING_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton']);

/**
 * KB-5: did pressing the key do something? { role, tag, key, keyCaptured, keyBubbled, defaultPrevented, stateChanged,
 * domChanged, domNoisy, focusMoved }. react-native-web's Pressable stops the key it handles, so a key that never bubbles
 * back to the window was handled. domNoisy means the page changed in the quiet moment before the key (a spinner, a
 * timer), so a page change after it proves nothing (BUG-1).
 */
export function judgeActivation(o) {
  if (TYPING_ROLES.has(o.role) || (o.tag === 'input' && !['checkbox', 'radio', 'button', 'submit', 'range'].includes(o.role))) return { ok: true, how: 'typing field' };
  if (NATIVE_TAGS.has(o.tag)) return { ok: true, how: `native <${o.tag}>` };
  const key = o.key === ' ' ? 'Space' : o.key;
  if (o.stateChanged) return { ok: true, how: `${key} changed its state` };
  if (o.focusMoved) return { ok: true, how: `${key} moved focus` };
  if (o.defaultPrevented) return { ok: true, how: `${key} was handled (default prevented)` };
  if (o.keyCaptured && !o.keyBubbled) return { ok: true, how: `${key} was handled (stopped)` };
  if (o.domChanged && !o.domNoisy) return { ok: true, how: `${key} changed the page` };
  return { ok: false, how: `nothing handled ${key}${o.domChanged && o.domNoisy ? ' (the page changes on its own, so its changes were not counted)' : ''}` };
}

/** KB-6: why the browser sweep can't run here, or null when it can. Checks Playwright, then Chromium, then the build. */
export function skipReason({ loadPlaywright, storybookDir, exists }) {
  let pw;
  try { pw = loadPlaywright(); } catch (e) { return `Playwright is not installed (${String(e?.message ?? e).split('\n')[0]})`; }
  let exe = '';
  try { exe = pw.chromium.executablePath(); } catch (e) { return `Chromium is not installed for Playwright (${String(e?.message ?? e).split('\n')[0]})`; }
  if (!exe || !exists(exe)) return `Chromium is not installed for Playwright (no ${exe || 'executable'}; run npx playwright install chromium)`;
  if (!exists(path.join(storybookDir, 'index.json'))) return `no Storybook build at ${storybookDir} (run npm run build-storybook)`;
  return null;
}

/** The run's report as Markdown: one line per component, then every finding, known ones marked. */
export function formatReport(results, known = {}) {
  const lines = ['# Keyboard reachability sweep (web)', ''];
  const open = results.flatMap((r) => r.findings.filter((f) => !known[f.id]));
  const filed = results.flatMap((r) => r.findings.filter((f) => known[f.id]));
  lines.push(`${results.length} components, ${results.reduce((n, r) => n + r.stops, 0)} focus stops, ${open.length} open findings, ${filed.length} known.`, '');
  lines.push('| Component | Story | Stops | Activation checks | Findings |', '|---|---|---|---|---|');
  for (const r of results) lines.push(`| ${r.name} | ${r.storyId ?? 'none'} | ${r.stops} | ${r.checks} | ${r.findings.length === 0 ? 'none' : r.findings.map((f) => f.id + (known[f.id] ? ' (known)' : '')).join(', ')} |`);
  if (open.length || filed.length) {
    lines.push('', '## Findings', '');
    for (const f of [...open, ...filed]) lines.push(`- ${f.id}${known[f.id] ? ` (known: ${known[f.id]})` : ''}: ${f.detail}`);
  }
  return lines.join('\n') + '\n';
}
