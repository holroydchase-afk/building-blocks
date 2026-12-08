// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-16, SITE-17, SITE-18 (docs/product/SPEC-SITE-REUSABLES.md, PR 5 Track B): additive `palette` and `preset` slots on
// ThemeProvider. Written first (red) by qa-tdd, 2026-12-04. Never edited to get green.
//
// ===== CONTRACT for the engineer (the spec leaves the palette shape open; qa-tdd picked the smallest one) =====
// ThemeProviderProps (and ThemeOptions) gain `palette?: { light: Colors; dark: Colors }`: two COMPLETE Colors records.
// With a valid palette, useTheme().c is palette.light or palette.dark (the phone's high contrast applied on top, like the
// built-in themes). Anything partial or malformed (a missing mode, a missing role, a non-string value, null, an array)
// falls back to what the provider would give with no palette, the same way an invalid preset falls back to standard.
// No palette and no preset: every value is exactly today's (seed goldens, semantic goldens, 40 sets, minTarget 44).
// Exports: additions only, against tests/fixtures/site18-exports-main.json (export names of every package entry at main,
// generated once at the start of PR 5 with UPDATE_SITE18=1; never regenerate it to get green).
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderHook } from '@testing-library/react-native';
import { contrast, paletteFor, semanticFor, THEME_NAMES, ThemeProvider, useTheme, type Colors, type ThemeName } from '../src/native';
import { EASY_VIEW_PRESET } from '../src/easy-view';

const ROOT = path.join(__dirname, '..');
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type T = ReturnType<typeof useTheme>;
/** The theme a ThemeProvider with these props gives. followSystem off, so the test machine's settings never leak in. */
const themeWith = (props: Record<string, unknown>): T => {
  const wrapper = ({ children }: { children?: React.ReactNode }) => <P followSystem={false} os="ios" {...props}>{children}</P>;
  return renderHook(() => useTheme(), { wrapper }).result.current;
};

const SEED = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'seed-tokens.json'), 'utf8')) as { themes: Record<string, { light: Colors; dark: Colors }> };
const SEMANTIC = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'design', 'semantic-tokens.json'), 'utf8')) as { roles: Record<string, Record<string, Record<string, string>>> };
const SETS = THEME_NAMES.flatMap((n) => [false, true].flatMap((dark) => [false, true].map((high) => [n, dark, high] as const)));
const setKey = (dark: boolean, high: boolean) => `${dark ? 'dark' : 'light'}${high ? '-high-contrast' : ''}`;

// A black and white palette: greys only, status colours kept. Every role present.
const BW: { light: Colors; dark: Colors } = {
  light: {
    bg: '#FFFFFF', surface: '#FFFFFF', ink: '#0A0A0A', muted: '#525252', line: '#E5E5E5',
    accent: '#0A0A0A', accentInk: '#FFFFFF', accentSoft: '#F2F2F2', fill: '#F5F5F5',
    safe: '#1C6E31', safeSoft: '#E8F1EA', danger: '#B3261E', onDanger: '#FFFFFF',
    dangerText: '#B3261E', scrim: 'rgba(0,0,0,0.5)', photo: '#F5F5F5', tabLine: '#A3A3A3',
  },
  dark: {
    bg: '#000000', surface: '#0A0A0A', ink: '#FAFAFA', muted: '#A3A3A3', line: '#262626',
    accent: '#FAFAFA', accentInk: '#000000', accentSoft: '#262626', fill: '#171717',
    safe: '#7DD394', safeSoft: '#16261B', danger: '#FF453A', onDanger: '#000000',
    dangerText: '#FF453A', scrim: 'rgba(0,0,0,0.6)', photo: '#171717', tabLine: '#525252',
  },
};

