// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SEM-7 to SEM-16 (docs/product/SPEC-SEMANTIC-TOKENS.md): the CSS, JSON and Figma generators, their committed goldens, and the motion
// recipes. Written first (red) by qa-tdd, 2026-12-03. Expected red reason: semantic.ts and the new tokensExtra exports do not exist.
// Goldens are docs/design/semantic.css, semantic-tokens.json and figma-variables.json; regenerate with  UPDATE_TOKENS=1 npx jest semantic
// (only after the tests above them are green). Nothing here may change tokens.json, themes.css or tests/fixtures.
import fs from 'fs';
import path from 'path';
import * as lib from '..';
import {
  cssEasing, figmaVariables, MOTION, MOTION_RECIPES, portableTokens, RADIUS, semanticCss, semanticFor, semanticTokens, SPACE, STATE, THEME_NAMES, themesCss, Z,
} from '..';
import * as extra from '../tokensExtra';
import { HEX, ROLES, type RoleName } from './semanticFixture';

const DIR = path.join(__dirname, '..', '..', '..', 'docs', 'design');
const read = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const cssFile = path.join(DIR, 'semantic.css');
const jsonFile = path.join(DIR, 'semantic-tokens.json');
const figmaFile = path.join(DIR, 'figma-variables.json');
const asJson = (o: unknown) => JSON.stringify(o, null, 2) + '\n';

describe('SEM-0 the new public names exist', () => {
  it('SEM-1 semantic.ts exports semanticFor, semanticCss, semanticTokens and figmaVariables through the index', () => {
    for (const n of ['semanticFor', 'semanticCss', 'semanticTokens', 'figmaVariables']) expect([n, typeof (lib as Record<string, unknown>)[n]]).toEqual([n, 'function']);
  });
});

describe('SEM-7 the existing goldens do not move', () => {
  it('SEM-7 tokens.json and themes.css still equal portableTokens() and themesCss() with no rewrite, and carry no semantic names', () => {
    expect(read(path.join(DIR, 'tokens.json'))).toBe(asJson(portableTokens()));
    expect(read(path.join(DIR, 'themes.css'))).toBe(themesCss());
    expect(themesCss()).not.toMatch(/--bb-|--x-/);
    expect(JSON.stringify(portableTokens())).not.toMatch(/semantic|primary-foreground/);
  });
});

/** Every `--name: value;` declared in a CSS text. */
const declared = (css: string) => [...css.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as const);

describe('SEM-8 semanticCss variable names', () => {
  it('SEM-8 with no options every variable starts --bb- (for example --bb-primary) and none is shared with themes.css', () => {
    const css = semanticCss();
    const names = declared(css).map(([n]) => n);
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((n) => !n.startsWith('--bb-'))).toEqual([]);
    expect(names).toContain('--bb-primary');
    expect(names).toContain('--bb-primary-foreground');
    const themes = new Set(declared(themesCss()).map(([n]) => n));
    expect(names.filter((n) => themes.has(n))).toEqual([]);
  });

  it('SEM-8 prefix "x" gives --x-primary and no --bb- names', () => {
    const names = declared(semanticCss({ prefix: 'x' })).map(([n]) => n);
    expect(names).toContain('--x-primary');
    expect(names.filter((n) => !n.startsWith('--x-'))).toEqual([]);
  });

  it('SEM-8 a prefix that is not lowercase letters, digits and hyphens falls back to bb; a valid one with digits and hyphens is kept', () => {
    for (const bad of ['Bad Prefix', 'UPPER', 'a_b', 'x;y', 'a:b']) {
      const names = declared(semanticCss({ prefix: bad })).map(([n]) => n);
      expect([bad, names.includes('--bb-primary'), names.every((n) => n.startsWith('--bb-'))]).toEqual([bad, true, true]);
    }
    expect(declared(semanticCss({ prefix: 'my-app2' })).map(([n]) => n)).toContain('--my-app2-primary');
  });
});

