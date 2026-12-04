// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Semantic roles (docs/product/SPEC-SEMANTIC-TOKENS.md): surface and foreground names such as `primary` and `primary-foreground`
// over the existing palettes. No new colours: every role is one entry in SEMANTIC_ROLES. CSS, JSON and Figma output are all
// generated from that one table. Pure data and pure functions: no React, no React Native.
import { BASE_TARGET, contrast, MIN_TARGET, mix, paletteFor, RADIUS, SPACE, THEME_NAMES, TYPE, type Colors, type OS, type ThemeName } from './tokens';
import { cssEasing, MOTION, MOTION_RECIPES, paletteExtrasFor, STATE, Z, type Extras } from './tokensExtra';

export const ROLE_NAMES = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'inverse', 'inverse-foreground',
  'destructive-soft', 'destructive-text',
  'success', 'success-foreground', 'success-soft', 'success-text',
  'warning', 'warning-foreground', 'warning-soft', 'warning-text',
  'info', 'info-foreground', 'info-soft', 'info-text',
  'border', 'border-strong', 'input', 'ring', 'track', 'track-on',
  'disabled', 'disabled-foreground', 'placeholder', 'overlay', 'raised',
] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

/** The least step (0.01) of `from` toward `to` that reaches `ratio` against every colour in `against` (the same rule as paletteExtrasFor). */
function reach(from: string, to: string, against: string[], ratio: number): string {
  for (let t = 0; t <= 1.0001; t += 0.01) {
    const c = mix(from, to, Math.min(t, 1));
    if (against.every((a) => contrast(c, a) >= ratio)) return c;
  }
  return to;
}

type Pick2 = (c: Colors, x: Extras) => string;

/** The one mapping table: each role is read from the palette (`c`) or the extras (`x`). */
export const SEMANTIC_ROLES: Record<RoleName, Pick2> = {
  background: (c) => c.bg, foreground: (c) => c.ink,
  card: (c) => c.surface, 'card-foreground': (c) => c.ink,
  popover: (_c, x) => x.overlay, 'popover-foreground': (c) => c.ink,
  primary: (c) => c.accent, 'primary-foreground': (c) => c.accentInk,
  secondary: (c) => c.fill, 'secondary-foreground': (c) => c.ink,
  muted: (c) => c.fill, 'muted-foreground': (c) => c.muted,
  accent: (_c, x) => x.selectedFill, 'accent-foreground': (c) => c.ink,
  destructive: (c) => c.danger, 'destructive-foreground': (c) => c.onDanger,
  inverse: (_c, x) => x.inverseSurface, 'inverse-foreground': (_c, x) => x.inverseInk,
  'destructive-soft': (_c, x) => x.dangerSoft, 'destructive-text': (c) => c.dangerText,
  success: (c) => c.safe, 'success-foreground': (c) => c.onDanger, 'success-soft': (c) => c.safeSoft, 'success-text': (c) => c.safe,
  warning: (_c, x) => x.warning, 'warning-foreground': (_c, x) => x.onWarning, 'warning-soft': (_c, x) => x.warningSoft, 'warning-text': (_c, x) => x.warningText,
  info: (_c, x) => x.info, 'info-foreground': (_c, x) => x.onInfo, 'info-soft': (_c, x) => x.infoSoft, 'info-text': (_c, x) => x.infoText,
  border: (c) => c.line, 'border-strong': (_c, x) => x.edge, input: (_c, x) => x.edge, ring: (_c, x) => x.focusRing,
  track: (_c, x) => x.track, 'track-on': (_c, x) => x.trackOn,
  disabled: (_c, x) => x.disabledFill, // derived: disabledInk is 3:1 on the page but not on the disabled fill, so ease it toward ink until it is 3:1 on both
  'disabled-foreground': (c, x) => reach(x.disabledInk, c.ink, [x.disabledFill, c.bg], 3), placeholder: (_c, x) => x.placeholder,
  overlay: (c) => c.scrim, raised: (_c, x) => x.raised,
};

