// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-1, BLK-2, BLK-3, BLK-51, BLK-52, BLK-53, BLK-54 (SPEC-BLOCKS). Written first (red) by qa-tdd, 2026-12-04.
// Source scans of src/blocks/<Name>.tsx; stories are expected at src/blocks/stories/<Name>.stories.tsx (spec leaves the folder open).
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..', '..');
const NAMES = ['SignInForm', 'VerifyCode', 'UserMenu', 'SettingsList'];
const rd = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const has = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));
const src = (n: string) => (has('src', 'blocks', `${n}.tsx`) ? rd('src', 'blocks', `${n}.tsx`) : null);
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('BLK-1 the layer resolves and exports 4 names', () => {
  it('BLK-1 package.json exports ./blocks to src/blocks/index.ts', () => {
    const e = (JSON.parse(rd('package.json')) as { exports: Record<string, { default?: string } | string> }).exports['./blocks'];
    expect(typeof e === 'string' ? e : e?.default).toBe('./src/blocks/index.ts');
  });
  it('BLK-1 src/blocks/index.ts exports exactly SignInForm, VerifyCode, UserMenu, SettingsList', () => {
    expect(has('src', 'blocks', 'index.ts')).toBe(true);
    const names = [...rd('src', 'blocks', 'index.ts').matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1]!.split(',').map((x) => x.trim().split(/\s+as\s+/).pop()!).filter((x) => x && !x.startsWith('type ')));
    expect(names.sort()).toEqual([...NAMES].sort());
  });
});

describe.each(NAMES)('BLK-2 / BLK-3 source scan of %s', (n) => {
  it('BLK-2 the block file exists', () => { expect(src(n)).not.toBeNull(); });
  it('BLK-2 exactly one import from "../native", no other relative or package import except react and react-native', () => {
    const s = src(n) ?? '';
    const from = [...code(s).matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
    expect({ file: src(n) !== null, native: from.filter((f) => f === '../native').length, others: from.filter((f) => f !== '../native' && f !== 'react' && f !== 'react-native') }).toEqual({ file: true, native: 1, others: [] });
  });
  it('BLK-3 no color literal, numeric size literal (other than 0 and 1), allowFontScaling false, fetch or product word', () => {
    const s = src(n);
    expect(s).not.toBeNull();
    const c = code(s ?? '');
    expect({
      colors: c.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? [],
      sizes: c.match(/\b(fontSize|width|height|minWidth|minHeight|padding\w*|margin\w*|borderRadius|gap)\s*:\s*(?!0\b|1\b)\d+(\.\d+)?/g) ?? [],
      scale: c.match(/allowFontScaling=\{false\}/g) ?? [],
      net: c.match(/\b(fetch|XMLHttpRequest)\b/g) ?? [],
      words: c.match(/hearth|family|photo|grandparent/gi) ?? [],
    }).toEqual({ colors: [], sizes: [], scale: [], net: [], words: [] });
  });
});

describe('BLK-51 each block has a story file with Light and Dark and an error or busy story', () => {
  it.each(NAMES)('BLK-51 %s', (n) => {
    const f = ['src', 'blocks', 'stories', `${n}.stories.tsx`];
    expect(has(...f)).toBe(true);
    const s = has(...f) ? rd(...f) : '';
    expect({ light: /export const Light\b/.test(s), dark: /export const Dark\b/.test(s), errOrBusy: /export const (Error|Busy|Errors)\w*\b/.test(s) }).toEqual({ light: true, dark: true, errOrBusy: true });
  });
});

describe('BLK-52 docs, llms.txt and AGENT.md', () => {
  it.each(NAMES)('BLK-52 docs/blocks/%s.md has the component-page headings', (n) => {
    expect(has('docs', 'blocks', `${n}.md`)).toBe(true);
    const s = has('docs', 'blocks', `${n}.md`) ? rd('docs', 'blocks', `${n}.md`) : '';
    expect({ use: /^## What it is for$/m.test(s), props: /^## Props$/m.test(s), a11y: /^## Accessibility$/m.test(s), ex: /^## Example$/m.test(s) || /```tsx/.test(s) }).toEqual({ use: true, props: true, a11y: true, ex: true });
  });
  it('BLK-52 llms.txt has a "## Blocks" section with 4 lines and lists ./blocks in the layers', () => {
    const t = rd('llms.txt');
    const sec = /^## Blocks\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(t)?.[1] ?? '';
    expect({ lines: sec.split('\n').filter((l) => l.startsWith('- ')).length, layer: t.includes('@holroyd/building-blocks/blocks') }).toEqual({ lines: 4, layer: true });
  });
  it('BLK-52 gen-llms --check exits 0', () => {
    expect(spawnSync('node', ['scripts/gen-llms.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' }).status).toBe(0);
  });
  it('BLK-52 AGENT.md layers table has one row for ./blocks', () => {
    expect(rd('AGENT.md').split('\n').filter((l) => l.startsWith('|') && l.includes('./blocks')).length).toBe(1);
  });
});

describe('BLK-53 packaging and handoff', () => {
  it('BLK-53 src/blocks ships; its stories and tests do not', () => {
    const r = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const files = (JSON.parse(r.stdout) as { files: { path: string }[] }[])[0]!.files.map((f) => f.path);
    const blocks = files.filter((f) => f.startsWith('src/blocks/'));
    expect({ index: blocks.includes('src/blocks/index.ts'), shipped: NAMES.every((n) => blocks.includes(`src/blocks/${n}.tsx`)), junk: blocks.filter((f) => /__tests__|\.stories\.|\.test\./.test(f)) }).toEqual({ index: true, shipped: true, junk: [] });
  });
  it('BLK-53 HANDOFF.md has a dated Blocks entry and no "No blocks layer" line', () => {
    const h = rd('HANDOFF.md');
    expect({ stale: /No blocks layer/i.test(h), entry: /^- Blocks \(Dec \d+/m.test(h) }).toEqual({ stale: false, entry: true });
  });
});

describe('BLK-54 the bet: a sample SignInScreen adds nothing', () => {
  const f = ['src', 'blocks', 'stories', 'SignInScreen.stories.tsx'];
  it('BLK-54 the story exists and imports only Screen, Txt (from native) and SignInForm (from blocks), plus react', () => {
    expect(has(...f)).toBe(true);
    const s = has(...f) ? code(rd(...f)) : '';
    const imports = [...s.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g)].map((m) => `${m[2] === '..' || m[2] === '../index' ? '../SignInForm' : m[2]}:${m[1]!.split(',').map((x) => x.trim()).filter(Boolean).sort().join('+')}`);
    expect(imports.filter((i) => !i.startsWith('react:') && !i.startsWith('react-native:') && !i.startsWith('@storybook')).sort()).toEqual(['../../native:Screen+Txt', '../SignInForm:SignInForm'].sort());
  });
  it('BLK-54 SignInForm.tsx is unchanged by the story (no story-only branch: 0 mentions of SignInScreen in the block)', () => {
    expect(src('SignInForm')).not.toBeNull();
    expect(src('SignInForm') ?? '').not.toMatch(/SignInScreen/);
  });
});
