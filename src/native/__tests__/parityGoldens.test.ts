// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-3, BBT-8, BBT-16 (SPEC-BB-THEME, BB-B): token parity with the seed app's generated files. The goldens are copies of
// the seed app's own docs/design/tokens.json and themes.css (tests/fixtures/seed-tokens.json, seed-themes.css; the only
// place its words live) plus its fruit-palettes.json. Every theme x light/dark x normal/high-contrast palette from
// paletteFor must equal them, and the generators, given the seed app's options, must reproduce them. The options are
// read from the golden files themselves, so no product word is written in this file. Written by qa-tdd, 2026-11-30.
import fs from 'fs';
import path from 'path';
import { BASE_TARGET, MATERIAL_ROLES, MIN_TARGET, paletteFor, portableTokens, RADIUS, SPACE, themesCss, THEME_NAMES, TYPE, type Colors, type ThemeName } from '..';
import FRUIT from '../../../tests/fixtures/fruit-palettes.json';

const FIX = path.join(__dirname, '..', '..', '..', 'tests', 'fixtures');
const TOKENS_TEXT = fs.readFileSync(path.join(FIX, 'seed-tokens.json'), 'utf8');
const CSS_TEXT = fs.readFileSync(path.join(FIX, 'seed-themes.css'), 'utf8');
const GOLD = JSON.parse(TOKENS_TEXT) as {
  $description: string;
  font: { family: string; weight: Record<string, number>; rules: string };
  type: Record<'standard' | 'easy', Record<string, { fontFamily: string; fontSize: number; lineHeight: number }>>;
  space: Record<string, number>; radius: Record<string, number>; target: { min: number; base: number };
  color: { light: Colors; dark: Colors };
  roles: Record<string, string>;
  themes: Record<string, { light: Colors; dark: Colors }>;
};
const ORDER = ['paper', 'avocado', 'pomegranate', 'blood-orange', 'kiwi', 'fig', 'dragon-fruit', 'watermelon', 'beet', 'red-cabbage'];
const MODES = [false, true] as const;
const SETS = ORDER.flatMap((n) => MODES.flatMap((dark) => MODES.map((high) => [n, dark, high] as const)));