describe('SITE-16 no palette and no preset gives today\'s tokens', () => {
  it('SITE-16 the matrix is still 40 sets (10 themes x light/dark x normal/high)', () => {
    expect(THEME_NAMES.length).toBe(10);
    expect(SETS).toHaveLength(40);
  });

  it('SITE-16 in all 40 sets, useTheme().c equals paletteFor and useTheme().semantic equals semanticFor', () => {
    const diffs = SETS.filter(([theme, dark, high]) => {
      const t = themeWith({ theme, dark, highContrast: high });
      return JSON.stringify(t.c) !== JSON.stringify(paletteFor('ios', dark, theme, high))
        || JSON.stringify(t.semantic) !== JSON.stringify(semanticFor('ios', dark, theme, high));
    });
    expect(diffs).toEqual([]);
  });

  it('SITE-16 in all 40 sets, the semantic roles are byte-equal to the committed golden docs/design/semantic-tokens.json', () => {
    const diffs = SETS.filter(([theme, dark, high]) => JSON.stringify(themeWith({ theme, dark, highContrast: high }).semantic) !== JSON.stringify(SEMANTIC.roles[theme]![setKey(dark, high)]));
    expect(diffs).toEqual([]);
  });

  it('SITE-16 in the 20 normal-contrast sets, the colours equal the seed golden tests/fixtures/seed-tokens.json', () => {
    const diffs = SETS.filter(([, , high]) => !high).filter(([theme, dark]) => {
      const c = themeWith({ theme, dark }).c as unknown as Record<string, string>;
      const gold = SEED.themes[theme]![dark ? 'dark' : 'light'] as unknown as Record<string, string>;
      return Object.keys(gold).some((k) => c[k] !== gold[k]);
    });
    expect(diffs).toEqual([]);
  });

  it('SITE-16 the bare default (no props at all) is Paper light, standard preset, minTarget 44', () => {
    const t = themeWith({});
    expect(t.c).toEqual(paletteFor('ios', false, 'paper', false));
    expect(t.preset.name).toBe('standard');
    expect(t.minTarget).toBe(44);
  });

  it('SITE-16 palette: undefined explicitly is the same as leaving it out', () => {
    expect(themeWith({ palette: undefined, dark: true }).c).toEqual(paletteFor('ios', true, 'paper', false));
  });
});

describe('SITE-17 palette slot', () => {
  it('SITE-17 a black and white palette: useTheme().c.bg is #FFFFFF in light', () => {
    expect(themeWith({ palette: BW }).c.bg).toBe('#FFFFFF');
  });

  it('SITE-17 a black and white palette: useTheme().c.bg is #000000 in dark', () => {
    expect(themeWith({ palette: BW, dark: true }).c.bg).toBe('#000000');
  });

  it('SITE-17 the palette is used whole in normal contrast (every role, light and dark)', () => {
    expect(themeWith({ palette: BW }).c).toEqual(BW.light);
    expect(themeWith({ palette: BW, dark: true }).c).toEqual(BW.dark);
  });

  for (const dark of [false, true]) {
    for (const high of [false, true]) {
      it(`SITE-17 ${dark ? 'dark' : 'light'}${high ? ' high contrast' : ''}: page stays black or white, ink, muted and accent reach 4.5:1 on the page`, () => {
        const c = themeWith({ palette: BW, dark, highContrast: high }).c;
        const fails: string[] = [];
        if (c.bg !== (dark ? '#000000' : '#FFFFFF')) fails.push(`bg ${c.bg}`);
        for (const k of ['ink', 'muted', 'accent'] as const) {
          const r = contrast(c[k], c.bg);
          if (!(r >= 4.5)) fails.push(`${k} ${c[k]} on bg ${c.bg}: ${r.toFixed(2)}`);
        }
        expect(fails).toEqual([]);
      });
    }
  }

  it('SITE-17 the palette wins over the named theme (a palette is a whole look)', () => {
    expect(themeWith({ palette: BW, theme: 'kiwi', dark: true }).c.bg).toBe('#000000');
  });

  it('SITE-17 both directions: a provider without a palette, next to one with it, still gives Paper', () => {
    const withBw = themeWith({ palette: BW, dark: true });
    const without = themeWith({ dark: true });
    expect(withBw.c.bg).toBe('#000000');
    expect(without.c).toEqual(paletteFor('ios', true, 'paper', false));
    // And the no-provider fallback is untouched by an earlier palette provider.
    expect(renderHook(() => useTheme()).result.current.c.bg).toBe(paletteFor('ios', false, 'paper', false).bg);
  });

  const { dark: _drop, ...onlyLight } = BW;
  const { ink: _ink, ...lightNoInk } = BW.light;
  const partials: Array<[string, unknown]> = [
    ['only the light mode', onlyLight],
    ['light missing the ink role', { light: lightNoInk, dark: BW.dark }],
    ['a non-string bg', { light: { ...BW.light, bg: 42 }, dark: BW.dark }],
    ['null', null],
    ['an array', [BW.light, BW.dark]],
  ];
  for (const [label, palette] of partials) {
    for (const theme of ['paper', 'kiwi'] as ThemeName[]) {
      it(`SITE-17 a partial palette (${label}) with theme ${theme} falls back to the default, in light and dark, never throws`, () => {
        for (const dark of [false, true]) {
          expect(themeWith({ palette, theme, dark }).c).toEqual(paletteFor('ios', dark, theme, false));
        }
      });
    }
  }
});

