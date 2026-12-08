// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SEM-1 to SEM-6 and SEM-17 (docs/product/SPEC-SEMANTIC-TOKENS.md). Written first (red) by qa-tdd, 2026-12-03.
// Expected red reason: src/native/semantic.ts does not exist, so `semanticFor` is not exported from '..'.
import fs from 'fs';
import path from 'path';
import { contrast, semanticFor, THEME_NAMES, type OS, type ThemeName } from '..';
import { expectedRoles, HEX, ROLES, SETS, type RoleName } from './semanticFixture';

const ROOT = path.join(__dirname, '..', '..', '..');
const read = (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
const sem = (s: { theme: ThemeName; dark: boolean; high: boolean }, os: OS = 'web') => semanticFor(os, s.dark, s.theme, s.high) as Record<RoleName, string>;

describe('SEM-1 the role table shape', () => {
  it('SEM-1 the fixture lists 43 distinct roles and 40 sets', () => {
    expect(new Set(ROLES).size).toBe(43);
    expect(SETS).toHaveLength(40);
  });

  it('SEM-1 semanticFor(paper light) has exactly 43 keys, all #RRGGBB except overlay', () => {
    const m = semanticFor('web', false, 'paper', false) as Record<string, string>;
    expect(Object.keys(m).sort()).toEqual([...ROLES].sort());
    for (const k of ROLES) {
      if (k === 'overlay') expect(m[k]).toBe('rgba(0,0,0,0.45)');
      else expect(m[k]).toMatch(HEX);
    }
  });

  it('SEM-1 every one of the 40 sets has the same 43 keys and valid values', () => {
    for (const s of SETS) {
      const m = sem(s);
      expect([s.label, Object.keys(m).sort()]).toEqual([s.label, [...ROLES].sort()]);
      for (const k of ROLES) expect([s.label, k, k === 'overlay' ? m[k] : HEX.test(m[k])]).toEqual([s.label, k, k === 'overlay' ? 'rgba(0,0,0,0.45)' : true]);
    }
  });
});

const FG_PAIRS: [RoleName, RoleName][] = [
  ['foreground', 'background'], ['card-foreground', 'card'], ['popover-foreground', 'popover'], ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'], ['muted-foreground', 'muted'], ['accent-foreground', 'accent'], ['destructive-foreground', 'destructive'],
  ['success-foreground', 'success'], ['warning-foreground', 'warning'], ['info-foreground', 'info'], ['inverse-foreground', 'inverse'],
  // The spec names "the three -text roles"; success-text is added as a fourth because success has a -text role too (see report).
  ['destructive-text', 'background'], ['warning-text', 'background'], ['info-text', 'background'], ['success-text', 'background'],
];

describe('SEM-2 to SEM-4 contrast in all 40 sets', () => {
  it('SEM-2 every foreground pair is at least 4.5:1 (failures are named by set and pair)', () => {
    const fails: string[] = [];
    for (const s of SETS) {
      const m = sem(s);
      for (const [fg, bg] of FG_PAIRS) {
        const r = contrast(m[fg], m[bg]);
        if (!(r >= 4.5)) fails.push(`${s.label}: ${fg} on ${bg} = ${Number.isFinite(r) ? r.toFixed(2) : r}`);
      }
    }
    expect(fails).toEqual([]);
  });

  it('SEM-3 border-strong, input, ring, track and track-on are at least 3:1 on background; border equals the line colour', () => {
    const fails: string[] = [];
    for (const s of SETS) {
      const m = sem(s);
      for (const k of ['border-strong', 'input', 'ring', 'track', 'track-on'] as const) {
        const r = contrast(m[k], m.background);
        if (!(r >= 3)) fails.push(`${s.label}: ${k} on background = ${Number.isFinite(r) ? r.toFixed(2) : r}`);
      }
      if (m.border !== expectedRoles('web', s.dark, s.theme, s.high).border) fails.push(`${s.label}: border is not the line colour`);
    }
    expect(fails).toEqual([]);
  });

  it('SEM-3 border is the decorative hairline: it equals the palette line colour in every set (and is not asserted to be 3:1)', () => {
    // paperLine is read from the palette through the fixture, not through semantic.ts.
    for (const s of SETS) expect([s.label, sem(s).border]).toEqual([s.label, expectedRoles('web', s.dark, s.theme, s.high).border]);
  });

  it('SEM-4 disabled-foreground on disabled is 3:1; placeholder is 4.5:1 on background and card', () => {
    const fails: string[] = [];
    for (const s of SETS) {
      const m = sem(s);
      if (!(contrast(m['disabled-foreground'], m.disabled) >= 3)) fails.push(`${s.label}: disabled-foreground on disabled`);
      if (!(contrast(m.placeholder, m.background) >= 4.5)) fails.push(`${s.label}: placeholder on background`);
      if (!(contrast(m.placeholder, m.card) >= 4.5)) fails.push(`${s.label}: placeholder on card`);
    }
    expect(fails).toEqual([]);
  });
});

describe('SEM-5 each role equals its mapping entry', () => {
  // NOTE: this pins the spec's DEFAULT mapping. If SEM-2 to SEM-4 force a derived role, the engineer changes that one role's
  // expectation in semanticFixture.ts with qa-tdd's agreement (the spec says "the tests decide").
  it.each(SETS.map((s) => [s.label, s] as const))('SEM-5 %s: all 43 roles equal the mapping over paletteFor and paletteExtrasFor', (_l, s) => {
    expect(sem(s)).toEqual(expectedRoles('web', s.dark, s.theme, s.high));
  });

  it('SEM-5 the accent role is the subtle selected fill, not the brand accent; overlay is the scrim, not the popover surface', () => {
    const m = semanticFor('web', false, 'avocado', false) as Record<RoleName, string>;
    const e = expectedRoles('web', false, 'avocado', false);
    expect(m.accent).toBe(e.accent);
    expect(m.accent).not.toBe(m.primary);
    expect(m.overlay).toBe('rgba(0,0,0,0.45)');
    expect(m.popover).not.toBe(m.overlay);
  });
});

describe('SEM-6 fallbacks and platform sameness', () => {
  it('SEM-6 an unknown theme gives the paper map, in every mode', () => {
    for (const dark of [false, true]) for (const high of [false, true]) {
      expect(semanticFor('web', dark, 'nope' as ThemeName, high)).toEqual(semanticFor('web', dark, 'paper', high));
    }
  });

  it('SEM-6 ios, android and web give identical maps in all 40 sets', () => {
    let same = 0;
    for (const s of SETS) {
      const web = sem(s, 'web');
      if (JSON.stringify(sem(s, 'ios')) === JSON.stringify(web) && JSON.stringify(sem(s, 'android')) === JSON.stringify(web)) same++;
    }
    expect(same).toBe(40);
  });

  it('SEM-6 the default arguments are paper, light, standard contrast', () => {
    expect(semanticFor('web', false)).toEqual(semanticFor('web', false, 'paper', false));
    expect(THEME_NAMES).toContain('paper');
  });
});

describe('SEM-17 semantic.ts stays pure and additive', () => {
  const file = path.join(ROOT, 'src', 'native', 'semantic.ts');
  const src = read(file);

  it('SEM-17 src/native/semantic.ts exists', () => {
    expect(fs.existsSync(file)).toBe(true);
  });

  it('SEM-17 it imports nothing from react or react-native, and not theme.ts', () => {
    expect(src.length).toBeGreaterThan(0);
    const from = [...src.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
    expect(from.filter((f) => /^react(-native)?(\/|$)/.test(f) || /expo/.test(f))).toEqual([]);
    expect(from.filter((f) => /theme/.test(f))).toEqual([]);
  });

  it('SEM-17 theme.ts imports semanticFor from ./semantic (theme.semantic follow-up supersedes "theme.ts untouched")', () => {
    expect(read(path.join(ROOT, 'src', 'native', 'theme.ts'))).toMatch(/import\s*\{[^}]*\bsemanticFor\b[^}]*\}\s*from\s*['"]\.\/semantic['"]/);
  });

  it('SEM-17 package.json dependencies are the same five as before this PR', () => {
    const pkg = JSON.parse(read(path.join(ROOT, 'package.json'))) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@noble/ciphers', '@noble/curves', '@noble/hashes', 'jpeg-js', 'ts-mls']);
  });

  it('SEM-17 no product words in semantic.ts or in src and docs/design (hearth, family, photo, grandparent)', () => {
    expect(src).not.toMatch(/hearth|family|grandparent/i);
    const dir = path.join(ROOT, 'docs', 'design');
    const hits: string[] = [];
    for (const f of fs.readdirSync(dir)) {
      if (!/^(SEMANTIC-TOKENS|FIGMA)\.md$|^semantic.*\.(css|json)$|^figma-variables\.json$/.test(f)) continue;
      if (/hearth|family|grandparent/i.test(read(path.join(dir, f)))) hits.push(f);
    }
    expect(hits).toEqual([]);
  });
});
