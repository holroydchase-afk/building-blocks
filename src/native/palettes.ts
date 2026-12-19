// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Ready looks beyond Paper, and one web stylesheet for any custom palette (docs/product/SPEC-SAGE-TOKENS.md). Pure data and
// pure functions: no React, no React Native, so a plain-CSS web product can use the same tokens as the React Native kit.
import { FONT_STACK, MIN_TARGET, mix, paletteFromCustom, RADIUS, resolvePalette, SPACE, TEXT_STYLES, TYPE, type ColorPalette, type Colors } from './tokens';
import { extrasFrom, FOCUS } from './tokensExtra';
import { ROLE_NAMES, semanticFrom, type RoleName } from './semantic';

const SCRIM = 'rgba(0,0,0,0.45)';

const SAGE_LIGHT: Colors = {
  bg: '#FFFFFF', surface: '#FFFFFF', ink: '#20392D', muted: '#3E5146', line: '#C9D6CD',
  accent: '#365741', accentInk: '#FFFFFF', accentSoft: '#E2EFE6', fill: '#F2F7F3',
  safe: '#1C6E31', safeSoft: mix('#1C6E31', '#FFFFFF', 0.93), danger: '#9B2C2C', onDanger: '#FFFFFF',
  dangerText: '#9B2C2C', scrim: SCRIM, photo: '#F2F7F3', tabLine: '#5B7F6A',
};

const SAGE_DARK: Colors = {
  bg: '#101814', surface: '#17211C', ink: '#E6F0E9', muted: '#B8C9BE', line: '#2E3D35',
  accent: '#9CCBAE', accentInk: '#0B1A12', accentSoft: mix('#9CCBAE', '#101814', 0.82), fill: '#1E2A24',
  safe: '#7DD394', safeSoft: mix('#7DD394', '#101814', 0.82), danger: '#E8605A', onDanger: '#000000',
  dangerText: '#FF8A80', scrim: SCRIM, photo: '#1E2A24', tabLine: '#6B8A77',
};

/** A ready look: a white page with dark green words and sage edges, and a dark green page with pale sage words in dark mode.
 *  Body and secondary words are 7:1 or more, every other text pair 4.5:1, and focus rings and edges 3:1, in light, dark and
 *  both high-contrast sets. Use it with `<ThemeProvider palette={SAGE_PALETTE}>`, or `paletteCss(SAGE_PALETTE)` on the web. */
export const SAGE_PALETTE: ColorPalette = Object.freeze({ light: Object.freeze(SAGE_LIGHT), dark: Object.freeze(SAGE_DARK) });

/** The opening comment of docs/design/sage.css. */
export const SAGE_CSS_HEADER = [
  '/* Sage look: every semantic colour role, type, space, radius, target and focus token as CSS variables. Generated from',
  '   src/native/palettes.ts in holroydchase-afk/building-blocks (UPDATE_TOKENS=1 npx jest sageTokens). Do not edit by hand.',
  '   Light by default; the device\'s dark setting gives dark unless <html data-mode="light">; data-mode="dark" forces dark;',
  '   data-contrast="more" gives the high-contrast set, and so does the device\'s increased-contrast setting',
  '   (prefers-contrast: more) unless data-contrast="standard". Use var(--bb-primary) with var(--bb-primary-foreground). */',
].join('\n');

export interface PaletteCssOptions {
  /** Variable prefix: lowercase letters, digits and hyphens (default "bb", so `--bb-primary`). Anything else falls back to "bb". */
  prefix?: string;
  /** Where the variables live: `:root` (the default), or one class, id or element name. Anything else falls back to `:root`. */
  selector?: string;
  /** The `--<prefix>-font-body` value (default the system font stack). Letters, digits, spaces, commas, quotes and hyphens only,
   *  not blank, every quote closed; anything else falls back to the default. */
  fontFamily?: string;
  /** A comment block put first, as text. */
  header?: string;
  /** `true` also maps the device's increased-contrast setting (`@media (prefers-contrast: more)`) to the high-contrast set,
   *  light and dark, unless the element has data-contrast="standard". The blocks are added after the others, so with it off
   *  (the default, or anything but `true`) the sheet is exactly what it was without the option. */
  followDeviceContrast?: boolean;
}

const kebab = (k: string) => k.replace(/[A-Z0-9]+/g, (m) => `-${m.toLowerCase()}`);

/** A font value is safe when it has only the allowed characters, is not blank, and closes every quote it opens
 *  (an unclosed CSS string runs to the end of the line and takes the next declaration with it). */
