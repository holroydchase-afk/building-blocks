// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-1, SITE-3 (docs/product/SPEC-SITE-REUSABLES.md, PR 1 Track A): the Storybook toolbar keeps only the light/dark
// switch, and the library itself is untouched. The built-index check (SITE-2) lives in
// scripts/tests/site-reusables-index.test.mjs. Written first (red) by qa-tdd, 2026-12-04. Never edited to get green.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import preview from '../.storybook/preview';
import { THEME_NAMES } from '../src/native';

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

// Git blob ids of the three core theme files on main when PR 1 started (origin/main 37e8a11, Dec 4). Computed in Node
// (sha1 of "blob <len>\0<bytes>"), so this runs on CI's shallow checkout with no main ref. PR 5 (SITE-16..18) changes
// these files on purpose and must update this pin in its own red-first commit.
const PINNED_AT_MAIN: Record<string, string> = {
  'src/native/tokens.ts': 'd3a0b27b6576ff170135aa54085574df012514cd',
  'src/native/theme.ts': '84f5d7bf9ad7e84a22b9b7802b38a5d128faa949',
  'src/native/ThemeProvider.tsx': 'ef037768d0f39c93a970817083c23a8657719735',
};
const blobId = (bytes: Buffer): string => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');

/** The first base ref git knows (SITE3_BASE, main, origin/main), or null on a shallow checkout. */
const baseRef = (): string | null => {
  for (const ref of [process.env.SITE3_BASE, 'main', 'origin/main'].filter(Boolean) as string[]) {
    if (spawnSync('git', ['rev-parse', '--verify', '-q', ref], { cwd: ROOT }).status === 0) return ref;
  }
  return null;
};

describe('SITE-3 library untouched in PR 1', () => {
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

  it('SITE-3 tokens.ts, theme.ts and ThemeProvider.tsx are byte-equal to main (pinned blob ids)', () => {
    const changed = Object.entries(PINNED_AT_MAIN)
      .filter(([rel, id]) => blobId(readFileSync(join(ROOT, rel))) !== id)
      .map(([rel]) => rel);
    expect(changed).toEqual([]);
  });

  it('SITE-3 `git diff <main> -- the three files` is empty (when a main ref is present)', () => {
    const ref = baseRef();
    if (!ref) {
      // CI's shallow PR checkout has no main ref; the pinned-blob test above still guards the bytes there.
      console.log('SITE-3 git diff: no main ref (shallow checkout); covered by the pinned blob ids');
      return;
    }
    const r = spawnSync('git', ['diff', ref, '--', ...Object.keys(PINNED_AT_MAIN)], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toBe('');
  });
});
