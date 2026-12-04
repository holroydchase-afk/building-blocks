// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The theme as React sees it: one context holding the palette, the type set (standard or easy), the platform and
// the phone's accessibility settings. ThemeProvider (ThemeProvider.tsx) fills it; without one, components use the
// defaults below (Paper, light, standard text, system font).
import { createContext, useContext } from 'react';
import { Platform, type TextStyle } from 'react-native';
import { paletteFor, paletteFromCustom, resolvePalette, TYPE, type ColorPalette, type Colors, type FontWeightName, type OS, type TextStyleName, type TextStyleSpec, type ThemeName } from './tokens';
import { EASY_VIEW_PRESET } from '../easy-view';
import { resolvePreset, STANDARD_PRESET, type ThemePreset } from './preset';
import { semanticFor, semanticFrom, type RoleName } from './semantic';
import { elevationFor, extrasFrom, motionFor, paletteExtrasFor, type Extras, type MotionKind } from './tokensExtra';

/** Fonts a product bundles. Weight comes from the font, never fontWeight: Android can't synthesize a weight
 *  from one font. Without this map the library uses the system font. */
export interface Fonts { regular: string; medium?: string; semibold: string }

export interface ThemeOptions {
  theme?: ThemeName;
  dark?: boolean;
  /** A whole look: two complete Colors records, `{ light, dark }`. A valid palette wins over `theme`; the phone's high
   *  contrast is applied on top, and the extras and semantic roles derive from it. Partial or malformed palettes are ignored. */
  palette?: ColorPalette;
  /** A preset (type set, smallest target, roominess). Wins over `easyView`. Invalid or partial presets fall back to standard. */
  preset?: ThemePreset;
  /** @deprecated Use `preset: EASY_VIEW_PRESET` from the easy-view layer. An explicit `preset` wins. */
  easyView?: boolean;
  /** The phone's Increase Contrast / High contrast text setting. */
  highContrast?: boolean;
  /** The phone's Reduce Motion setting. */
  reduceMotion?: boolean;
  /** The phone's Bold Text setting: every text weight one step heavier. */
  boldText?: boolean;
  /** The phone's Reduce Transparency setting: a more opaque scrim. */
  reduceTransparency?: boolean;
  /** True while a screen reader (VoiceOver, TalkBack) is on. */
  screenReader?: boolean;
  /** The phone's text size multiplier (1 = default). */
  fontScale?: number;
  os?: OS;
  fonts?: Fonts;
}

export interface Theme {
  c: Colors;
  /** The named text styles for the preset's set (TYPE.standard or TYPE.easy). */
  type: Record<TextStyleName, TextStyleSpec>;
  theme: ThemeName;
  /** The preset in use. */
  preset: ThemePreset;
  /** Roomier layout (from the preset). */
  roomy: boolean;
  /** @deprecated Read-only: true when the preset is Easy view. */
  easyView: boolean; dark: boolean; os: OS; highContrast: boolean; reduceMotion: boolean;
  boldText: boolean; reduceTransparency: boolean; screenReader: boolean; fontScale: number;
  fonts: Fonts | undefined;
  /** The smallest tap target: 44 (BASE_TARGET) at the baseline, 48 with the Easy view preset. Components read only this. */
  minTarget: number;
  /** The extra colours (raised, overlay, warning, info, focus ring...), derived for this theme, mode and contrast setting. */
  extras: Extras;
  /** Duration and easing for a kind of motion; every duration is 0 when the phone's Reduce Motion is on. */
  motion: (kind: MotionKind) => { duration: number; easing: readonly number[] };
  /** Semantic roles (background, primary, primary-foreground, ...) as colour strings for this theme, mode, platform and contrast setting. See docs/design/SEMANTIC-TOKENS.md. */
  semantic: Record<RoleName, string>;
  /** The shadow for an elevation level 0 to 4 in this theme's mode and platform, or null. */
  elevation: (level: number) => { boxShadow: string; elevation?: number } | null;
  /** The text style for a name: size, leading and the font (the named font if the product passed fonts, else the system weight). */
  text: (name: TextStyleName, emphasized?: boolean) => TextStyle;
  /** Just the font part of a style, for a weight. */
  font: (weight: FontWeightName) => TextStyle;
}

const WEIGHT = { regular: '400', medium: '500', semibold: '600' } as const;
const BOLD_WEIGHT = { regular: '600', medium: '600', semibold: '700' } as const;
const SCRIM_OPAQUE = 'rgba(0,0,0,0.75)';

function defaultOs(): OS {
  return Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : 'ios';
}

export function buildTheme(o: ThemeOptions = {}): Theme {
  const { theme = 'paper', dark = false, easyView = false, highContrast = false, reduceMotion = false, boldText = false, reduceTransparency = false, screenReader = false, fontScale = 1, fonts } = o;
  const os = o.os ?? defaultOs();
  const preset = o.preset !== undefined ? resolvePreset(o.preset) : easyView === true ? EASY_VIEW_PRESET : STANDARD_PRESET;
  const type = TYPE[preset.type];
  const font = (weight: FontWeightName): TextStyle => {
    if (!fonts) return { fontWeight: (boldText ? BOLD_WEIGHT : WEIGHT)[weight] };
    return { fontFamily: weight === 'semibold' || boldText ? fonts.semibold : weight === 'medium' ? (fonts.medium ?? fonts.regular) : fonts.regular };
  };
  const text = (name: TextStyleName, emphasized = false): TextStyle => {
    const s = type[name];
    return { ...font(emphasized ? 'semibold' : s.weight), fontSize: s.fontSize, lineHeight: s.lineHeight };
  };
  const custom = o.palette === undefined ? null : resolvePalette(o.palette);
  const base = custom ? paletteFromCustom(custom, dark, highContrast) : paletteFor(os, dark, theme, highContrast);
  const extras = custom ? extrasFrom(base, paletteFromCustom(custom, !dark, highContrast), dark) : paletteExtrasFor(os, dark, theme, highContrast);
  const semantic = custom ? semanticFrom(base, extras) : semanticFor(os, dark, theme, highContrast);
  const c = reduceTransparency ? { ...base, scrim: SCRIM_OPAQUE } : base;
  return {
    c, type, theme, preset, roomy: preset.roomy, easyView: preset.name === 'easy-view', dark, os, highContrast, reduceMotion, boldText, reduceTransparency, screenReader, fontScale, fonts, text, font,
    minTarget: preset.minTarget,
    extras,
    semantic,
    motion: (kind) => motionFor(reduceMotion, kind),
    elevation: (level) => elevationFor(level, dark, c.ink, os),
  };
}

export const ThemeContext = createContext<Theme | null>(null);

let fallback: Theme | null = null;
export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (t) return t;
  fallback ??= buildTheme();
  return fallback;
}
