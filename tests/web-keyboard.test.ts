// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// KB-1..KB-7 (keyboard reachability sweep for the web): the parts that run without a browser.
// The browser sweep itself is tests/web-keyboard.browser.test.mjs: it tabs through every interactive Native story in a
// built Storybook in real Chromium and skips, printing why, when there is no Chromium or no build (this sandbox, `npm test`).
// The pure helpers live in tests/web-keyboard-lib.mjs (ES module), so they are driven through `node` here.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const ROOT = path.join(__dirname, '..');
const LIB = path.join(ROOT, 'tests', 'web-keyboard-lib.mjs');
const DATA = path.join(ROOT, 'tests', 'web-keyboard-components.mjs');
const BROWSER = path.join(ROOT, 'tests', 'web-keyboard.browser.test.mjs');

/** Runs an ES module snippet with `L` (the lib) and `D` (the component lists) in scope; returns what it prints as JSON. */
function run<T>(body: string): T {
  const code = `import * as L from ${JSON.stringify(LIB)}; import * as D from ${JSON.stringify(DATA)};\nconst out = await (async () => { ${body} })();\nprocess.stdout.write(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`node exited ${r.status}: ${r.stderr}`);
  return JSON.parse(r.stdout) as T;
}

type Finding = { id: string; kind: string; detail: string };

describe('KB-1/KB-2 every Native story is classified, and anything with a handler or a pressable is interactive', () => {
  it('KB-0 the lib, the component lists and the browser test exist', () => {
    expect({ lib: fs.existsSync(LIB), data: fs.existsSync(DATA), browser: fs.existsSync(BROWSER) }).toEqual({ lib: true, data: true, browser: true });
  });

  it('KB-1 each Native story title is in exactly one list (INTERACTIVE or STATIC) and every listed name has a story', () => {
    const { missing, both, unknown, staticWithoutReason } = run<Record<string, string[]>>('return L.classify(process.cwd(), D);');
    expect({ missing, both, unknown, staticWithoutReason }).toEqual({ missing: [], both: [], unknown: [], staticWithoutReason: [] });
  });

  it('KB-2 a story that passes a handler, or a component file with Pressable, TextInput or a key handler, is INTERACTIVE', () => {
    const c = run<{ mustBeInteractive: string[] }>('return L.classify(process.cwd(), D);');
    expect(c.mustBeInteractive).toEqual([]);
  });

  it('KB-2 the lists are not trivially empty: at least 50 interactive Native components today', () => {
    const n = run<number>('return D.INTERACTIVE.length;');
    expect(n).toBeGreaterThanOrEqual(50);
  });

  it('KB-3 every INTERACTIVE name gets a story to open (its Light story when there is one)', () => {
    const r = run<{ name: string; id: string | null }[]>(
      'const idx = L.indexFromSources(process.cwd()); return D.INTERACTIVE.map((name) => ({ name, id: L.pickStory(idx, name) }));',
    );
    expect(r.filter((x) => x.id === null)).toEqual([]);
    const button = r.find((x) => x.name === 'Button');
    expect(button?.id).toBe('native-button--light');
  });
});

describe('KB-3 story ids built from the files match Storybook\'s (checked against a real build, Dec 20)', () => {
  it('KB-3 exports become id parts the way Storybook names them, digits split off', () => {
    const r = run<string[]>("return ['Light', 'SeveralOpenLight', 'LongWrapped320', 'IconOnlyLight', 'HighContrastDark'].map(L.exportToId);");
    expect(r).toEqual(['light', 'several-open-light', 'long-wrapped-320', 'icon-only-light', 'high-contrast-dark']);
  });
});

describe('KB-4 analyzeWalk turns a Tab walk into findings', () => {
  const stop = (key: string, extra: Record<string, unknown> = {}) => ({ key, inRoot: true, role: 'button', label: key, visible: true, width: 44, height: 44, ...extra });

  it('KB-4 a clean walk gives no findings', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Button', ${JSON.stringify([stop('a'), stop('b')])});`);
    expect(f).toEqual([]);
  });

  it('KB-4 no stop inside the story root is "unreachable"', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Slider', ${JSON.stringify([stop('x', { inRoot: false })])});`);
    expect(f.map((x) => [x.id, x.kind])).toEqual([['KB-Slider-unreachable', 'unreachable']]);
  });

  it('KB-4 a stop whose pixels do not change on focus is "invisible-focus", numbered by stop', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Chip', ${JSON.stringify([stop('a'), stop('b', { visible: false, label: 'Remove tag' })])});`);
    expect(f.map((x) => x.id)).toEqual(['KB-Chip-invisible-focus-2']);
    expect(f[0]?.detail).toContain('Remove tag');
  });

  it('KB-4 a zero-size focused element is "invisible-focus" even when pixels changed', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Tabs', ${JSON.stringify([stop('a', { width: 0, height: 0 })])});`);
    expect(f.map((x) => x.kind)).toEqual(['invisible-focus']);
  });

  it('KB-4 Tab that leaves focus on the same element three times in a row is a "trap"', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Modal', ${JSON.stringify([stop('a'), stop('a'), stop('a')])});`);
    expect(f.map((x) => x.kind)).toEqual(['trap']);
  });

  it('KB-4 a stop with no accessible name is "unnamed"', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Rating', ${JSON.stringify([stop('a', { label: '' })])});`);
    expect(f.map((x) => x.id)).toEqual(['KB-Rating-unnamed-1']);
  });

  it('KB-4 stops outside the story root are ignored (the Storybook page around it)', () => {
    const f = run<Finding[]>(`return L.analyzeWalk('Link', ${JSON.stringify([stop('page', { inRoot: false, visible: false, label: '' }), stop('a')])});`);
    expect(f).toEqual([]);
  });
});

