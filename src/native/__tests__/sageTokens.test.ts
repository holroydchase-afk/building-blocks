// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SAGE-1 to SAGE-9 (docs/product/SPEC-SAGE-TOKENS.md): a ready Sage look (white page, sage green) with a dark mode, and
// `paletteCss`, one web stylesheet of every semantic colour role plus type, space, radius, target and focus tokens for any
// custom palette, following the device's light or dark setting with a `data-mode` override. Written red first.
// Golden: docs/design/sage.css; regenerate with  UPDATE_TOKENS=1 npx jest sageTokens  (only after the tests above it are green).
import fs from 'fs';
import path from 'path';
import * as lib from '..';
import {
  contrast, extrasFrom, FOCUS, paletteCss, paletteFromCustom, RADIUS, resolvePalette, ROLE_NAMES, SAGE_PALETTE, semanticFrom, SPACE, TEXT_STYLES, TYPE,
  type ColorPalette, type RoleName,
} from '..';

const ROOT = path.resolve(__dirname, '../../..');
const cssFile = path.join(ROOT, 'docs/design/sage.css');

/** The four looks a custom palette gives: light, dark, and the high-contrast set of each. */
const LOOKS = [
  { name: 'light', dark: false, high: false },
  { name: 'dark', dark: true, high: false },
  { name: 'light high contrast', dark: false, high: true },
  { name: 'dark high contrast', dark: true, high: true },
] as const;

function rolesOf(p: ColorPalette, dark: boolean, high: boolean): Record<RoleName, string> {
  const c = paletteFromCustom(p, dark, high);
  return semanticFrom(c, extrasFrom(c, paletteFromCustom(p, !dark, high), dark));
}

/** Text (and text-like icons) on the backgrounds they sit on: WCAG 2.2 AA 1.4.3 asks 4.5:1. */
const TEXT_PAIRS: [RoleName, RoleName[]][] = [
  ['foreground', ['background', 'card', 'popover', 'secondary', 'muted', 'accent', 'raised']],
  ['card-foreground', ['card']],
  ['popover-foreground', ['popover']],
  ['secondary-foreground', ['secondary']],
  ['accent-foreground', ['accent']],
  ['muted-foreground', ['background', 'card', 'muted', 'accent']],
  ['primary', ['background', 'card']],
  ['primary-foreground', ['primary']],
  ['destructive-foreground', ['destructive']],
  ['destructive-text', ['background', 'card', 'destructive-soft']],
  ['success-foreground', ['success']],
  ['success-text', ['background', 'card', 'success-soft']],
  ['warning-foreground', ['warning']],
  ['warning-text', ['background', 'warning-soft']],
  ['info-foreground', ['info']],
  ['info-text', ['background', 'info-soft']],
  ['inverse-foreground', ['inverse']],
  ['placeholder', ['background', 'card']],
];
/** Parts that are not words but must be seen (focus ring, field edge, switch track): 1.4.11 asks 3:1. */
const UI_PAIRS: [RoleName, RoleName[]][] = [
  ['ring', ['background', 'card']],
  ['border-strong', ['background', 'card']],
  ['input', ['background', 'card']],
  ['track', ['background']],
  ['track-on', ['background']],
];

