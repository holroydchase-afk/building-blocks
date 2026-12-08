// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-6, BBT-7 (SPEC-BB-THEME, BB-B): the seed app's palette, contrast and look tests, ported to the library with neutral
// wording. Every case runs against paletteFor / THEME_NAMES / mix / contrast as the library ships them. Written by
// qa-tdd, 2026-11-30. Source cases: designSystem (DS-11, DS-COLOR), guxPaper, themes (RD-94..RD-115, FRUIT-1..5),
// redesignLook (RD-1, RD-3, RD-5), screenColors (DS-10).
import fs from 'fs';
import path from 'path';
import { contrast, dialogRadius, isDark, mix, nativeScheme, paletteFor, RADIUS, SCREEN_LOOKS, SPACE, statusBarStyle, THEME_NAMES, type Colors, type ThemeName } from '..';
import FRUIT from '../../../tests/fixtures/fruit-palettes.json';
import { THEME_ORDER } from './parityHelpers';

type Mode = { page: string; fill: string; ink: string; muted: string; accent: string };
const FRUITS = FRUIT as unknown as Record<string, { name: string; light: Mode; dark: Mode }>;
const FRUIT_NAMES = THEME_ORDER.filter((n) => n !== 'paper');
const pal = (dark: boolean, name?: ThemeName, high = false): Colors => paletteFor('ios', dark, name, high);
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const MODES = [false, true] as const;
const SETS = THEME_ORDER.flatMap((n) => MODES.flatMap((dark) => MODES.map((high) => [n, dark, high] as const)));
const label = (n: string, dark: boolean, high: boolean) => `${n} ${dark ? 'dark' : 'light'}${high ? ' high' : ''}`;

/** Fails list for "fg on bg is at least r:1" pairs. */
function checker(c: Colors) {
  const fails: string[] = [];
  const need = (fg: keyof Colors, on: keyof Colors, r: number) => {
    const v = contrast(c[fg], c[on]);
    if (!(v >= r)) fails.push(`${fg} ${c[fg]} on ${on} ${c[on]}: ${v.toFixed(2)} < ${r}`);
  };
  return { fails, need };
}