describe('SEM-9 semanticCss blocks', () => {
  let css = '';
  let blocks: { sel: string; body: string }[] = [];
  beforeAll(() => {
    css = semanticCss();
    blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));
  });
  const variant = (sel: string) =>
    sel.includes('[data-contrast="more"]') && sel.includes('[data-mode="dark"]') ? 'highDark'
      : sel.includes('[data-contrast="more"]') ? 'high'
        : sel.includes(':not([data-mode="light"])') ? 'darkMedia'
          : sel.includes('[data-mode="dark"]') ? 'darkAttr' : 'light';

  it('SEM-9 each of the 10 themes has 5 blocks, using the themes.css selector forms, with 43 role variables each', () => {
    for (const n of THEME_NAMES) {
      const mine = blocks.filter((b) => b.sel.includes(`[data-theme="${n}"]`));
      expect([n, mine.map((b) => variant(b.sel)).sort()]).toEqual([n, ['darkAttr', 'darkMedia', 'high', 'highDark', 'light']]);
      for (const b of mine) {
        const names = declared(b.body).map(([k]) => k).filter((k) => k.startsWith('--bb-'));
        expect([n, variant(b.sel), names.sort()]).toEqual([n, variant(b.sel), ROLES.map((r) => `--bb-${r}`).sort()]);
      }
    }
    expect(blocks.filter((b) => b.sel.includes('[data-theme='))).toHaveLength(50);
    expect((css.match(/@media \(prefers-color-scheme: dark\)/g) ?? []).length).toBe(10);
  });

  it('SEM-9 paper is also the :root default, and the dark media block excludes a forced light mode', () => {
    const paperLight = blocks.find((b) => b.sel.includes('[data-theme="paper"]') && variant(b.sel) === 'light');
    expect(paperLight?.sel).toMatch(/^:root,\s*\[data-theme="paper"\]$/);
    expect(blocks.find((b) => b.sel.includes('[data-theme="avocado"]') && variant(b.sel) === 'darkMedia')?.sel).toBe('[data-theme="avocado"]:not([data-mode="light"])');
  });

  it('SEM-9 the values in each block equal semanticFor for that theme, mode and contrast', () => {
    const want = { light: [false, false], darkMedia: [true, false], darkAttr: [true, false], high: [false, true], highDark: [true, true] } as const;
    const fails: string[] = [];
    for (const n of THEME_NAMES) {
      for (const b of blocks.filter((x) => x.sel.includes(`[data-theme="${n}"]`))) {
        const [dark, high] = want[variant(b.sel)];
        const m = semanticFor('web', dark, n, high) as Record<RoleName, string>;
        const got = Object.fromEntries(declared(b.body));
        for (const r of ROLES) if (got[`--bb-${r}`] !== m[r]) fails.push(`${n} ${variant(b.sel)} ${r}: ${got[`--bb-${r}`]} != ${m[r]}`);
      }
    }
    expect(fails).toEqual([]);
  });
});

describe('SEM-10 committed goldens equal their generators', () => {
  it('SEM-10 docs/design/semantic.css equals semanticCss()', () => {
    const want = semanticCss();
    if (process.env.UPDATE_TOKENS) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(cssFile, want); }
    expect(read(cssFile)).toBe(want);
  });

  it('SEM-10 docs/design/semantic-tokens.json equals semanticTokens()', () => {
    const want = asJson(semanticTokens());
    if (process.env.UPDATE_TOKENS) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(jsonFile, want); }
    expect(read(jsonFile)).toBe(want);
  });

  it('SEM-10 docs/design/figma-variables.json equals figmaVariables()', () => {
    const want = asJson(figmaVariables());
    if (process.env.UPDATE_TOKENS) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(figmaFile, want); }
    expect(read(figmaFile)).toBe(want);
  });

  it('SEM-10 each generator is deterministic, so a second UPDATE_TOKENS run writes 0 changed bytes', () => {
    expect(semanticCss()).toBe(semanticCss());
    expect(asJson(semanticTokens())).toBe(asJson(semanticTokens()));
    expect(asJson(figmaVariables())).toBe(asJson(figmaVariables()));
    expect(semanticCss().endsWith('\n')).toBe(true);
  });
});

