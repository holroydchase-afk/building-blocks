// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Extra tokens for new components (docs/design/TOKENS-EXTRA.md): motion, elevation, interaction state, focus, layering
// and a second palette ("extras") derived from the existing one. Pure data and pure functions: no React, no React Native.
// Nothing here changes Colors, SPACE, RADIUS or MATERIAL_ROLES, so the default tokens.json and themes.css are untouched.
import { contrast, mix, paletteFor, SOFT, type Colors, type OS, type ThemeName } from './tokens';

export const MOTION = {
  duration: { instant: 0, fast: 120, fade: 150, base: 200, slow: 320 },
  easing: { standard: [0.2, 0, 0, 1], decelerate: [0, 0, 0, 1], accelerate: [0.3, 0, 1, 1] },
} as const;

export type MotionKind = keyof typeof MOTION.duration;

/** The duration (ms) and easing curve for a kind of motion. With Reduce Motion on, every duration is 0 except `fade` (an opacity change, which Apple asks for). An unknown kind is `base`. */
export function motionFor(reduceMotion: boolean, kind: MotionKind): { duration: number; easing: readonly number[] } {
  const d = Object.prototype.hasOwnProperty.call(MOTION.duration, kind) ? MOTION.duration[kind] : MOTION.duration.base;
  return { duration: reduceMotion && kind !== 'fade' ? 0 : d, easing: MOTION.easing.standard };
}

export type EasingName = keyof typeof MOTION.easing;

/** The named motion patterns components share: a duration kind, an easing name and the properties that animate. */
export const MOTION_RECIPES = {
  press: { duration: 'fast', easing: 'standard', properties: ['opacity', 'transform'] },
  fade: { duration: 'base', easing: 'standard', properties: ['opacity'] },
  slide: { duration: 'base', easing: 'decelerate', properties: ['transform'] },
  sheet: { duration: 'slow', easing: 'decelerate', properties: ['transform'] },
  toast: { duration: 'base', easing: 'decelerate', properties: ['opacity', 'transform'] },
  collapse: { duration: 'base', easing: 'standard', properties: ['height', 'opacity'] },
} as const satisfies Record<string, { duration: MotionKind; easing: EasingName; properties: readonly string[] }>;

/** An easing curve as a CSS `cubic-bezier(...)` string. An unknown name (including an inherited one) is `standard`. */
export function cssEasing(name: EasingName): string {
  const c = Object.prototype.hasOwnProperty.call(MOTION.easing, name) ? MOTION.easing[name] : MOTION.easing.standard;
  return `cubic-bezier(${c.join(', ')})`;
}

export const STATE = { pressedOpacity: 0.7, disabledOpacity: 0.4, hoverLayer: 0.08, focusLayer: 0.1, pressedLayer: 0.1 } as const;
export const FOCUS = { width: 2, offset: 2 } as const;
export const Z = { base: 0, raised: 10, sticky: 100, dropdown: 1000, overlay: 1100, modal: 1200, popover: 1300, toast: 1400 } as const;

const DEFAULT_INK = '#1E1B17';
const LEVELS = [
  { y: 1, blur: 3, a: 0.08 },
  { y: 4, blur: 12, a: 0.12 },
  { y: 8, blur: 24, a: 0.16 },
  { y: 12, blur: 32, a: 0.18 },
] as const;

/** A shadow for a level 0 to 4 (levels above 4 clamp to 4). Light: a `boxShadow` string. Dark on iOS and web: null (the
 *  component uses the `raised` or `overlay` surface). Android also gets `elevation` = level x 2, in light and dark. */
export function elevationFor(level: number, dark: boolean, ink: string = DEFAULT_INK, os: OS = 'ios'): { boxShadow: string; elevation?: number } | null {
  if (typeof level !== 'number' || Number.isNaN(level)) return null;
  const l = Math.min(4, Math.round(level));
  if (l < 1) return null;
  const elevation = os === 'android' ? { elevation: l * 2 } : {};
  if (dark) return os === 'android' ? { boxShadow: 'none', ...elevation } : null;
  const hex = /^#[0-9a-fA-F]{6}$/.test(ink) ? ink : DEFAULT_INK;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const s = LEVELS[l - 1]!;
  return { boxShadow: `0px ${s.y}px ${s.blur}px rgba(${r}, ${g}, ${b}, ${s.a})`, ...elevation };
}

export interface Extras {
  raised: string; overlay: string;
  disabledInk: string; disabledFill: string; placeholder: string;
  inverseSurface: string; inverseInk: string; inverseAccent: string;
  accentPressed: string; accentHover: string; hoverFill: string; pressedFill: string; selectedFill: string;
  dangerSoft: string;
  warning: string; warningSoft: string; onWarning: string; warningText: string;
  info: string; infoSoft: string; onInfo: string; infoText: string;
  focusRing: string; focusRingOnAccent: string;
  track: string; trackOn: string; edge: string;
}