// ---- SITE-18 -------------------------------------------------------------------------------------------------------
const FIXTURE = path.join(ROOT, 'tests', 'fixtures', 'site18-exports-main.json');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { exports: Record<string, string | { default: string }> };
/** Every package entry that is a TypeScript module, plus the three theme files PR 5 edits (the SITE-3 rule). */
const ENTRIES: Record<string, string> = {
  ...Object.fromEntries(Object.entries(PKG.exports)
    .map(([k, v]) => [k, typeof v === 'string' ? v : v.default] as const)
    .filter(([, f]) => /\.tsx?$/.test(f))),
  'file:src/native/tokens.ts': './src/native/tokens.ts',
  'file:src/native/theme.ts': './src/native/theme.ts',
  'file:src/native/ThemeProvider.tsx': './src/native/ThemeProvider.tsx',
  'file:src/native/preset.ts': './src/native/preset.ts',
};
const exportNames = (): Record<string, string[]> => Object.fromEntries(Object.entries(ENTRIES).map(([k, f]) => [k, Object.keys(require(path.join(ROOT, f)) as object).sort()]));

describe('SITE-18 preset slot and exports', () => {
  it('SITE-18 no preset: minTarget 44', () => {
    expect(themeWith({}).minTarget).toBe(44);
  });

  it('SITE-18 preset EASY_VIEW_PRESET: minTarget 48', () => {
    expect(themeWith({ preset: EASY_VIEW_PRESET }).minTarget).toBe(48);
  });

  it('SITE-18 preset and palette together: both apply (black page, 48 pt targets)', () => {
    const t = themeWith({ preset: EASY_VIEW_PRESET, palette: BW, dark: true });
    expect({ bg: t.c.bg, minTarget: t.minTarget }).toEqual({ bg: '#000000', minTarget: 48 });
  });

  it('SITE-18 the deprecated easyView shim still resolves to 48 and easyView true', () => {
    const t = themeWith({ easyView: true });
    expect({ minTarget: t.minTarget, easyView: t.easyView }).toEqual({ minTarget: 48, easyView: true });
  });

  it('SITE-18 0 exports removed: every export name at main still exists (additions only)', () => {
    if (process.env.UPDATE_SITE18 === '1') fs.writeFileSync(FIXTURE, JSON.stringify(exportNames(), null, 2) + '\n');
    const before = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')) as Record<string, string[]>;
    const now = exportNames();
    const removed = Object.entries(before).flatMap(([entry, names]) => names.filter((n) => !(now[entry] ?? []).includes(n)).map((n) => `${entry} ${n}`));
    expect(Object.keys(before).length).toBeGreaterThan(10);
    expect(removed).toEqual([]);
  });

  it('SITE-18 the palette slot is an addition on ThemeProvider (the prop is read, so the export is not a no-op)', () => {
    // Guards "additions only" from passing on an unchanged library: PR 5 must add the slot, not only keep the old names.
    expect(themeWith({ palette: BW, dark: true }).c).toEqual(BW.dark);
  });
});