describe('SEM-11 semantic-tokens.json content', () => {
  let t: Record<string, any> = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
  beforeAll(() => { t = semanticTokens() as Record<string, any>; }); // eslint-disable-line @typescript-eslint/no-explicit-any

  it('SEM-11 holds the role maps for 40 sets (10 themes x light, dark, and both high contrast)', () => {
    // Shape of the nesting is not fixed by the spec, so count every object that is a full 43-role map.
    const maps: Record<string, string>[] = [];
    const walk = (o: unknown) => {
      if (o && typeof o === 'object') {
        if ('primary-foreground' in o && 'background' in o) maps.push(o as Record<string, string>);
        else Object.values(o).forEach(walk);
      }
    };
    walk(t.roles);
    expect(maps).toHaveLength(40);
    for (const m of maps) expect(Object.keys(m).sort()).toEqual([...ROLES].sort());
    expect(Object.keys(t.roles)).toEqual([...THEME_NAMES]);
  });

  it('SEM-11 carries motion (with the 6 recipes), space, radius, target (min 48, base 44), z and state (disabledOpacity 0.4)', () => {
    expect(t.motion.duration).toEqual(MOTION.duration);
    expect(Object.keys(t.motion.recipes ?? {}).sort()).toEqual(['collapse', 'fade', 'press', 'sheet', 'slide', 'toast']);
    expect(t.space).toEqual(SPACE);
    expect(t.radius).toMatchObject(RADIUS);
    expect(t.target.base).toBe(44);
    expect(t.target.min).toBe(48);
    expect(t.z).toEqual(Z);
    expect(t.state.disabledOpacity).toBe(0.4);
    expect(t.state).toEqual(STATE);
  });
});

type FigmaPayload = ReturnType<typeof figmaVariables> & Record<string, any[]>; // eslint-disable-line @typescript-eslint/no-explicit-any
const MODE_NAMES = ['Light', 'Dark', 'Light high contrast', 'Dark high contrast'];
const MODE_SET = { Light: [false, false], Dark: [true, false], 'Light high contrast': [false, true], 'Dark high contrast': [true, true] } as const;

describe('SEM-12 Figma collections', () => {
  let f = {} as FigmaPayload;
  beforeAll(() => { f = figmaVariables() as FigmaPayload; });

  it('SEM-12 there are 11 collections: 10 themes plus a single-mode Foundation', () => {
    expect(f.variableCollections).toHaveLength(11);
    // ASSUMED: a theme collection is named by its theme name.
    expect(f.variableCollections.map((c) => c.name).sort()).toEqual([...THEME_NAMES, 'Foundation'].sort());
  });

  it('SEM-12 each theme has 4 modes named Light, Dark, Light high contrast, Dark high contrast; Foundation has 1', () => {
    for (const c of f.variableCollections) {
      const modes = f.variableModes.filter((m) => m.variableCollectionId === c.id);
      if (c.name === 'Foundation') expect(modes).toHaveLength(1);
      else expect([c.name, modes.map((m) => m.name)]).toEqual([c.name, MODE_NAMES]);
    }
  });

  it('SEM-12 each theme has 43 COLOR variables with identical names ("color/primary", "color/primary-foreground", ...)', () => {
    const want = ROLES.map((r) => `color/${r}`).sort();
    for (const c of f.variableCollections.filter((x) => x.name !== 'Foundation')) {
      const vars = f.variables.filter((v) => v.variableCollectionId === c.id);
      expect([c.name, vars.every((v) => v.resolvedType === 'COLOR')]).toEqual([c.name, true]);
      expect([c.name, vars.map((v) => v.name).sort()]).toEqual([c.name, want]);
    }
  });
});