/** The least step (0.01) of `from` toward `to` that reaches `ratio` against every colour in `against`, starting at `start`. */
function reach(from: string, to: string, against: string[], ratio: number, start = 0): string {
  for (let t = start; t <= 1.0001; t += 0.01) {
    const c = mix(from, to, Math.min(t, 1));
    if (against.every((a) => contrast(c, a) >= ratio)) return c;
  }
  return to;
}

const STATUS = {
  light: { warning: '#8A5300', onWarning: '#FFFFFF', info: '#0B5CAD', onInfo: '#FFFFFF' },
  dark: { warning: '#FFB454', onWarning: '#000000', info: '#8CC4FF', onInfo: '#000000' },
} as const;

/** The extra colours for a platform, mode, theme and contrast setting, all derived from `paletteFor`. The same on every platform. */
export function paletteExtrasFor(os: OS, dark: boolean, theme: ThemeName = 'paper', high = false): Extras {
  return extrasFrom(paletteFor(os, dark, theme, high), paletteFor(os, !dark, theme, high), dark);
}

/** The extras derived from any colours: `c` for this mode, `other` for the opposite mode (used for the inverse accent).
 *  `paletteExtrasFor` is this over a built-in theme; ThemeProvider's `palette` prop uses it over a custom palette. */
export function extrasFrom(c: Colors, other: Colors, dark: boolean): Extras {
  const mode = dark ? 'dark' : 'light';
  const st = STATUS[mode];
  const soft = (color: string) => mix(color, c.bg, SOFT[mode]);
  const warningSoft = soft(st.warning);
  const infoSoft = soft(st.info);
  const dangerSoft = reach(soft(c.dangerText), c.bg, [c.dangerText], 4.5);
  const inverseSurface = c.ink;
  // Half way from the enabled fill to the page: visibly quieter than `fill`, so a disabled control does not look enabled.
  const disabledFill = mix(c.fill, c.bg, 0.5);
  return {
    raised: dark ? mix(c.surface, c.ink, 0.04) : reach(reach(c.surface, '#FFFFFF', [c.ink], 7), '#FFFFFF', [c.muted], 4.5),
    overlay: dark ? mix(c.surface, c.ink, 0.08) : '#FFFFFF',
    disabledInk: reach(mix(c.ink, c.bg, 0.62), c.ink, [c.bg, disabledFill], 3),
    disabledFill,
    placeholder: reach(c.muted, c.ink, [c.bg, c.surface], 4.5),
    inverseSurface,
    inverseInk: c.bg,
    inverseAccent: reach(other.accent, c.bg, [inverseSurface], 4.5),
    accentPressed: mix(c.accent, c.ink, 0.12),
    accentHover: mix(c.accent, c.ink, 0.06),
    hoverFill: mix(c.bg, c.ink, 0.05),
    pressedFill: mix(c.bg, c.ink, 0.1),
    selectedFill: c.accentSoft,
    dangerSoft,
    warning: st.warning,
    warningSoft,
    onWarning: st.onWarning,
    warningText: reach(st.warning, c.ink, [c.bg, warningSoft], 4.5),
    info: st.info,
    infoSoft,
    onInfo: st.onInfo,
    infoText: reach(st.info, c.ink, [c.bg, infoSoft], 4.5),
    focusRing: reach(c.accent, c.ink, [c.bg, c.surface], 3),
    focusRingOnAccent: c.accentInk,
    track: reach(c.line, c.ink, [c.bg], 3),
    trackOn: reach(c.accent, c.ink, [c.bg], 3),
    edge: c.tabLine,
  };
}

/** The switch's thumb and tracks. Light keeps the surface thumb on the 3:1 tracks. In dark the thumb is the ink colour and each
 *  track is eased toward the page until it is 3:1 against the thumb, still 3:1 against the page, so the thumb shows on both. */
export function switchColors(c: Pick<Colors, 'bg' | 'surface' | 'ink' | 'line' | 'accent'>, dark: boolean): { thumb: string; on: string; off: string } {
  const on = reach(c.accent, c.ink, [c.bg], 3);
  const off = reach(c.line, c.ink, [c.bg], 3);
  // Light: the thumb is the surface, so the Off track must reach 3:1 against it as well as against the page.
  if (!dark) return { thumb: c.surface, on, off: reach(off, c.ink, [c.bg, c.surface], 3) };
  return { thumb: c.ink, on: reach(on, c.bg, [c.ink], 3), off: reach(off, c.bg, [c.ink], 3) };
}
