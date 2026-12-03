// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared fixtures for the SEM-* tests (docs/product/SPEC-SEMANTIC-TOKENS.md). Not a test file. Written first (red) by qa-tdd, 2026-12-03.
//
// ===== CONTRACT for the engineer (what the tests assume; names the spec did not fix are marked ASSUMED) =====
// src/native/semantic.ts (pure: no react, no react-native, no theme.ts import), exported from index.ts:
//   semanticFor(os, dark, theme = 'paper', high = false) -> Record<RoleName, string>   exactly the 43 ROLES below, #RRGGBB, except overlay = "rgba(0,0,0,0.45)"
//   semanticCss({ prefix?: string }): string      ASSUMED name for the CSS generator (spec says `semanticCss({prefix})`)
//   semanticTokens(): object                      ASSUMED name for the semantic-tokens.json generator (spec names only the file)
//   figmaVariables(): { variableCollections, variableModes, variables, variableModeValues }
// src/native/tokensExtra.ts: MOTION_RECIPES and cssEasing(name), both also exported from index.ts.
//   MOTION_RECIPES[k] = { duration: MotionKind, easing: keyof MOTION.easing, properties: string[] }   ASSUMED shape
import { contrast, mix, paletteExtrasFor, paletteFor, THEME_NAMES, type OS, type ThemeName } from '..';

/** Same rule as tokensExtra's `reach`: the least 0.01 step of `from` toward `to` that reaches `ratio` against every colour in `against`. */
function reach(from: string, to: string, against: string[], ratio: number): string {
  for (let t = 0; t <= 1.0001; t += 0.01) {
    const c = mix(from, to, Math.min(t, 1));
    if (against.every((a) => contrast(c, a) >= ratio)) return c;
  }
  return to;
}

export const ROLES = [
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
export type RoleName = (typeof ROLES)[number];

export interface SetSpec { theme: ThemeName; dark: boolean; high: boolean; label: string }
export const SETS: SetSpec[] = THEME_NAMES.flatMap((theme) =>
  [false, true].flatMap((dark) => [false, true].map((high) => ({ theme, dark, high, label: `${theme} ${dark ? 'dark' : 'light'}${high ? ' high' : ''}` }))),
);

/** The default mapping from the spec, resolved independently of semantic.ts. */
export function expectedRoles(os: OS, dark: boolean, theme: ThemeName, high: boolean): Record<RoleName, string> {
  const c = paletteFor(os, dark, theme, high);
  const x = paletteExtrasFor(os, dark, theme, high);
  return {
    background: c.bg, foreground: c.ink,
    card: c.surface, 'card-foreground': c.ink,
    popover: x.overlay, 'popover-foreground': c.ink,
    primary: c.accent, 'primary-foreground': c.accentInk,
    secondary: c.fill, 'secondary-foreground': c.ink,
    muted: c.fill, 'muted-foreground': c.muted,
    accent: x.selectedFill, 'accent-foreground': c.ink,
    destructive: c.danger, 'destructive-foreground': c.onDanger,
    inverse: x.inverseSurface, 'inverse-foreground': x.inverseInk,
    'destructive-soft': x.dangerSoft, 'destructive-text': c.dangerText,
    success: c.safe, 'success-foreground': c.onDanger, 'success-soft': c.safeSoft, 'success-text': c.safe,
    warning: x.warning, 'warning-foreground': x.onWarning, 'warning-soft': x.warningSoft, 'warning-text': x.warningText,
    info: x.info, 'info-foreground': x.onInfo, 'info-soft': x.infoSoft, 'info-text': x.infoText,
    border: c.line, 'border-strong': x.edge, input: x.edge, ring: x.focusRing, track: x.track, 'track-on': x.trackOn,
    disabled: x.disabledFill, 'disabled-foreground': reach(x.disabledInk, c.ink, [x.disabledFill, c.bg], 3), placeholder: x.placeholder, overlay: c.scrim, raised: x.raised,
  };
}

export const HEX = /^#[0-9A-F]{6}$/;