/** The 43 roles for one theme, mode and contrast set. Same on every OS. An unknown theme gives Paper. */
export function semanticFor(os: OS, dark: boolean, theme: ThemeName = 'paper', high = false): Record<RoleName, string> {
  return semanticFrom(paletteFor(os, dark, theme, high), paletteExtrasFor(os, dark, theme, high));
}

/** The semantic roles over any colours and their extras (ThemeProvider's `palette` prop uses it over a custom palette). */
export function semanticFrom(c: Colors, x: Extras): Record<RoleName, string> {
  return Object.fromEntries(ROLE_NAMES.map((r) => [r, SEMANTIC_ROLES[r](c, x)])) as Record<RoleName, string>;
}

export interface SemanticCssOptions {
  /** Variable prefix: lowercase letters, digits and hyphens (default "bb", so `--bb-primary`). Anything else falls back to "bb". */
  prefix?: string;
}

/** Role variables for every theme, in the same selector forms as themes.css. Written to docs/design/semantic.css. */
export function semanticCss(o: SemanticCssOptions = {}): string {
  const prefix = typeof o.prefix === 'string' && /^[a-z0-9-]+$/.test(o.prefix) ? o.prefix : 'bb';
  const vars = (dark: boolean, high: boolean, n: ThemeName, indent: string) => {
    const m = semanticFor('web', dark, n, high);
    return ROLE_NAMES.map((r) => `${indent}--${prefix}-${r}: ${m[r]};`).join('\n');
  };
  const note = `  /* Semantic roles, generated from src/native/semantic.ts (UPDATE_TOKENS=1 npx jest semantic). Do not edit by hand.\n     Use var(--${prefix}-primary) with var(--${prefix}-primary-foreground). Select a theme with data-theme on html,\n     force a mode with data-mode, and ask for the high-contrast set with data-contrast="more". */\n`;
  const out: string[] = [];
  THEME_NAMES.forEach((n: ThemeName, i) => {
    const sel = `[data-theme="${n}"]`;
    const root = n === 'paper' ? `:root, ${sel}` : sel;
    const darkSel = n === 'paper' ? `:root:not([data-mode="light"]), ${sel}:not([data-mode="light"])` : `${sel}:not([data-mode="light"])`;
    out.push(`${root} {\n${i === 0 ? note : ''}${vars(false, false, n, '  ')}\n}`);
    out.push(`@media (prefers-color-scheme: dark) {\n  ${darkSel} {\n${vars(true, false, n, '    ')}\n  }\n}`);
    out.push(`${sel}[data-mode="dark"] {\n${vars(true, false, n, '  ')}\n}`);
    out.push(`${sel}[data-contrast="more"] {\n${vars(false, true, n, '  ')}\n}`);
    out.push(`${sel}[data-contrast="more"][data-mode="dark"] {\n${vars(true, true, n, '  ')}\n}`);
  });
  return out.join('\n\n') + '\n';
}

const MODES = [
  { name: 'Light', dark: false, high: false, key: 'light' },
  { name: 'Dark', dark: true, high: false, key: 'dark' },
  { name: 'Light high contrast', dark: false, high: true, key: 'light-high-contrast' },
  { name: 'Dark high contrast', dark: true, high: true, key: 'dark-high-contrast' },
] as const;

/** The role maps (40 sets) plus the non-colour tokens, as plain data for docs/design/semantic-tokens.json. */
export function semanticTokens() {
  return {
    $description: 'Semantic role tokens, generated from src/native/semantic.ts. Do not edit by hand (UPDATE_TOKENS=1 npx jest semantic).',
    roles: Object.fromEntries(THEME_NAMES.map((n) => [n, Object.fromEntries(MODES.map((m) => [m.key, semanticFor('web', m.dark, n, m.high)]))])),
    motion: {
      duration: { ...MOTION.duration },
      easing: Object.fromEntries(Object.keys(MOTION.easing).map((k) => [k, cssEasing(k as keyof typeof MOTION.easing)])),
      recipes: Object.fromEntries(Object.entries(MOTION_RECIPES).map(([k, v]) => [k, { duration: v.duration, easing: v.easing, properties: [...v.properties] }])),
    },
    space: { ...SPACE },
    radius: { ...RADIUS },
    target: { min: MIN_TARGET, base: BASE_TARGET },
    z: { ...Z },
    state: { ...STATE },
  };
}