describe('RD-94 FRUIT-1 the theme list is Paper plus nine fruits; Paper is the default', () => {
  it('FRUIT-1 THEME_NAMES is exactly the ten ids in order, and the fixture holds the nine fruits in the same order', () => {
    expect([...THEME_NAMES]).toEqual(THEME_ORDER);
    expect(Object.keys(FRUITS)).toEqual(THEME_ORDER.slice(1));
  });

  it('FRUIT-1 no theme id or fixture name uses the banned words (pit, rind)', () => {
    const bad = [...THEME_NAMES, ...Object.values(FRUITS).map((f) => f.name)].filter((w) => /\b(pit|rind)\b/i.test(w));
    expect(bad).toEqual([]);
  });

  it('RD-94 with no theme given, paletteFor is Paper; the same Paper on ios, android and web, light and dark', () => {
    for (const dark of MODES) {
      expect(paletteFor('ios', dark)).toEqual(pal(dark, 'paper'));
      for (const os of ['android', 'web'] as const) expect({ os, dark, c: paletteFor(os, dark) }).toEqual({ os, dark, c: paletteFor('ios', dark) });
    }
  });

  it('RD-94 an unknown theme name (including an inherited object key) gives Paper, light and dark, normal and high', () => {
    for (const bad of ['ember', 'forest', '', 'constructor', 'toString', '__proto__']) {
      for (const dark of MODES) for (const high of MODES) {
        expect({ bad, dark, high, c: pal(dark, bad as ThemeName, high) }).toEqual({ bad, dark, high, c: pal(dark, 'paper', high) });
      }
    }
  });

  it('RD-94 Paper gives exactly the spec values, light and dark', () => {
    expect(pal(false, 'paper')).toMatchObject({ bg: '#F7F7F4', surface: '#FFFFFF', ink: '#1E1B17', muted: '#5C564E', line: '#E3DED4', fill: '#EFECE5', photo: '#EFECE5', accent: '#AD371D', accentInk: '#FFFFFF', dangerText: '#B3261E' });
    expect(pal(true, 'paper')).toMatchObject({ bg: '#131210', surface: '#1C1A17', ink: '#F1EEE8', muted: '#B2ACA2', line: '#2E2B27', fill: '#24221E', photo: '#24221E', accent: '#FF8A65', accentInk: '#000000', dangerText: '#FF453A' });
  });

  it('RD-94 no theme uses white or a tan paper as its page, light or dark, normal or high', () => {
    for (const [n, dark, high] of SETS) {
      expect({ s: label(n, dark, high), bad: ['#FFFFFF', '#F1E9D2', '#14100D'].includes(pal(dark, n, high).bg.toUpperCase()) }).toEqual({ s: label(n, dark, high), bad: false });
    }
  });

  // RD-84/85 → RD-94: Paper's greys are a warm set (red >= green >= blue) and still a grey: channels within 40 of each other.
  it.each(MODES)('RD-1 → RD-94 Paper is a soft warm grey set (dark %s) and a legacy warm palette never returns', (dark) => {
    const paperFamily = (h: string) => { const [r, g, b] = rgb(h); return r! >= g! && g! >= b! && r! - b! <= 40; };
    const OLD_WARM = ['#FAF6F1', '#171311', '#241E1B', '#1F1A17', '#F6EFE9', '#EFE8E1', '#352C27', '#DDD3C9', '#40362F', '#5E5650', '#BDB2A9', '#F1E9D2', '#14100D', '#E6DFC9', '#DBD4BF'];
    const c = pal(dark, 'paper');
    for (const k of ['bg', 'surface', 'ink', 'muted', 'line', 'fill', 'photo'] as const) {
      expect({ k, v: c[k], paper: paperFamily(c[k]) }).toEqual({ k, v: c[k], paper: true });
      expect(OLD_WARM).not.toContain(c[k].toUpperCase());
    }
  });

  it('RD-1 ink on the page is 14:1 or better in light and 15:1 in dark, on every OS', () => {
    for (const os of ['ios', 'android', 'web'] as const) {
      expect(contrast(paletteFor(os, false).ink, paletteFor(os, false).bg)).toBeGreaterThanOrEqual(14);
      expect(contrast(paletteFor(os, true).ink, paletteFor(os, true).bg)).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('RD-111 RD-112 Avocado is a Hass avocado (exact values)', () => {
  const LIGHT = { bg: '#F6F5E4', surface: '#EFF1D5', fill: '#E7ECC6', photo: '#E7ECC6', line: '#DCDBCC', ink: '#1F1A1B', muted: '#4F4A42', accent: '#2F5419', accentInk: '#FFFFFF' };
  const DARK = { bg: '#2A2426', surface: '#322C2E', fill: '#3A3335', photo: '#3A3335', line: '#4A4543', ink: '#F3F1DA', muted: '#C2BDA8', accent: '#7ED69B', accentInk: '#000000' };
  it('RD-111 Avocado light and RD-112 dark give the exact values', () => {
    expect(pal(false, 'avocado')).toMatchObject(LIGHT);
    expect(pal(true, 'avocado')).toMatchObject(DARK);
  });
  it.each(MODES)('RD-95 avocado (dark %s): surface is between bg and fill and is their 50/50 mix; photo equals fill', (dark) => {
    const c = pal(dark, 'avocado');
    const [s, b, f] = [rgb(c.surface), rgb(c.bg), rgb(c.fill)];
    expect(s.every((v, i) => v >= Math.min(b[i]!, f[i]!) && v <= Math.max(b[i]!, f[i]!))).toBe(true);
    expect(c.surface).toBe(mix(c.bg, c.fill, 0.5));
    expect(c.photo).toBe(c.fill);
  });
  it('RD-113 the checked ratios hold on the given values (light ink 15.6, accent on bg 7.9; dark ink 13.4, accent on bg 8.7), within 0.15', () => {
    const l = pal(false, 'avocado'); const d = pal(true, 'avocado');
    const got = { lInk: contrast(l.ink, l.bg), lAcc: contrast(l.accent, l.bg), dInk: contrast(d.ink, d.bg), dAcc: contrast(d.accent, d.bg) };
    const want = { lInk: 15.6, lAcc: 7.9, dInk: 13.4, dAcc: 8.7 };
    const off = Object.fromEntries(Object.entries(want).filter(([k, v]) => Math.abs(got[k as keyof typeof got] - v) > 0.15).map(([k]) => [k, +got[k as keyof typeof got].toFixed(2)]));
    expect(off).toEqual({});
  });
});

describe('FRUIT-2 each fruit gives exactly the fixture values (18 sets)', () => {
  for (const n of FRUIT_NAMES) {
    for (const dark of MODES) {
      const mode = dark ? 'dark' : 'light';
      it(`FRUIT-2 ${n} ${mode}: bg = page, fill = photo = fill, ink, muted, accent from the fixture; accentInk ${dark ? 'black' : 'white'}`, () => {
        const j = FRUITS[n]![mode];
        const c = pal(dark, n);
        expect({ n, mode, bg: c.bg, fill: c.fill, photo: c.photo, ink: c.ink, muted: c.muted, accent: c.accent, accentInk: c.accentInk })
          .toEqual({ n, mode, bg: j.page, fill: j.fill, photo: j.fill, ink: j.ink, muted: j.muted, accent: j.accent, accentInk: dark ? '#000000' : '#FFFFFF' });
      });
      it(`FRUIT-2 ${n} ${mode}: surface = page and fill 50/50; line = page mixed toward ink ${dark ? '16' : '12'}% (within 1 per channel)`, () => {
        const j = FRUITS[n]![mode];
        const c = pal(dark, n);
        const near = (got: string, want: string) => rgb(got).every((v, i) => Math.abs(v - rgb(want)[i]!) <= 1);
        expect({ n, mode, surface: near(c.surface, mix(j.page, j.fill, 0.5)), line: near(c.line, mix(j.page, j.ink, dark ? 0.16 : 0.12)) }).toEqual({ n, mode, surface: true, line: true });
      });
    }
  }
});

describe('RD-96 FRUIT-4 contrast in every theme x light/dark x normal/high (40 sets)', () => {
  it.each(SETS)('RD-96 %s dark=%s high=%s: ink 7:1 on bg; muted 4.5:1 on bg and fill (7:1 high); accent 4.5:1 on bg, fill, surface, accentSoft; accentInk 4.5:1 on accent; danger and safe 4.5:1 on bg', (n, dark, high) => {
    const c = pal(dark, n, high);
    const { fails, need } = checker(c);
    need('ink', 'bg', 7);
    need('muted', 'bg', high ? 7 : 4.5); need('muted', 'fill', 4.5);
    need('accent', 'bg', 4.5); need('accent', 'fill', 4.5); need('accent', 'surface', 4.5); need('accent', 'accentSoft', 4.5);
    need('accentInk', 'accent', 4.5);
    need('danger', 'bg', 4.5); need('safe', 'bg', 4.5);
    expect(fails).toEqual([]);
  });

  it.each(SETS)('RD-96 %s dark=%s high=%s: accentInk is white on a light page and black on a dark one', (n, dark, high) => {
    expect(pal(dark, n, high).accentInk).toBe(dark ? '#000000' : '#FFFFFF');
  });

  // RD-115: the picked reaction is a 2 pt accent outline with an accent count, no fill.
  it.each(SETS)('RD-115 %s dark=%s high=%s: an accent outline is 3:1 and accent words 4.5:1 on the page and on a surface', (n, dark, high) => {
    const c = pal(dark, n, high);
    const r = { bg: contrast(c.accent, c.bg), surface: contrast(c.accent, c.surface) };
    expect({ outline: r.bg >= 3 && r.surface >= 3, words: r.bg >= 4.5 && r.surface >= 4.5 }).toEqual({ outline: true, words: true });
  });

  it.each(SETS)('RD-96 %s dark=%s high=%s: accentSoft is the accent mixed into the theme\'s own page (within 1 per channel)', (n, dark, high) => {
    const c = pal(dark, n, high);
    const [a, b, s] = [rgb(c.accent), rgb(c.bg), rgb(c.accentSoft)];
    expect(s.every((v, i) => v >= Math.min(a[i]!, b[i]!) - 1 && v <= Math.max(a[i]!, b[i]!) + 1)).toBe(true);
  });

  it.each(SETS)('FRUIT-5 %s dark=%s high=%s: safe and danger are 4.5:1 on bg, surface and fill; dangerText on bg and surface', (n, dark, high) => {
    const c = pal(dark, n, high);
    const { fails, need } = checker(c);
    for (const on of ['bg', 'surface', 'fill'] as const) { need('safe', on, 4.5); need('danger', on, 4.5); }
    need('dangerText', 'bg', 4.5); need('dangerText', 'surface', 4.5);
    expect(fails).toEqual([]);
  });

  it.each(THEME_ORDER.flatMap((n) => MODES.map((dark) => [n, dark] as const)))('RD-5 %s dark=%s: Increase Contrast keeps the page and gives a stronger accent and muted at 7:1', (n, dark) => {
    const a = pal(dark, n); const h = pal(dark, n, true);
    expect({ bg: h.bg, muted7: contrast(h.muted, h.bg) >= 7, accentUp: contrast(h.accent, h.bg) > contrast(a.accent, a.bg) }).toEqual({ bg: a.bg, muted7: true, accentUp: true });
  });

  // Before UX-R14: RD-3 pinned danger (and safe, onDanger, scrim) to Paper's value on every theme in both modes.
  // Now: scrim is shared everywhere; safe, danger and onDanger are shared in light; dark safe and onDanger stay shared; dark danger may
  // differ per theme but must meet FRUIT-5 (4.5:1 on page, surface, fill) and UX-R14 (not lighter than the accent). dangerText unchanged.
  it('RD-3 / UX-R14 scrim and light status colors are shared by every theme; dark danger may differ per theme but keeps 4.5:1 and is not lighter than the accent; dark dangerText is #FF6961 on every fruit and #FF453A on Paper', () => {
    const L = (hex: string) => contrast(hex, '#000000'); // monotonic in luminance
    for (const dark of MODES) {
      const base = pal(dark, 'paper');
      for (const n of THEME_ORDER) {
        const c = pal(dark, n);
        const shared = dark ? ['safe', 'onDanger', 'scrim'] as const : ['safe', 'danger', 'onDanger', 'scrim'] as const;
        for (const k of shared) expect({ n, dark, k, v: c[k] }).toEqual({ n, dark, k, v: base[k] });
        if (dark) {
          for (const on of ['bg', 'surface', 'fill'] as const) expect({ n, on, ok: contrast(c.danger, c[on]) >= 4.5 }).toEqual({ n, on, ok: true });
          expect({ n, notLighter: L(c.danger) <= L(c.accent) }).toEqual({ n, notLighter: true });
        }
      }
    }
    expect(Object.fromEntries(THEME_ORDER.map((n) => [n, pal(true, n).dangerText]))).toEqual(Object.fromEntries(THEME_ORDER.map((n) => [n, n === 'paper' ? '#FF453A' : '#FF6961'])));
  });

  it.each(SETS)('GUX-R17 %s dark=%s high=%s: safeSoft is safe mixed into the page (light 0.93, dark 0.82) within 1 per channel', (n, dark, high) => {
    const c = pal(dark, n, high);
    const want = rgb(mix(c.safe, c.bg, dark ? 0.82 : 0.93));
    expect(rgb(c.safeSoft).every((v, i) => Math.abs(v - want[i]!) <= 1)).toBe(true);
  });
});

describe('DS-COLOR every text pair is 4.5:1 or better (each OS, light and dark)', () => {
  it.each([['ios', false], ['ios', true], ['android', false], ['android', true], ['web', false], ['web', true]] as const)('DS-COLOR %s dark=%s', (os, dark) => {
    const c = paletteFor(os, dark);
    const pairs: [string, string, string][] = [
      ['ink on bg', c.ink, c.bg], ['ink on surface', c.ink, c.surface], ['muted on bg', c.muted, c.bg], ['muted on surface', c.muted, c.surface],
      ['accent text on surface', c.accent, c.surface], ['accent text on bg', c.accent, c.bg], ['button text on accent', c.accentInk, c.accent],
      ['ink on accentSoft', c.ink, c.accentSoft], ['safe on safeSoft', c.safe, c.safeSoft], ['danger text', c.onDanger, c.danger],
      ['danger on surface', c.danger, c.surface], ['ink on fill', c.ink, c.fill], ['button text on fill', c.accent, c.fill],
      ['waiting button (muted on fill)', c.muted, c.fill], ['muted on a picked choice', c.muted, c.accentSoft], ['accent on a picked choice', c.accent, c.accentSoft],
    ];
    for (const [name, fg, bg] of pairs) expect({ name, ok: contrast(fg, bg) >= 4.5 }).toEqual({ name, ok: true });
    expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.ink, c.surface)).toBeGreaterThanOrEqual(7);
  });
});

describe('A11Y-3 / DS-13 the off switch track and the scale tokens', () => {
  it.each(MODES)('A11Y-3 muted on a surface is 3:1 or better (dark %s): the off switch track shows (WCAG 1.4.11)', (dark) => {
    const c = pal(dark);
    expect(contrast(c.muted, c.surface)).toBeGreaterThanOrEqual(3);
  });

  it('DS-13 one spacing scale on a 4 pt grid, three corner sizes plus the pill, and each phone\'s own dialog corner', () => {
    expect(Object.values(SPACE)).toEqual([4, 8, 12, 16, 24, 32]);
    expect([...(Object.values(RADIUS) as number[])].sort((a, b) => a - b)).toEqual([4, 12, 16, 999]);
    expect(RADIUS.medium).toBe(12);
    expect(dialogRadius('ios')).toBe(14);
    expect(dialogRadius('android')).toBe(28);
    expect(dialogRadius('web')).toBe(14);
  });
});

describe('DS-10 light and dark screens', () => {
  it('DS-10 "system" follows the phone; light and dark ignore it', () => {
    expect(isDark('system', 'dark')).toBe(true);
    expect(isDark('system', 'light')).toBe(false);
    expect(isDark('system', null)).toBe(false);
    expect(isDark('system', undefined)).toBe(false);
    expect(isDark('light', 'dark')).toBe(false);
    expect(isDark('dark', 'light')).toBe(true);
    expect(isDark('dark', null)).toBe(true);
  });
  it('DS-10 status bar icons read on the screen behind them (light icons on dark, dark on light)', () => {
    expect(statusBarStyle(true)).toBe('light');
    expect(statusBarStyle(false)).toBe('dark');
  });
  it('DS-10 the phone\'s own parts follow the pinned look; "system" leaves them unspecified; the list is system, light, dark', () => {
    expect([...SCREEN_LOOKS]).toEqual(['system', 'light', 'dark']);
    expect(nativeScheme('system')).toBe('unspecified');
    expect(nativeScheme('light')).toBe('light');
    expect(nativeScheme('dark')).toBe('dark');
  });
});

describe('mix and contrast (BBT-7 helpers)', () => {
  it('mix returns upper-case #RRGGBB at t=0, t=1 and the middle', () => {
    expect(mix('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mix('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });
  it('contrast is 21:1 for black on white, 1:1 for equal colours, and symmetric', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#336699', '#336699')).toBeCloseTo(1, 5);
    expect(contrast('#336699', '#FFFFFF')).toBeCloseTo(contrast('#FFFFFF', '#336699'), 10);
  });
});

describe('BBT-8 the seed fixture is the library\'s golden copy', () => {
  it('BBT-8 tests/fixtures/fruit-palettes.json is present with the nine fruits and the five base values per mode', () => {
    const file = path.join(__dirname, '..', '..', '..', 'tests', 'fixtures', 'fruit-palettes.json');
    expect(fs.existsSync(file)).toBe(true);
    for (const n of FRUIT_NAMES) for (const mode of ['light', 'dark'] as const) expect(Object.keys(FRUITS[n]![mode]).sort()).toEqual(['accent', 'fill', 'ink', 'muted', 'page']);
  });
});