describe('SEM-13 Figma ids and references', () => {
  let a = {} as FigmaPayload;
  let b = {} as FigmaPayload;
  beforeAll(() => { a = figmaVariables() as FigmaPayload; b = figmaVariables() as FigmaPayload; });

  it('SEM-13 two calls give identical payloads and ids', () => {
    expect(a).toEqual(b);
  });

  it('SEM-13 variable ids are unique and shaped bb:<collection>:<name>; collection and mode ids are unique too', () => {
    const colName = new Map(a.variableCollections.map((c) => [c.id, c.name]));
    const ids = a.variables.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const v of a.variables) expect(v.id).toBe(`bb:${colName.get(v.variableCollectionId)}:${v.name}`);
    const all = [...a.variableCollections.map((c) => c.id), ...a.variableModes.map((m) => m.id), ...ids];
    expect(new Set(all).size).toBe(all.length);
  });

  it('SEM-13 every variableModeValues entry points to an existing variable and a mode of that variable\'s collection; 43 x 4 x 10 colour values', () => {
    const vars = new Map(a.variables.map((v) => [v.id, v]));
    const modes = new Map(a.variableModes.map((m) => [m.id, m]));
    const bad: string[] = [];
    for (const e of a.variableModeValues) {
      const v = vars.get(e.variableId);
      const m = modes.get(e.modeId);
      if (!v || !m || m.variableCollectionId !== v.variableCollectionId) bad.push(`${e.variableId} / ${e.modeId}`);
    }
    expect(bad).toEqual([]);
    const colour = a.variableModeValues.filter((e) => vars.get(e.variableId)?.resolvedType === 'COLOR');
    expect(colour).toHaveLength(43 * 4 * 10);
  });
});

