// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-1, SITE-3 (docs/product/SPEC-SITE-REUSABLES.md, PR 1 Track A): the Storybook toolbar keeps only the light/dark
// switch, and the library keeps its defaults and exports (SITE-3 rule widened for PR 5, see below). The built-index check (SITE-2) lives in
// scripts/tests/site-reusables-index.test.mjs. Written first (red) by qa-tdd, 2026-12-04. Never edited to get green.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import preview from '../.storybook/preview';
import { THEME_NAMES } from '../src/native';
import { buildTheme } from '../src/native/theme';

const ROOT = join(__dirname, '..');

type Item = { value: string; title: string };
type GlobalType = { toolbar?: { items?: Item[] } };
const globalTypes = (preview as unknown as { globalTypes?: Record<string, GlobalType> }).globalTypes ?? {};

describe('SITE-1 Storybook toolbar: one light/dark switch', () => {
  it('SITE-1 globalTypes has exactly one key, "mode"', () => {
    const keys = Object.keys(globalTypes);
    const extra = keys.filter((k) => k !== 'mode');
    expect({ keys, extraCount: extra.length }).toEqual({ keys: ['mode'], extraCount: 0 });
  });

  it('SITE-1 the mode switch items are titled "Light" and "Dark", in that order', () => {
    const items = globalTypes.mode?.toolbar?.items ?? [];
    expect(items.map((i) => i.title)).toEqual(['Light', 'Dark']);
    expect(items.map((i) => i.value)).toEqual(['light', 'dark']);
  });
});

describe('SITE-3 library defaults and exports kept (PR 1 rule, widened for PR 5)', () => {
  it('SITE-3 THEME_NAMES.length is 10', () => {
    expect(THEME_NAMES.length).toBe(10);
  });

  it('SITE-3 @holroyd/building-blocks/easy-view still resolves to a file that exists', () => {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', "process.stdout.write(import.meta.resolve('@holroyd/building-blocks/easy-view'))"], { cwd: ROOT, encoding: 'utf8' });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    const file = fileURLToPath(r.stdout.trim());
    expect(file).toBe(join(ROOT, 'src', 'easy-view', 'index.ts'));
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toMatch(/export const EASY_VIEW_PRESET\b/);
  });

  // Updated by qa-tdd in PR 5's red commit (Dec 4): SITE-16 and SITE-18 change tokens.ts, theme.ts and ThemeProvider.tsx on
  // purpose, so the old blob-id pins and the `git diff main` check are replaced by the rule that outlives PR 1: defaults
  // unchanged and exports additions only. The full checks are in tests/site-slots.test.tsx (SITE-16, SITE-18).
  it('SITE-3 (SITE-16 rule) defaults unchanged: the bare default theme equals the seed golden Paper light colours', () => {
    const gold = (JSON.parse(readFileSync(join(ROOT, 'tests', 'fixtures', 'seed-tokens.json'), 'utf8')) as { themes: { paper: { light: Record<string, string> } } }).themes.paper.light;
    const c = buildTheme({ os: 'ios' }).c as unknown as Record<string, string>;
    expect(Object.keys(gold).filter((k) => c[k] !== gold[k])).toEqual([]);
    expect(buildTheme({ os: 'ios' }).minTarget).toBe(44);
  });

  it('SITE-3 (SITE-18 rule) tokens.ts, theme.ts and ThemeProvider.tsx export every name they exported at main (additions only)', () => {
    const before = JSON.parse(readFileSync(join(ROOT, 'tests', 'fixtures', 'site18-exports-main.json'), 'utf8')) as Record<string, string[]>;
    const removed = ['tokens.ts', 'theme.ts', 'ThemeProvider.tsx'].flatMap((f) => {
      const now = Object.keys(require(join(ROOT, 'src', 'native', f)) as object);
      return (before[`file:src/native/${f}`] ?? ['<missing from fixture>']).filter((n) => !now.includes(n)).map((n) => `${f} ${n}`);
    });
    expect(removed).toEqual([]);
  });
});