function safeFont(f: unknown): f is string {
  if (typeof f !== 'string' || !/^[A-Za-z0-9 ,"'-]+$/.test(f) || !f.trim()) return false;
  let open: string | null = null;
  for (const ch of f) {
    if (open) { if (ch === open) open = null; } else if (ch === '"' || ch === "'") open = ch;
  }
  return open === null;
}

function rolesFor(p: ColorPalette, dark: boolean, high: boolean): Record<RoleName, string> {
  const c = paletteFromCustom(p, dark, high);
  return semanticFrom(c, extrasFrom(c, paletteFromCustom(p, !dark, high), dark));
}

/** One stylesheet for any custom palette: every semantic role for light on the selector, dark under the device's dark
 *  setting (unless data-mode="light"), data-mode="dark" to force dark, data-contrast="more" for the high-contrast set (and,
 *  with `followDeviceContrast`, the device's increased-contrast setting unless data-contrast="standard"), and the
 *  type, space, radius, target and focus tokens once. Throws when the palette does not resolve (see `resolvePalette`). */
export function paletteCss(palette: ColorPalette, o: PaletteCssOptions = {}): string {
  const p = resolvePalette(palette);
  if (!p) throw new Error('paletteCss needs a palette with light and dark and every colour role');
  const prefix = typeof o.prefix === 'string' && /^[a-z0-9-]+$/.test(o.prefix) ? o.prefix : 'bb';
  const s = typeof o.selector === 'string' && /^(:root|[.#]?[A-Za-z][A-Za-z0-9_-]*)$/.test(o.selector) ? o.selector : ':root';
  const font = safeFont(o.fontFamily) ? o.fontFamily : FONT_STACK;
  const colours = (dark: boolean, high: boolean, indent: string) => {
    const m = rolesFor(p, dark, high);
    return ROLE_NAMES.map((r) => `${indent}--${prefix}-${r}: ${m[r]};`).join('\n');
  };
  const scheme = (dark: boolean, indent: string) => `${indent}color-scheme: ${dark ? 'dark' : 'light'};\n`;
  const fixed = [
    `  --${prefix}-font-body: ${font};`,
    ...TEXT_STYLES.flatMap((n) => [
      `  --${prefix}-text-${kebab(n)}-size: ${TYPE.standard[n].fontSize}px;`,
      `  --${prefix}-text-${kebab(n)}-leading: ${TYPE.standard[n].lineHeight}px;`,
    ]),
    ...Object.entries(SPACE).map(([k, v]) => `  --${prefix}-space-${k}: ${v}px;`),
    ...Object.entries(RADIUS).map(([k, v]) => `  --${prefix}-radius-${k}: ${v}px;`),
    `  --${prefix}-target-min: ${MIN_TARGET}px;`,
    `  --${prefix}-focus-width: ${FOCUS.width}px;`,
    `  --${prefix}-focus-offset: ${FOCUS.offset}px;`,
  ].join('\n');
  const out = [
    `${s} {\n${scheme(false, '  ')}${colours(false, false, '  ')}\n${fixed}\n}`,
    `@media (prefers-color-scheme: dark) {\n  ${s}:not([data-mode="light"]) {\n${scheme(true, '    ')}${colours(true, false, '    ')}\n  }\n}`,
    `${s}[data-mode="dark"] {\n${scheme(true, '  ')}${colours(true, false, '  ')}\n}`,
    `${s}[data-contrast="more"] {\n${colours(false, true, '  ')}\n}`,
    `@media (prefers-color-scheme: dark) {\n  ${s}[data-contrast="more"]:not([data-mode="light"]) {\n${colours(true, true, '    ')}\n  }\n}`,
    `${s}[data-contrast="more"][data-mode="dark"] {\n${colours(true, true, '  ')}\n}`,
  ];
  if (o.followDeviceContrast === true) {
    // Each dark block carries one more attribute test than the light one, so it outranks it whatever the source order,
    // just as the data-mode blocks above outrank :root. Colour-scheme is left to the blocks above.
    const more = `${s}:not([data-contrast="standard"])`;
    out.push(
      `@media (prefers-contrast: more) {\n  ${more} {\n${colours(false, true, '    ')}\n  }\n}`,
      `@media (prefers-contrast: more) and (prefers-color-scheme: dark) {\n  ${more}:not([data-mode="light"]) {\n${colours(true, true, '    ')}\n  }\n}`,
      `@media (prefers-contrast: more) {\n  ${more}[data-mode="dark"] {\n${colours(true, true, '    ')}\n  }\n}`,
    );
  }
  return (typeof o.header === 'string' && o.header ? `${o.header}\n\n` : '') + out.join('\n\n') + '\n';
}
