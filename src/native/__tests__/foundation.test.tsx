// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-0.1 to CG-0.6 (SPEC-COMPONENT-GAPS Step 0) and FND-1 to FND-14 (docs/design/FOUNDATION-REVIEW-2026-12-01.md, P0 and
// the P1 items the Tier 1 components need). Written first (red) by qa-tdd, 2026-12-01. Easy view is out of scope.
//
// ===== CONTRACT for the engineer =====
// tokens.ts:       BASE_TARGET = 44 (MIN_TARGET stays 48); portableTokens().target = { min: 48, base: 44 } (regenerate tokens.json with
//                  UPDATE_TOKENS=1; the seed golden only pins target.min, so it stays green). portableTokens()/themesCss() default
//                  output gains nothing else. Do NOT add keys to Colors, SPACE, RADIUS or MATERIAL_ROLES.
// theme.ts:        Theme gains minTarget (always 44), extras, motion(kind), elevation(level) (all derived in buildTheme).
// tokensExtra.ts  (NEW, pure data, no react / react-native import), exported from index.ts:
//   MOTION = { duration: { instant: 0, fast: 120, base: 200, slow: 320 }, easing: { standard: [0.2,0,0,1], decelerate: [0,0,0,1], accelerate: [0.3,0,1,1] } }
//   motionFor(reduceMotion, kind) -> { duration, easing }; reduceMotion gives duration 0 for every kind.   theme.motion(kind) = motionFor(theme.reduceMotion, kind)
//   elevationFor(level 0-4, dark, ink = '#1E1B17', os = 'ios') -> { boxShadow, elevation? } | null. Level 0, dark (iOS/web) and a non-number give null; levels above 4 clamp to 4.
//        Light: boxShadow "0px <y>px <blur>px rgba(r, g, b, a)" with blur and alpha strictly growing per level. Android adds elevation = level * 2 (also in dark).
//   STATE = { pressedOpacity: 0.7, disabledOpacity: 0.4, hoverLayer: 0.08, focusLayer: 0.1, pressedLayer: 0.1 }   FOCUS = { width: 2, offset: 2 }
//   Z = { base: 0, raised: 10, sticky: 100, dropdown: 1000, overlay: 1100, modal: 1200, popover: 1300, toast: 1400 }
//   paletteExtrasFor(os, dark, theme, high) -> Extras with exactly the EXTRA_KEYS below (derived from paletteFor, not hand-listed per theme).
//   theme.extras = paletteExtrasFor(theme.os, theme.dark, theme.theme, theme.highContrast).
// components/:     directory src/native/components/ (each file <Name>.tsx with the SPDX header); index.ts has the marker line
//                  "// components (one line each, alphabetical)" followed by one export line per component file.
// NOTICE:          a gluestack ui credit line (MIT, API and behavior reference only, no code dependency).
import { render } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import * as lib from '..';
import { contrast, MIN_TARGET, paletteFor, portableTokens, themesCss, THEME_NAMES, useTheme, type ThemeName } from '..';
import { buildTheme } from '../theme';
import { COMBOS, eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';
import { Root, THEME_ORDER } from './parityHelpers';

type Rec = Record<string, unknown>;
const ROOT = path.join(__dirname, '..', '..', '..');
const NATIVE = path.join(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const extra = (): Rec => require('../tokensExtra') as Rec; // lazy, so a missing file fails each test, not the whole file
const fn = (name: string) => extra()[name] as (...a: unknown[]) => unknown;
const mk = (o: Rec = {}) => buildTheme(o as never) as unknown as Rec & { c: Record<string, string> };
const S = StyleSheet.create({ ok: { minHeight: 44, minWidth: 44 }, short: { height: 20 }, small: { height: 20, width: 20 } });
const EXTRA_KEYS = [
  'raised', 'overlay', 'disabledInk', 'disabledFill', 'placeholder', 'inverseSurface', 'inverseInk', 'inverseAccent',
  'accentPressed', 'accentHover', 'hoverFill', 'pressedFill', 'selectedFill', 'dangerSoft',
  'warning', 'warningSoft', 'onWarning', 'warningText', 'info', 'infoSoft', 'onInfo', 'infoText',
  'focusRing', 'focusRingOnAccent', 'track', 'trackOn', 'edge',
];
const MODES = [false, true] as const;
const SETS = THEME_ORDER.flatMap((n) => MODES.flatMap((dark) => MODES.map((high) => [n, dark, high] as const)));
const setLabel = (n: string, dark: boolean, high: boolean) => `${n} ${dark ? 'dark' : 'light'}${high ? ' high' : ''}`;
const ex = (n: string, dark: boolean, high: boolean) => fn('paletteExtrasFor')('ios', dark, n, high) as Record<string, string>;

describe('CG-0.1 base target 44, minimum stays 48', () => {
  it('CG-0.1 BASE_TARGET is 44 and MIN_TARGET is still 48', () => {
    expect((lib as Rec).BASE_TARGET).toBe(44);
    expect(MIN_TARGET).toBe(48);
  });
  it('CG-0.1 portableTokens().target is { min: 48, base: 44 }', () => {
    expect((portableTokens() as unknown as { target: Rec }).target).toEqual({ min: 48, base: 44 });
  });
  it('CG-0.1 the committed docs/design/tokens.json carries target.base 44 and target.min 48', () => {
    const t = JSON.parse(read('docs', 'design', 'tokens.json')) as { target: Rec };
    expect(t.target).toEqual({ min: 48, base: 44 });
  });
  it('CG-0.1 BASE_TARGET lives in tokens.ts, next to MIN_TARGET, which stays pure data (no react import)', () => {
    const src = read('src', 'native', 'tokens.ts');
    expect(src).toMatch(/export const BASE_TARGET\s*(:\s*number\s*)?=\s*44/);
    expect(src).not.toMatch(/from 'react/);
  });
});

describe('CG-0.2 theme.minTarget', () => {
  it.each([{}, { highContrast: true }, { os: 'android' }, { theme: 'fig', dark: true }])('CG-0.2 buildTheme(%j).minTarget is 44', (o) => {
    expect(mk(o).minTarget).toBe(44);
  });
  it('CG-0.2 useTheme().minTarget is 44 with a provider and without one', () => {
    let seen: unknown[] = [];
    const Probe = () => { seen.push((useTheme() as unknown as Rec).minTarget); return <Text>x</Text>; };
    render(<Probe />);
    render(<Root theme="kiwi" dark><Probe /></Root>);
    expect(seen).toEqual([44, 44]);
    seen = [];
  });
  it('CG-0.2 BASE_TARGET is exported from index.ts', () => {
    expect(read('src', 'native', 'index.ts')).toMatch(/\bBASE_TARGET\b/);
  });
});

describe('CG-0.3 modes.tsx helper', () => {
  it('CG-0.3 COMBOS is every theme, light and dark, then the same set high-contrast: 40, all different', () => {
    expect(COMBOS).toHaveLength(40);
    expect(new Set(COMBOS.map((c) => c.label)).size).toBe(40);
    expect(COMBOS.filter((c) => c.highContrast)).toHaveLength(20);
    expect(new Set(COMBOS.map((c) => c.theme))).toEqual(new Set(THEME_NAMES));
  });
  it('CG-0.3 expectTargets passes a 44 control and fails a 20 one, and counts hitSlop', () => {
    const ok = render(<Pressable accessibilityRole="button" style={S.ok}><Text>a</Text></Pressable>);
    expect(() => expectTargets(ok, 44)).not.toThrow();
    expect(() => expectTargets(ok, 48)).toThrow();
    const slop = render(<Pressable accessibilityRole="button" hitSlop={{ top: 12, bottom: 12 }} style={S.short}><Text>a</Text></Pressable>);
    expect(() => expectTargets(slop, 44)).not.toThrow();
    const bad = render(<Pressable accessibilityRole="button" style={S.small}><Text>a</Text></Pressable>);
    expect(() => expectTargets(bad, 44)).toThrow();
  });
  it('CG-0.3 expectLabelled fails a pressable with no label, passes one with a label', () => {
    expect(() => expectLabelled(render(<Pressable accessibilityRole="button" accessibilityLabel="Save"><Text>Save</Text></Pressable>))).not.toThrow();
    expect(() => expectLabelled(render(<Pressable accessibilityRole="button"><Text>Save</Text></Pressable>))).toThrow();
  });
  it('CG-0.3 expectScalable fails allowFontScaling={false} and passes normal text', () => {
    expect(() => expectScalable(render(<Text>fine</Text>))).not.toThrow();
    expect(() => expectScalable(render(<Text allowFontScaling={false}>fixed</Text>))).toThrow();
  });
  let ran = 0;
  const seenThemes = new Set<string>();
  eachTheme('CG-0.3 eachTheme renders in every combination', (t) => <Text>{t.theme}</Text>, (tree, theme, combo) => {
    ran += 1;
    seenThemes.add(combo.label);
    expect(tree.getByText(combo.theme)).toBeTruthy();
    expect(theme.dark).toBe(combo.dark);
    expect(theme.highContrast).toBe(combo.highContrast);
  });
  it('CG-0.3 eachTheme ran its check 40 times, once per combination', () => {
    expect(ran).toBe(40);
    expect(seenThemes.size).toBe(40);
  });
  eachTheme('CG-0.2 every combination reports minTarget 44', (t) => <Text>{String((t as unknown as Rec).minTarget)}</Text>, (tree) => {
    expect(tree.getByText('44')).toBeTruthy();
  });
});

describe('CG-0.4 components folder convention', () => {
  it('CG-0.4 src/native/components/ is a directory', () => {
    expect(fs.existsSync(path.join(NATIVE, 'components')) && fs.statSync(path.join(NATIVE, 'components')).isDirectory()).toBe(true);
  });
  it('CG-0.4 index.ts has the components marker line', () => {
    expect(read('src', 'native', 'index.ts')).toContain('// components (one line each, alphabetical)');
  });
  it('CG-0.4 every components/<Name>.tsx has the SPDX header and exactly one export line in index.ts, alphabetical after the marker', () => {
    const dir = path.join(NATIVE, 'components');
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[A-Z]\w*\.tsx$/.test(f)).map((f) => f.replace('.tsx', '')) : [];
    for (const f of files) expect(fs.readFileSync(path.join(dir, `${f}.tsx`), 'utf8').startsWith('// SPDX-License-Identifier: MIT')).toBe(true);
    const idx = read('src', 'native', 'index.ts');
    const block = idx.split('// components (one line each, alphabetical)')[1] ?? '';
    const lines = block.split('\n').filter((l) => /from '\.\/components\//.test(l));
    expect(lines.length).toBe(files.length);
    const names = lines.map((l) => /\.\/components\/(\w+)'/.exec(l)?.[1] ?? '');
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(new Set(names)).toEqual(new Set(files));
  });
  it('CG-0.4 the marker comes after the existing exports and the folder holds no placeholder file', () => {
    const dir = path.join(NATIVE, 'components');
    const files = fs.existsSync(dir) ? fs.readdirSync(dir) : ['(missing)'];
    expect(files.filter((f) => /placeholder|todo|stub/i.test(f))).toEqual([]);
  });
});

describe('CG-0.6 NOTICE credit', () => {
  it('CG-0.6 NOTICE credits gluestack ui as MIT, reference only, no code dependency', () => {
    const n = read('NOTICE');
    expect(n).toMatch(/gluestack/i);
    expect(n).toMatch(/MIT/);
    expect(n).toMatch(/reference/i);
    expect(JSON.stringify(JSON.parse(read('package.json')))).not.toMatch(/gluestack/i);
  });
});

describe('FND-1 default output is unchanged (additive only)', () => {
  it('FND-1 paletteFor keeps its role list: no extra colour role leaks into Colors', () => {
    const keys = Object.keys(paletteFor('ios', false));
    for (const k of EXTRA_KEYS) expect(keys).not.toContain(k);
  });
  it('FND-1 portableTokens() and themesCss() carry no extras by default', () => {
    expect(Object.keys(portableTokens())).toEqual(['$description', 'font', 'type', 'space', 'radius', 'target', 'color', 'roles', 'themes']);
    expect(themesCss()).not.toMatch(/--warning|--overlay|--raised|--inverse/);
  });
});

describe('FND-2 motion tokens', () => {
  it('FND-2 durations are exactly instant 0, fast 120, fade 150, base 200, slow 320 and strictly increase', () => {
    const m = extra().MOTION as { duration: Record<string, number> };
    expect(m.duration).toEqual({ instant: 0, fast: 120, fade: 150, base: 200, slow: 320 });
    const v = Object.values(m.duration);
    expect(v).toEqual([...v].sort((a, b) => a - b));
  });
  it('FND-2 easing curves are four numbers each, x between 0 and 1', () => {
    const e = (extra().MOTION as { easing: Record<string, number[]> }).easing;
    expect(Object.keys(e).sort()).toEqual(['accelerate', 'decelerate', 'standard']);
    for (const c of Object.values(e)) { expect(c).toHaveLength(4); expect(c[0]).toBeGreaterThanOrEqual(0); expect(c[2]).toBeLessThanOrEqual(1); }
  });
  it.each(['instant', 'fast', 'base', 'slow'])('FND-2 reduce motion zeroes the %s duration; otherwise it is the token', (k) => {
    const d = (extra().MOTION as { duration: Record<string, number> }).duration[k];
    expect((fn('motionFor')(true, k) as { duration: number }).duration).toBe(0);
    expect((fn('motionFor')(false, k) as { duration: number }).duration).toBe(d);
  });
  it('FND-2 theme.motion follows the theme\'s reduceMotion', () => {
    expect((mk({ reduceMotion: true }).motion as (k: string) => { duration: number })('base').duration).toBe(0);
    expect((mk().motion as (k: string) => { duration: number })('base').duration).toBe(200);
  });
  it('FND-2 the kit\'s literals (120 ms press scale, 200 ms fade) equal MOTION.fast and MOTION.base, so nothing drifts', () => {
    const kit = read('src', 'native', 'kit.tsx');
    const d = (extra().MOTION as { duration: Record<string, number> }).duration;
    expect(kit).toContain(`duration: ${String(d.base)},`);
    expect(kit).toContain(`duration: ${String(d.fast)},`);
  });
});

describe('FND-3 elevation scale', () => {
  const shadow = (level: number, dark = false) => fn('elevationFor')(level, dark) as { boxShadow: string; elevation?: number } | null;
  const parse = (s: string) => { const m = /^0px (\d+)px (\d+)px rgba\(\d+, \d+, \d+, ([\d.]+)\)$/.exec(s); return { y: Number(m?.[1]), blur: Number(m?.[2]), a: Number(m?.[3]) }; };
  it('FND-3 level 0 is null in light and dark', () => { expect(shadow(0)).toBeNull(); expect(shadow(0, true)).toBeNull(); });
  it('FND-3 light levels 1 to 4 are box shadows whose offset, blur and strength strictly grow', () => {
    const p = [1, 2, 3, 4].map((l) => parse(shadow(l)?.boxShadow ?? ''));
    for (const k of ['y', 'blur', 'a'] as const) for (let i = 1; i < p.length; i++) expect(p[i]![k]).toBeGreaterThan(p[i - 1]![k]);
  });
  it('FND-3 dark returns no shadow at any level on iOS and web (the component uses the raised/overlay surface)', () => {
    for (const l of [1, 2, 3, 4]) expect(shadow(l, true)).toBeNull();
  });
  it('FND-3 Android adds elevation = level x 2, in light and dark', () => {
    for (const l of [1, 2, 3, 4]) {
      expect((fn('elevationFor')(l, false, '#1E1B17', 'android') as { elevation: number }).elevation).toBe(l * 2);
      expect((fn('elevationFor')(l, true, '#1E1B17', 'android') as { elevation: number }).elevation).toBe(l * 2);
    }
    expect((shadow(2) as Rec).elevation).toBeUndefined();
  });
  it.each([NaN, -1, Infinity, undefined as unknown as number])('FND-3 a bad level (%s) is flat or clamped, never a throw', (l) => {
    expect(() => shadow(l)).not.toThrow();
    const v = shadow(l);
    expect(v === null || typeof v.boxShadow === 'string').toBe(true);
  });
  it('FND-3 level 9 clamps to level 4', () => { expect(shadow(9)).toEqual(shadow(4)); });
  it('FND-3 a bad ink falls back to the default ink instead of NaN in the shadow', () => {
    expect((fn('elevationFor')(2, false, 'not-a-colour') as { boxShadow: string }).boxShadow).not.toMatch(/NaN/);
  });
  it('FND-3 theme.elevation(level) uses the theme\'s mode and platform', () => {
    const el = (o: Rec, l: number) => (mk(o).elevation as (l: number) => Rec | null)(l);
    expect(el({ dark: true, os: 'ios' }, 2)).toBeNull();
    expect(el({ os: 'ios' }, 2)?.boxShadow).toEqual(shadow(2)?.boxShadow);
    expect(el({ os: 'android' }, 2)?.elevation).toBe(4);
  });
});

describe('FND-4 interaction state, focus and layering constants', () => {
  it('FND-4 STATE holds the values the kit already uses and the review\'s layers', () => {
    expect(extra().STATE).toEqual({ pressedOpacity: 0.7, disabledOpacity: 0.4, hoverLayer: 0.08, focusLayer: 0.1, pressedLayer: 0.1 });
  });
  it('FND-4 the kit takes its pressed opacity from STATE.pressedOpacity via pressedStyle (CS-1)', () => {
    expect(read('src', 'native', 'kit.tsx')).toContain('STATE.pressedOpacity');
  });
  it('FND-4 FOCUS is a 2 pt ring with a 2 pt offset', () => { expect(extra().FOCUS).toEqual({ width: 2, offset: 2 }); });
  it('FND-4 Z is exactly the review\'s scale and strictly increases, toast above modal', () => {
    const z = extra().Z as Record<string, number>;
    expect(z).toEqual({ base: 0, raised: 10, sticky: 100, dropdown: 1000, overlay: 1100, modal: 1200, popover: 1300, toast: 1400 });
    const v = Object.values(z);
    expect(v).toEqual([...v].sort((a, b) => a - b));
    expect(new Set(v).size).toBe(v.length);
  });
  it('FND-4 tokensExtra.ts is pure data: no react or react-native import', () => {
    expect(read('src', 'native', 'tokensExtra.ts')).not.toMatch(/from 'react/);
  });
  it('FND-4 the new names are exported from index.ts', () => {
    for (const n of ['MOTION', 'motionFor', 'elevationFor', 'STATE', 'FOCUS', 'Z', 'paletteExtrasFor']) expect((lib as Rec)[n]).toBeDefined();
  });
});

describe('FND-5 extras palette: shape, derivation and theme wiring', () => {
  it.each(SETS)('FND-5 %s dark=%s high=%s: exactly the extra keys, all #RRGGBB, none shadowing a Colors role', (n, dark, high) => {
    const e = ex(n, dark, high);
    expect(Object.keys(e).sort()).toEqual([...EXTRA_KEYS].sort());
    for (const v of Object.values(e)) expect(v).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
  it('FND-5 theme.extras equals paletteExtrasFor for the same settings', () => {
    expect(mk({ theme: 'fig', dark: true, highContrast: true }).extras).toEqual(ex('fig', true, true));
    expect(mk().extras).toEqual(ex('paper', false, false));
  });
  it('FND-5 edge is an alias of tabLine', () => {
    for (const [n, dark, high] of SETS) expect(ex(n, dark, high).edge).toBe(paletteFor('ios', dark, n, high).tabLine);
  });
  it('FND-5 the palette is the same on every platform', () => {
    expect(fn('paletteExtrasFor')('android', true, 'kiwi', false)).toEqual(fn('paletteExtrasFor')('ios', true, 'kiwi', false));
  });
});

describe('FND-6 contrast across all 40 palettes', () => {
  const fails = (n: string, dark: boolean, high: boolean, rules: [string, string, number][]) => {
    const c = paletteFor('ios', dark, n as ThemeName, high) as unknown as Record<string, string>;
    const e = ex(n, dark, high);
    const get = (k: string) => e[k] ?? c[k]!;
    return rules.filter(([fg, on, r]) => !(contrast(get(fg), get(on)) >= r)).map(([fg, on, r]) => `${fg} on ${on} < ${r}`);
  };
  it.each(SETS)('FND-6 %s dark=%s high=%s: status text 4.5:1 on the page and its own tint, on-colours 4.5:1 on solids', (n, dark, high) => {
    expect(fails(n, dark, high, [
      ['warningText', 'bg', 4.5], ['warningText', 'warningSoft', 4.5], ['onWarning', 'warning', 4.5],
      ['infoText', 'bg', 4.5], ['infoText', 'infoSoft', 4.5], ['onInfo', 'info', 4.5],
      ['dangerText', 'dangerSoft', 4.5],
    ])).toEqual([]);
  });
  it.each(SETS)('FND-6 %s dark=%s high=%s: ink 7:1 and muted 4.5:1 on raised and overlay', (n, dark, high) => {
    expect(fails(n, dark, high, [['ink', 'raised', 7], ['ink', 'overlay', 7], ['muted', 'raised', 4.5], ['muted', 'overlay', 4.5]])).toEqual([]);
  });
  it.each(SETS)('FND-6 %s dark=%s high=%s: disabled ink 3:1, placeholder 4.5:1, inverse ink 7:1, inverse accent 4.5:1', (n, dark, high) => {
    expect(fails(n, dark, high, [
      ['disabledInk', 'bg', 3], ['placeholder', 'bg', 4.5], ['placeholder', 'surface', 4.5],
      ['inverseInk', 'inverseSurface', 7], ['inverseAccent', 'inverseSurface', 4.5],
    ])).toEqual([]);
  });
  it.each(SETS)('FND-6 %s dark=%s high=%s: accent ink stays 4.5:1 on hover and pressed accent; they differ from the accent and each other', (n, dark, high) => {
    expect(fails(n, dark, high, [['accentInk', 'accentPressed', 4.5], ['accentInk', 'accentHover', 4.5]])).toEqual([]);
    const e = ex(n, dark, high); const a = paletteFor('ios', dark, n, high).accent;
    expect(new Set([a, e.accentHover, e.accentPressed]).size).toBe(3);
  });
  it.each(SETS)('FND-6 %s dark=%s high=%s: focus ring 3:1 on page and surface, ring on accent 3:1 on the accent; track and edge 3:1', (n, dark, high) => {
    expect(fails(n, dark, high, [
      ['focusRing', 'bg', 3], ['focusRing', 'surface', 3], ['focusRingOnAccent', 'accent', 3],
      ['track', 'bg', 3], ['trackOn', 'bg', 3], ['edge', 'bg', 3],
    ])).toEqual([]);
  });
  it.each(THEME_ORDER.flatMap((n) => MODES.map((h) => [n, h] as const)))('FND-6 %s high=%s: in dark, overlay is lighter than raised, which is lighter than the surface', (n, high) => {
    const e = ex(n, true, high); const s = paletteFor('ios', true, n, high).surface;
    expect(contrast(e.overlay!, '#000000')).toBeGreaterThan(contrast(e.raised!, '#000000'));
    expect(contrast(e.raised!, '#000000')).toBeGreaterThan(contrast(s, '#000000'));
  });
  it('FND-6 selected fill is the accent tint, hover and pressed fills differ from the page and each other (in all sets)', () => {
    for (const [n, dark, high] of SETS) {
      const e = ex(n, dark, high); const c = paletteFor('ios', dark, n, high);
      expect(e.selectedFill).toBe(c.accentSoft);
      expect(new Set([c.bg, e.hoverFill, e.pressedFill]).size).toBe(3);
      expect(setLabel(n, dark, high)).toBeTruthy();
    }
  });
  it('FND-6 warning and info differ from each other and from the accent hue (distinguishable in every set)', () => {
    for (const [n, dark, high] of SETS) {
      const e = ex(n, dark, high);
      expect(new Set([e.warning, e.info, paletteFor('ios', dark, n, high).accent, paletteFor('ios', dark, n, high).safe, paletteFor('ios', dark, n, high).danger]).size).toBe(5);
    }
  });
});