describe('SEM-14 Figma colour channels', () => {
  const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

  it('SEM-14 round(byte/255, 6 places) round-trips to the same byte for all 256 values', () => {
    const bad: number[] = [];
    for (let byte = 0; byte < 256; byte++) if (Math.round(r6(byte / 255) * 255) !== byte) bad.push(byte);
    expect(bad).toEqual([]);
  });

  it('SEM-14 every colour value in the payload is the 6-place channel of the role colour; opaque colours have a 1', () => {
    const f = figmaVariables() as FigmaPayload;
    const modeById = new Map(f.variableModes.map((m) => [m.id, m]));
    const varById = new Map(f.variables.map((v) => [v.id, v]));
    const colName = new Map(f.variableCollections.map((c) => [c.id, c.name]));
    const bad: string[] = [];
    let seen = 0;
    for (const e of f.variableModeValues) {
      const v = varById.get(e.variableId);
      if (!v || v.resolvedType !== 'COLOR') continue;
      const role = v.name.replace(/^color\//, '') as RoleName;
      if (role === 'overlay') continue;
      const [dark, high] = MODE_SET[modeById.get(e.modeId)!.name as keyof typeof MODE_SET];
      const hex = (semanticFor('web', dark, colName.get(v.variableCollectionId) as never, high) as Record<RoleName, string>)[role];
      expect(hex).toMatch(HEX);
      const want = { r: r6(parseInt(hex.slice(1, 3), 16) / 255), g: r6(parseInt(hex.slice(3, 5), 16) / 255), b: r6(parseInt(hex.slice(5, 7), 16) / 255), a: 1 };
      seen++;
      if (JSON.stringify(e.value) !== JSON.stringify(want)) bad.push(`${v.id} ${modeById.get(e.modeId)!.name}`);
    }
    expect(seen).toBe(42 * 4 * 10);
    expect(bad).toEqual([]);
  });

  it('SEM-14 overlay is {r:0,g:0,b:0,a:0.45} in every theme and mode', () => {
    const f = figmaVariables() as FigmaPayload;
    const overlays = f.variables.filter((v) => v.name === 'color/overlay');
    expect(overlays).toHaveLength(10);
    for (const v of overlays) {
      const vals = f.variableModeValues.filter((e) => e.variableId === v.id);
      expect(vals).toHaveLength(4);
      for (const e of vals) expect(e.value).toEqual({ r: 0, g: 0, b: 0, a: 0.45 });
    }
  });
});

describe('SEM-15 Foundation collection', () => {
  let f = {} as FigmaPayload;
  let foundation: { id: string } | undefined;
  let vars: FigmaPayload['variables'] = [];
  beforeAll(() => {
    f = figmaVariables() as FigmaPayload;
    foundation = f.variableCollections.find((c) => c.name === 'Foundation');
    vars = f.variables.filter((v) => v.variableCollectionId === foundation?.id);
  });
  const value = (v: { id: string }) => f.variableModeValues.find((e) => e.variableId === v.id)?.value;
  // ASSUMED names: space/<k>, motion/duration/<k>, motion/easing/<k>, z/<k>, state/<k>.
  const under = (p: string) => vars.filter((v) => v.name.startsWith(p));

  it('SEM-15 the numbers are FLOAT: space 6, motion duration 0, 120, 150, 200, 320, z 8, state 5', () => {
    expect(foundation).toBeDefined();
    expect(under('space/')).toHaveLength(6);
    expect(under('z/')).toHaveLength(8);
    expect(under('state/')).toHaveLength(5);
    expect(under('motion/duration/').map(value).sort((x, y) => (x as number) - (y as number))).toEqual([0, 120, 150, 200, 320]);
    for (const v of [...under('space/'), ...under('z/'), ...under('state/'), ...under('motion/duration/')]) expect([v.name, v.resolvedType]).toEqual([v.name, 'FLOAT']);
    expect(value(under('state/').find((v) => v.name === 'state/disabledOpacity')!)).toBe(0.4);
  });

  it('SEM-15 easing is a STRING: standard is "cubic-bezier(0.2, 0, 0, 1)"', () => {
    const std = vars.find((v) => /^motion\/easing\/standard$/.test(v.name));
    expect(std?.resolvedType).toBe('STRING');
    expect(std && value(std)).toBe('cubic-bezier(0.2, 0, 0, 1)');
  });

  it('SEM-15 Foundation values are single-mode: exactly one value per variable', () => {
    for (const v of vars) expect([v.name, f.variableModeValues.filter((e) => e.variableId === v.id).length]).toEqual([v.name, 1]);
  });
});

describe('SEM-16 motion recipes', () => {
  const EXPECTED = {
    press: ['fast', 'standard', ['opacity', 'transform']],
    fade: ['base', 'standard', ['opacity']],
    slide: ['base', 'decelerate', ['transform']],
    sheet: ['slow', 'decelerate', ['transform']],
    toast: ['base', 'decelerate', ['opacity', 'transform']],
    collapse: ['base', 'standard', ['height', 'opacity']],
  } as const;

  it('SEM-16 MOTION_RECIPES has the 6 keys, each duration kind and easing name exists in MOTION', () => {
    const r = MOTION_RECIPES as unknown as Record<string, { duration: string; easing: string; properties: string[] }>;
    expect(Object.keys(r).sort()).toEqual(Object.keys(EXPECTED).sort());
    for (const [k, [d, e, p]] of Object.entries(EXPECTED)) {
      expect([k, r[k]!.duration, r[k]!.easing, [...r[k]!.properties].sort()]).toEqual([k, d, e, p]);
      expect(Object.keys(MOTION.duration)).toContain(r[k]!.duration);
      expect(Object.keys(MOTION.easing)).toContain(r[k]!.easing);
    }
  });

  it('SEM-16 cssEasing gives cubic-bezier strings; an unknown name, including an inherited one, is standard', () => {
    expect(cssEasing('standard')).toBe('cubic-bezier(0.2, 0, 0, 1)');
    expect(cssEasing('decelerate')).toBe('cubic-bezier(0, 0, 0, 1)');
    expect(cssEasing('accelerate')).toBe('cubic-bezier(0.3, 0, 1, 1)');
    for (const bad of ['nope', '', 'toString', '__proto__', 'constructor']) expect([bad, cssEasing(bad as never)]).toEqual([bad, cssEasing('standard')]);
  });

  it('SEM-16 both are exported from tokensExtra and from the index (the same objects)', () => {
    expect(extra.MOTION_RECIPES).toBeDefined();
    expect(typeof extra.cssEasing).toBe('function');
    expect(lib.MOTION_RECIPES).toBe(extra.MOTION_RECIPES);
    expect(lib.cssEasing).toBe(extra.cssEasing);
  });
});