// ---- the golden stylesheet, read back into palettes --------------------------------------------------------------
const ATTRIBUTE = /\[(data-[a-z-]+)="paper"\]/.exec(CSS_TEXT)![1]!;
const camel = (k: string) => k.replace(/-([a-z])/g, (_m, c: string) => (c as string).toUpperCase());
/** The `--name: value;` pairs (studio names only, not the Material role copies) of one CSS block. */
function block(selector: string): Colors {
  const start = CSS_TEXT.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block ${selector}`);
  const body = CSS_TEXT.slice(start, CSS_TEXT.indexOf('\n}', start));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/^\s+--([a-z-]+): ([^;]+);$/gm)) if (!m[1]!.startsWith('md-sys-color-')) out[camel(m[1]!)] = m[2]!;
  return out as unknown as Colors;
}
const sel = (n: string, ...more: string[]) => `[${ATTRIBUTE}="${n}"]${more.join('')}`;

describe('BBT-8 token parity: every theme x light/dark x normal/high palette equals the seed app\'s golden files', () => {
  it('BBT-8 the golden files are real: ten themes in tokens.json and a block for each in themes.css, in order', () => {
    expect(Object.keys(GOLD.themes)).toEqual(ORDER);
    expect([...THEME_NAMES]).toEqual(ORDER);
    expect(ATTRIBUTE).toMatch(/^data-[a-z]+-theme$/);
    for (const n of ORDER) for (const tail of ['', '[data-mode="dark"]', '[data-contrast="more"]', '[data-contrast="more"][data-mode="dark"]']) expect(CSS_TEXT).toContain(`${sel(n)}${tail} {`);
  });

  it.each(ORDER.flatMap((n) => MODES.map((dark) => [n, dark] as const)))('BBT-8 %s dark=%s: paletteFor equals tokens.json (every colour role)', (n, dark) => {
    expect(paletteFor('web', dark, n as ThemeName)).toEqual(GOLD.themes[n]![dark ? 'dark' : 'light']);
  });

  it('BBT-8 tokens.json "color" (the default theme) equals paletteFor with no theme', () => {
    expect({ light: paletteFor('web', false), dark: paletteFor('web', true) }).toEqual(GOLD.color);
  });

  it.each(ORDER.flatMap((n) => MODES.map((dark) => [n, dark] as const)))('BBT-8 %s dark=%s: the normal set equals the stylesheet block', (n, dark) => {
    const b = block(dark ? sel(n, '[data-mode="dark"]') : (n === 'paper' ? `:root, ${sel(n)}` : sel(n)));
    expect(b).toEqual(paletteFor('web', dark, n as ThemeName));
  });

  it.each(ORDER.flatMap((n) => MODES.map((dark) => [n, dark] as const)))('BBT-8 %s dark=%s: the HIGH-CONTRAST set equals the stylesheet\'s data-contrast="more" block (every colour role)', (n, dark) => {
    const b = block(dark ? sel(n, '[data-contrast="more"]', '[data-mode="dark"]') : sel(n, '[data-contrast="more"]'));
    expect(b).toEqual(paletteFor('web', dark, n as ThemeName, true));
  });

  it.each(SETS)('BBT-8 %s dark=%s high=%s: ios, android and web give the same palette', (n, dark, high) => {
    const web = paletteFor('web', dark, n as ThemeName, high);
    expect(paletteFor('ios', dark, n as ThemeName, high)).toEqual(web);
    expect(paletteFor('android', dark, n as ThemeName, high)).toEqual(web);
  });

  it('BBT-8 the fruit fixture\'s page, fill, ink, muted and accent are the golden tokens\' bg, fill, ink, muted and accent for the nine fruits', () => {
    const F = FRUIT as unknown as Record<string, { light: Record<string, string>; dark: Record<string, string> }>;
    for (const n of ORDER.slice(1)) for (const mode of ['light', 'dark'] as const) {
      const g = GOLD.themes[n]![mode]; const j = F[n]![mode]!;
      expect({ n, mode, bg: g.bg, fill: g.fill, ink: g.ink, muted: g.muted, accent: g.accent }).toEqual({ n, mode, bg: j.page, fill: j.fill, ink: j.ink, muted: j.muted, accent: j.accent });
    }
  });

  it('BBT-8 every colour role of the golden is a #RRGGBB (or the one scrim rgba) and no role is missing or extra', () => {
    const keys = Object.keys(paletteFor('web', false)).sort();
    for (const n of ORDER) for (const mode of ['light', 'dark'] as const) {
      expect(Object.keys(GOLD.themes[n]![mode]).sort()).toEqual(keys);
      for (const [k, v] of Object.entries(GOLD.themes[n]![mode])) expect({ n, mode, k, ok: /^#[0-9A-F]{6}$/.test(v) || (k === 'scrim' && /^rgba\(/.test(v)) }).toEqual({ n, mode, k, ok: true });
    }
  });
});

describe('BBT-3 / BBT-16 the other token tables equal the golden', () => {
  it('space, radius, target and the Material role map equal tokens.json', () => {
    expect(GOLD.space).toEqual({ ...SPACE });
    expect(GOLD.radius).toEqual({ ...RADIUS, dialogIos: 14, dialogAndroid: 28 });
    expect(GOLD.target).toEqual({ min: MIN_TARGET, base: BASE_TARGET });
    expect(GOLD.roles).toEqual({ ...MATERIAL_ROLES });
  });

  it('the 11 named styles in both sets have the golden\'s sizes and leading, and the weight the golden\'s family names (SemiBold or Regular)', () => {
    for (const set of ['standard', 'easy'] as const) {
      expect(Object.keys(GOLD.type[set])).toEqual(Object.keys(TYPE[set]));
      for (const [name, g] of Object.entries(GOLD.type[set])) {
        const mine = TYPE[set][name as keyof typeof TYPE.standard];
        expect({ set, name, size: mine.fontSize, line: mine.lineHeight, weight: mine.weight })
          .toEqual({ set, name, size: g.fontSize, line: g.lineHeight, weight: /SemiBold$/.test(g.fontFamily) ? 'semibold' : 'regular' });
      }
    }
  });

  it('the golden\'s font weights are 400, 500 and 600 and its family names no bold', () => {
    expect(GOLD.font.weight).toEqual({ regular: 400, medium: 500, semibold: 600 });
    expect(GOLD.font.family).not.toMatch(/system/i);
  });
});

describe('BBT-3 themesCss with the seed app\'s options reproduces themes.css byte for byte', () => {
  const header = CSS_TEXT.slice(0, CSS_TEXT.indexOf('\n\n:root {'));
  const fontFamily = /--font-body: ([^;]+);/.exec(CSS_TEXT)![1]!;

  it('BBT-3 the options are enough: attribute + header + fontFamily give exactly the golden file', () => {
    const out = themesCss({ attribute: ATTRIBUTE, header, fontFamily });
    expect(out.length).toBe(CSS_TEXT.length);
    expect(out).toBe(CSS_TEXT);
  });

  it('BBT-3 with only the two options the spec names (attribute, header) the file differs only in the --font-body line', () => {
    const out = themesCss({ attribute: ATTRIBUTE, header });
    const strip = (s: string) => s.replace(/--font-body: [^;]+;/, '--font-body: X;');
    expect(strip(out)).toBe(strip(CSS_TEXT));
  });
});

describe('BBT-3 / BBT-16 portableTokens with the seed app\'s options reproduces tokens.json byte for byte', () => {
  const options = () => ({ description: GOLD.$description, fonts: { regular: GOLD.type.standard.body!.fontFamily, semibold: GOLD.type.standard.headline!.fontFamily }, font: { description: GOLD.font.family, rules: GOLD.font.rules } });

  it('BBT-16 everything but the description, the font words and the type table\'s font is already the golden (space, radius, target, colour, roles, themes)', () => {
    const t = portableTokens(options());
    for (const k of ['space', 'radius', 'target', 'color', 'roles', 'themes'] as const) expect({ k, v: t[k] }).toEqual({ k, v: GOLD[k] });
    expect(t.$description).toBe(GOLD.$description);
    expect(t.font).toEqual(GOLD.font);
    expect(Object.keys(t)).toEqual(Object.keys(GOLD));
  });

  it('BBT-3 / BBT-16 the whole file equals the golden byte for byte', () => {
    const out = JSON.stringify(portableTokens(options()), null, 2) + '\n';
    expect(out).toBe(TOKENS_TEXT);
  });
});