describe('KB-5 judgeActivation decides whether Enter or Space did something', () => {
  const base = { role: 'button', tag: 'div', key: 'Enter', keyCaptured: true, keyBubbled: true, defaultPrevented: false, stateChanged: false, domChanged: false, focusMoved: false };
  const judge = (o: Record<string, unknown>) => run<{ ok: boolean; how: string }>(`return L.judgeActivation(${JSON.stringify({ ...base, ...o })});`);

  it('KB-5 a key press nobody handled is not activation', () => {
    expect(judge({})).toEqual({ ok: false, how: 'nothing handled Enter' });
  });
  it('KB-5 a handler that stopped the key (react-native-web Pressable does) counts', () => {
    expect(judge({ keyBubbled: false }).ok).toBe(true);
  });
  it('KB-5 preventDefault, a state change, a DOM change or moved focus each count', () => {
    for (const k of ['defaultPrevented', 'stateChanged', 'domChanged', 'focusMoved']) expect({ k, ok: judge({ [k]: true }).ok }).toEqual({ k, ok: true });
  });
  it('KB-5 BUG-1 a page that was already changing before the key (a spinner, a timer) does not count as the key\'s effect', () => {
    expect(judge({ domChanged: true, domNoisy: true })).toEqual({ ok: false, how: 'nothing handled Enter (the page changes on its own, so its changes were not counted)' });
    expect(judge({ domChanged: true, domNoisy: true, keyBubbled: false }).ok).toBe(true);
  });
  it('KB-5 typing fields are operable by definition (keys type), links and native buttons are activated by the browser', () => {
    expect(judge({ role: 'textbox', tag: 'input' }).ok).toBe(true);
    expect(judge({ role: 'link', tag: 'a' }).ok).toBe(true);
    expect(judge({ role: 'button', tag: 'button' }).ok).toBe(true);
  });
  it('KB-5 which keys each role must answer: Enter for all, Space too for buttons, checkboxes, switches, radios and tabs', () => {
    const k = run<Record<string, string[]>>("return Object.fromEntries(['button', 'checkbox', 'switch', 'radio', 'tab', 'link', 'menuitem', 'slider', 'textbox'].map((r) => [r, L.keysFor(r)]));");
    expect(k).toEqual({
      button: ['Enter', ' '], checkbox: [' '], switch: [' '], radio: [' '], tab: ['Enter', ' '],
      link: ['Enter'], menuitem: ['Enter'], slider: ['ArrowRight'], textbox: [],
    });
  });
});

describe('KB-6/KB-7 skipping without a browser, and saying why', () => {
  it('KB-6 skipReason names what is missing, in order: Playwright, Chromium, the Storybook build', () => {
    const r = run<(string | null)[]>(`
      const noPw = () => { throw new Error('Cannot find module playwright'); };
      const pw = (exe) => () => ({ chromium: { executablePath: () => exe } });
      return [
        L.skipReason({ loadPlaywright: noPw, storybookDir: '/sb', exists: () => true }),
        L.skipReason({ loadPlaywright: pw('/chrome'), storybookDir: '/sb', exists: (p) => p !== '/chrome' }),
        L.skipReason({ loadPlaywright: pw('/chrome'), storybookDir: '/sb', exists: (p) => p === '/chrome' }),
        L.skipReason({ loadPlaywright: pw('/chrome'), storybookDir: '/sb', exists: () => true }),
      ];`);
    expect(r[0]).toMatch(/Playwright/);
    expect(r[1]).toMatch(/Chromium/);
    expect(r[2]).toMatch(/Storybook build/);
    expect(r[3]).toBeNull();
  });

  it('KB-7 the browser test, with no build to open, exits 0 and prints "web-keyboard: SKIP <reason>"', () => {
    const r = spawnSync(process.execPath, ['--test', BROWSER], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WEB_KEYBOARD_STORYBOOK: path.join(ROOT, 'no-such-storybook-build'), WEB_KEYBOARD_REQUIRE_BROWSER: '' } });
    expect({ status: r.status, said: /web-keyboard: SKIP \S/.test(r.stdout + r.stderr) }).toEqual({ status: 0, said: true });
  });

  it('KB-7 with WEB_KEYBOARD_REQUIRE_BROWSER=1 (the Mac dispatch job) the same skip is a failure', () => {
    const r = spawnSync(process.execPath, ['--test', BROWSER], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WEB_KEYBOARD_STORYBOOK: path.join(ROOT, 'no-such-storybook-build'), WEB_KEYBOARD_REQUIRE_BROWSER: '1' } });
    expect(r.status).not.toBe(0);
  });
});