const ch = (n: number) => Math.round(n * 1e6) / 1e6;
function figmaColor(v: string) {
  const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(v);
  if (m) return { r: ch(Number(m[1]) / 255), g: ch(Number(m[2]) / 255), b: ch(Number(m[3]) / 255), a: Number(m[4]) };
  const b = (i: number) => ch(parseInt(v.slice(i, i + 2), 16) / 255);
  return { r: b(1), g: b(3), b: b(5), a: 1 };
}

interface FigmaCollection { id: string; name: string; initialModeId: string }
interface FigmaMode { id: string; name: string; variableCollectionId: string }
interface FigmaVariable { id: string; name: string; variableCollectionId: string; resolvedType: 'COLOR' | 'FLOAT' | 'STRING' }
interface FigmaValue { variableId: string; modeId: string; value: number | string | { r: number; g: number; b: number; a: number } }

/** A Figma Variables REST payload (not yet imported into a real Figma file; see docs/design/FIGMA.md). One collection per
 *  theme with four modes, plus a single-mode Foundation collection. Ids are stable: `bb:<collection>:<name>`. */
export function figmaVariables() {
  const variableCollections: FigmaCollection[] = [];
  const variableModes: FigmaMode[] = [];
  const variables: FigmaVariable[] = [];
  const variableModeValues: FigmaValue[] = [];

  THEME_NAMES.forEach((theme: ThemeName) => {
    const cid = `bb:collection:${theme}`;
    const modeIds = MODES.map((m) => `bb:mode:${theme}:${m.name}`);
    variableCollections.push({ id: cid, name: theme, initialModeId: modeIds[0]! });
    MODES.forEach((m, i) => variableModes.push({ id: modeIds[i]!, name: m.name, variableCollectionId: cid }));
    const maps = MODES.map((m) => semanticFor('web', m.dark, theme, m.high));
    ROLE_NAMES.forEach((r) => {
      const id = `bb:${theme}:color/${r}`;
      variables.push({ id, name: `color/${r}`, variableCollectionId: cid, resolvedType: 'COLOR' });
      maps.forEach((map, i) => variableModeValues.push({ variableId: id, modeId: modeIds[i]!, value: figmaColor(map[r]) }));
    });
  });

  const fid = 'bb:collection:Foundation';
  const fmode = 'bb:mode:Foundation:Default';
  variableCollections.push({ id: fid, name: 'Foundation', initialModeId: fmode });
  variableModes.push({ id: fmode, name: 'Default', variableCollectionId: fid });
  const add = (name: string, resolvedType: 'FLOAT' | 'STRING', value: number | string) => {
    const id = `bb:Foundation:${name}`;
    variables.push({ id, name, variableCollectionId: fid, resolvedType });
    variableModeValues.push({ variableId: id, modeId: fmode, value });
  };
  Object.entries(SPACE).forEach(([k, v]) => add(`space/${k}`, 'FLOAT', v));
  Object.entries(RADIUS).forEach(([k, v]) => add(`radius/${k}`, 'FLOAT', v));
  add('target/min', 'FLOAT', MIN_TARGET);
  add('target/base', 'FLOAT', BASE_TARGET);
  Object.entries(TYPE.standard).forEach(([k, v]) => {
    add(`type/${k}/size`, 'FLOAT', v.fontSize);
    add(`type/${k}/lineHeight`, 'FLOAT', v.lineHeight);
  });
  Object.entries(MOTION.duration).forEach(([k, v]) => add(`motion/duration/${k}`, 'FLOAT', v));
  (Object.keys(MOTION.easing) as (keyof typeof MOTION.easing)[]).forEach((k) => add(`motion/easing/${k}`, 'STRING', cssEasing(k)));
  Object.entries(Z).forEach(([k, v]) => add(`z/${k}`, 'FLOAT', v));
  Object.entries(STATE).forEach(([k, v]) => add(`state/${k}`, 'FLOAT', v));

  return { variableCollections, variableModes, variables, variableModeValues };
}