describe('SAGE-1 the Sage look is a complete palette', () => {
  it('SAGE-1 is exported, resolves as a palette with both modes and every role, and is frozen data', () => {
    expect(lib.SAGE_PALETTE).toBe(SAGE_PALETTE);
    expect(resolvePalette(SAGE_PALETTE)).toEqual(SAGE_PALETTE);
    expect(Object.isFrozen(SAGE_PALETTE)).toBe(true);
    expect(Object.isFrozen(SAGE_PALETTE.light)).toBe(true);
    expect(Object.isFrozen(SAGE_PALETTE.dark)).toBe(true);
  });

  it('SAGE-1 light is a white page with sage words and edges; dark is a dark green page', () => {
    expect(SAGE_PALETTE.light.bg).toBe('#FFFFFF');
    expect(SAGE_PALETTE.light.tabLine).toBe('#5B7F6A');
    const lumDark = contrast(SAGE_PALETTE.dark.bg, '#000000');
    expect(lumDark).toBeLessThan(1.5);
    for (const look of [SAGE_PALETTE.light, SAGE_PALETTE.dark]) for (const v of Object.values(look)) expect(v).toMatch(/^#[0-9A-F]{6}$|^rgba\(/);
  });
});

describe('SAGE-2 every text pair meets WCAG 2.2 AA (4.5:1) in all four looks', () => {
  for (const look of LOOKS) {
    for (const [fg, bgs] of TEXT_PAIRS) {
      for (const bg of bgs) {
        it(`SAGE-2 ${look.name}: ${fg} on ${bg} is 4.5:1 or more`, () => {
          const r = rolesOf(SAGE_PALETTE, look.dark, look.high);
          expect(contrast(r[fg], r[bg])).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  }
});

describe('SAGE-3 body and secondary words reach 7:1 (the look\'s own stronger bar)', () => {
  for (const look of LOOKS) {
    it(`SAGE-3 ${look.name}: foreground and muted-foreground are 7:1 on background, card, muted and accent; primary-foreground is 7:1 on primary`, () => {
      const r = rolesOf(SAGE_PALETTE, look.dark, look.high);
      for (const fg of ['foreground', 'muted-foreground'] as const) for (const bg of ['background', 'card', 'muted', 'accent'] as const) expect(contrast(r[fg], r[bg])).toBeGreaterThanOrEqual(7);
      expect(contrast(r['primary-foreground'], r.primary)).toBeGreaterThanOrEqual(7);
    });
  }
});

describe('SAGE-4 focus rings, edges and tracks reach 3:1 (WCAG 2.2 1.4.11, 2.4.13)', () => {
  for (const look of LOOKS) {
    for (const [fg, bgs] of UI_PAIRS) {
      for (const bg of bgs) {
        it(`SAGE-4 ${look.name}: ${fg} against ${bg} is 3:1 or more`, () => {
          const r = rolesOf(SAGE_PALETTE, look.dark, look.high);
          expect(contrast(r[fg], r[bg])).toBeGreaterThanOrEqual(3);
        });
      }
    }
  }
  it('SAGE-4 the focus ring is at least 2px wide (2.4.13 focus appearance)', () => {
    expect(FOCUS.width).toBeGreaterThanOrEqual(2);
  });
});

describe('SAGE-5 paletteCss writes every role, light and dark', () => {
  const css = () => paletteCss(SAGE_PALETTE);
  /** The declarations inside the first block whose selector is exactly `sel`. */
  const block = (text: string, sel: string): Record<string, string> => {
    const i = text.indexOf(`${sel} {`);
    expect(i).toBeGreaterThanOrEqual(0);
    const body = text.slice(i + sel.length + 2, text.indexOf('}', i));
    return Object.fromEntries([...body.matchAll(/(--[a-z0-9-]+|color-scheme):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
  };

  it('SAGE-5 :root holds every light role as --bb-<role>, and color-scheme light', () => {
    const root = block(css(), ':root');
    const light = rolesOf(SAGE_PALETTE, false, false);
    for (const r of ROLE_NAMES) expect(root[`--bb-${r}`]).toBe(light[r]);
    expect(root['color-scheme']).toBe('light');
  });

  it('SAGE-5 the device dark setting gives every dark role, unless data-mode="light" is set', () => {
    const text = css();
    expect(text).toContain('@media (prefers-color-scheme: dark) {\n  :root:not([data-mode="light"]) {');
    const dark = block(text, '  :root:not([data-mode="light"])');
    const want = rolesOf(SAGE_PALETTE, true, false);
    for (const r of ROLE_NAMES) expect(dark[`--bb-${r}`]).toBe(want[r]);
    expect(dark['color-scheme']).toBe('dark');
  });

  it('SAGE-5 data-mode="dark" forces dark whatever the device says', () => {
    const forced = block(css(), ':root[data-mode="dark"]');
    const want = rolesOf(SAGE_PALETTE, true, false);
    for (const r of ROLE_NAMES) expect(forced[`--bb-${r}`]).toBe(want[r]);
    expect(forced['color-scheme']).toBe('dark');
  });

  it('SAGE-5 data-contrast="more" gives the high-contrast set in light and dark', () => {
    const text = css();
    const hl = block(text, ':root[data-contrast="more"]');
    const hd = block(text, ':root[data-contrast="more"][data-mode="dark"]');
    const wl = rolesOf(SAGE_PALETTE, false, true);
    const wd = rolesOf(SAGE_PALETTE, true, true);
    for (const r of ROLE_NAMES) { expect(hl[`--bb-${r}`]).toBe(wl[r]); expect(hd[`--bb-${r}`]).toBe(wd[r]); }
    expect(text).toContain('@media (prefers-color-scheme: dark) {\n  :root[data-contrast="more"]:not([data-mode="light"]) {');
  });
});

describe('SAGE-6 paletteCss writes the non-colour tokens once', () => {
  it('SAGE-6 type, space, radius, target and focus are variables on :root', () => {
    const text = paletteCss(SAGE_PALETTE);
    for (const n of TEXT_STYLES) {
      expect(text).toContain(`--bb-text-${n.replace(/[A-Z0-9]+/g, (m) => `-${m.toLowerCase()}`)}-size: ${TYPE.standard[n].fontSize}px;`);
      expect(text).toContain(`--bb-text-${n.replace(/[A-Z0-9]+/g, (m) => `-${m.toLowerCase()}`)}-leading: ${TYPE.standard[n].lineHeight}px;`);
    }
    for (const [k, v] of Object.entries(SPACE)) expect(text).toContain(`--bb-space-${k}: ${v}px;`);
    for (const [k, v] of Object.entries(RADIUS)) expect(text).toContain(`--bb-radius-${k}: ${v}px;`);
    expect(text).toContain(`--bb-focus-width: ${FOCUS.width}px;`);
    expect(text).toContain(`--bb-focus-offset: ${FOCUS.offset}px;`);
    expect(text).toContain('--bb-target-min: 48px;');
    expect(text).toMatch(/--bb-font-body: [^;]+;/);
    expect(text.match(/--bb-space-md:/g)).toHaveLength(1);
  });

  it('SAGE-6 no text style is under 11px and body is 16px or more', () => {
    for (const n of TEXT_STYLES) expect(TYPE.standard[n].fontSize).toBeGreaterThanOrEqual(11);
    expect(TYPE.standard.body.fontSize).toBeGreaterThanOrEqual(16);
  });
});

describe('SAGE-7 paletteCss options', () => {
  it('SAGE-7 a prefix renames every variable; a bad prefix falls back to bb', () => {
    const t = paletteCss(SAGE_PALETTE, { prefix: 'mml' });
    expect(t).toContain('--mml-background: #FFFFFF;');
    expect(t).not.toContain('--bb-');
    expect(paletteCss(SAGE_PALETTE, { prefix: 'Bad Prefix;}' })).toContain('--bb-background:');
  });

  it('SAGE-7 a selector option scopes the sheet (default :root)', () => {
    const t = paletteCss(SAGE_PALETTE, { selector: '.app' });
    expect(t).toContain('.app {');
    expect(t).toContain('.app[data-mode="dark"] {');
    expect(t).toContain('  .app:not([data-mode="light"]) {');
    expect(t).not.toContain(':root');
  });

  it('SAGE-7 an unsafe selector or font falls back to the default', () => {
    expect(paletteCss(SAGE_PALETTE, { selector: '} body { color: red' })).toContain(':root {');
    const t = paletteCss(SAGE_PALETTE, { fontFamily: 'x; } body { color: red' });
    expect(t).not.toContain('color: red');
  });

  it('SAGE-7 any palette works, not only Sage, and the output is deterministic and ends with a newline', () => {
    const t = paletteCss(lib.MONO_PALETTE);
    expect(t).toContain(`--bb-background: ${lib.MONO_PALETTE.light.bg};`);
    expect(paletteCss(SAGE_PALETTE)).toBe(paletteCss(SAGE_PALETTE));
    expect(t.endsWith('\n')).toBe(true);
  });

  it('SAGE-7 a palette that does not resolve throws a plain error', () => {
    expect(() => paletteCss({ light: {}, dark: {} } as unknown as ColorPalette)).toThrow('paletteCss needs a palette with light and dark and every colour role');
  });
});

describe('SAGE-8 the committed sheet equals the generator and is a package export', () => {
  it('SAGE-8 docs/design/sage.css equals paletteCss(SAGE_PALETTE, { header })', () => {
    const want = paletteCss(SAGE_PALETTE, { header: lib.SAGE_CSS_HEADER });
    if (process.env.UPDATE_TOKENS) fs.writeFileSync(cssFile, want);
    expect(fs.readFileSync(cssFile, 'utf8')).toBe(want);
  });

  it('SAGE-8 package.json exports ./sage.css', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
    expect(pkg.exports['./sage.css']).toBe('./docs/design/sage.css');
  });
});

describe('SAGE-9 palettes.ts stays pure data', () => {
  it('SAGE-9 imports nothing from React or React Native', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/native/palettes.ts'), 'utf8');
    expect(src).not.toMatch(/from ['"]react(-native)?['"]/);
  });
});

// Added after the build (qa-tdd post-build review): SAGE-5 checks each block's contents, but not which block wins when
// several match. This resolves the cascade the way a browser does (specificity, then source order) for every mix of the
// device setting, data-mode and data-contrast, and every selector form the selector option allows.
describe('SAGE-5 the cascade gives the right look for every device setting, data-mode and data-contrast', () => {
  type Rule = { sel: string; darkMedia: boolean; decls: Record<string, string> };
  /** The rules of a sheet paletteCss writes: top-level blocks and blocks inside @media (prefers-color-scheme: dark). */
  const rulesOf = (text: string): Rule[] => {
    const rules: Rule[] = [];
    const re = /(@media \(prefers-color-scheme: dark\) \{\s*)?([^{}@]+?)\s*\{([^{}]*)\}/g;
    for (const m of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(re)) {
      const decls = Object.fromEntries([...m[3]!.matchAll(/(--[a-z0-9-]+|color-scheme):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()]));
      rules.push({ sel: m[2]!.trim(), darkMedia: !!m[1], decls });
    }
    return rules;
  };
  type State = { deviceDark: boolean; mode?: 'light' | 'dark' | 'auto'; contrast?: 'more' };
  /** Does the compound selector match the element that `base` names, given its data attributes? Returns its specificity. */
  const match = (sel: string, base: string, st: State): [number, number, number] | null => {
    if (!sel.startsWith(base)) return null;
    let rest = sel.slice(base.length);
    const attrs: Record<string, string | undefined> = { 'data-mode': st.mode, 'data-contrast': st.contrast };
    const spec: [number, number, number] = base.startsWith('#') ? [1, 0, 0] : base.startsWith('.') || base === ':root' ? [0, 1, 0] : [0, 0, 1];
    while (rest) {
      const a = /^\[([a-z-]+)="([^"]*)"\]/.exec(rest);
      const n = /^:not\(\[([a-z-]+)="([^"]*)"\]\)/.exec(rest);
      if (a) { if (attrs[a[1]!] !== a[2]) return null; spec[1]++; rest = rest.slice(a[0].length); continue; }
      if (n) { if (attrs[n[1]!] === n[2]) return null; spec[1]++; rest = rest.slice(n[0].length); continue; }
      return null;
    }
    return spec;
  };
  const cmp = (a: [number, number, number], b: [number, number, number]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  /** The value each variable takes on the element: the matching declaration with the highest specificity, later wins ties. */
  const resolve = (rules: Rule[], base: string, st: State): Record<string, string> => {
    const won: Record<string, { spec: [number, number, number]; v: string }> = {};
    for (const r of rules) {
      if (r.darkMedia && !st.deviceDark) continue;
      const spec = match(r.sel, base, st);
      if (!spec) continue;
      for (const [k, v] of Object.entries(r.decls)) if (!won[k] || cmp(spec, won[k]!.spec) >= 0) won[k] = { spec, v };
    }
    return Object.fromEntries(Object.entries(won).map(([k, w]) => [k, w.v]));
  };

  const STATES: State[] = [];
  for (const deviceDark of [false, true]) for (const mode of [undefined, 'light', 'dark', 'auto'] as const) for (const contrast of [undefined, 'more'] as const) STATES.push({ deviceDark, mode, contrast });
  /** What a person should see: data-mode="light" or "dark" wins over the device; anything else follows the device. */
  const want = (st: State) => ({ dark: st.mode === 'dark' || (st.mode !== 'light' && st.deviceDark), high: st.contrast === 'more' });
  const label = (st: State) => `device ${st.deviceDark ? 'dark' : 'light'}, data-mode=${st.mode ?? 'none'}, data-contrast=${st.contrast ?? 'none'}`;

  for (const selector of [':root', '.app', '#shell', 'main']) {
    for (const st of STATES) {
      it(`SAGE-5 ${selector}: ${label(st)} gives every role of the right look and color-scheme`, () => {
        const text = paletteCss(SAGE_PALETTE, selector === ':root' ? {} : { selector });
        const got = resolve(rulesOf(text), selector, st);
        const w = want(st);
        const roles = rolesOf(SAGE_PALETTE, w.dark, w.high);
        for (const r of ROLE_NAMES) expect([r, got[`--bb-${r}`]]).toEqual([r, roles[r]]);
        expect(got['color-scheme']).toBe(w.dark ? 'dark' : 'light');
        expect(got['--bb-space-md']).toBe(`${SPACE.md}px`);
      });
    }
  }
});

// BUG-1 (qa-tdd post-build): the font check allows quotes but not that they pair. `"Inter` passes it, and the unclosed
// string runs to the end of the line, so a browser drops --bb-font-body and the declaration after it (the first text size).
describe('SAGE-7 a font with an unclosed quote is unsafe and falls back', () => {
  for (const fontFamily of ['"Inter', "'Inter", 'Inter", sans-serif', '"Inter", \'Helvetica']) {
    it(`SAGE-7 fontFamily ${fontFamily} falls back to the default stack, so every variable survives`, () => {
      const t = paletteCss(SAGE_PALETTE, { fontFamily });
      expect(t).toBe(paletteCss(SAGE_PALETTE));
    });
  }
  it('SAGE-7 a font with paired quotes is kept', () => {
    expect(paletteCss(SAGE_PALETTE, { fontFamily: '"Inter Tight", \'Helvetica Neue\', sans-serif' })).toContain('--bb-font-body: "Inter Tight", \'Helvetica Neue\', sans-serif;');
  });
  it('SAGE-7 a blank font falls back to the default stack', () => {
    expect(paletteCss(SAGE_PALETTE, { fontFamily: '   ' })).toBe(paletteCss(SAGE_PALETTE));
  });
});
