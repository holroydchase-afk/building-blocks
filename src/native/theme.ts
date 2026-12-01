// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The theme as React sees it: one context holding the palette, the type set (standard or Easy view), the platform and
// the phone's accessibility settings. ThemeProvider (ThemeProvider.tsx) fills it; without one, components use the
// defaults below (Paper, light, standard text, system font).
import { createContext, useContext } from 'react';
import { Platform, type TextStyle } from 'react-native';
import { BASE_TARGET, MIN_TARGET, paletteFor, TYPE, type Colors, type FontWeightName, type OS, type TextStyleName, type TextStyleSpec, type ThemeName } from './tokens';
import { elevationFor, motionFor, paletteExtrasFor, type Extras, type MotionKind } from './tokensExtra';

/** Fonts a product bundles. Weight comes from the font, never fontWeight: Android can't synthesize a weight
 *  from one font. Without this map the library uses the system font. */
export interface Fonts { regular: string; medium?: string; semibold: string }

export interface ThemeOptions {
  theme?: ThemeName;
  dark?: boolean;
  /** Easy view: every text style is its larger set (nothing under 17). */
  easyView?: boolean;
  /** The phone's Increase Contrast / High contrast text setting. */
  highContrast?: boolean;
  /** The phone's Reduce Motion setting. */
  reduceMotion?: boolean;
  os?: OS;
  fonts?: Fonts;
}

export interface Theme {
  c: Colors;
  /** The named text styles for Easy view on (TYPE.easy) or off (TYPE.standard). */
  type: Record<TextStyleName, TextStyleSpec>;
  theme: ThemeName;
  easyView: boolean; dark: boolean; os: OS; highContrast: boolean; reduceMotion: boolean;
  fonts: Fonts | undefined;
  /** The smallest tap target: 44 (BASE_TARGET) at the baseline, 48 (MIN_TARGET) when the Easy view preset is on. Components read only this. */
  minTarget: number;
  /** The extra colours (raised, overlay, warning, info, focus ring...), derived for this theme, mode and contrast setting. */
  extras: Extras;
  /** Duration and easing for a kind of motion; every duration is 0 when the phone's Reduce Motion is on. */
  motion: (kind: MotionKind) => { duration: number; easing: readonly number[] };
  /** The shadow for an elevation level 0 to 4 in this theme's mode and platform, or null. */
  elevation: (level: number) => { boxShadow: string; elevation?: number } | null;
  /** The text style for a name: size, leading and the font (the named font if the product passed fonts, else the system weight). */
  text: (name: TextStyleName, emphasized?: boolean) => TextStyle;
  /** Just the font part of a style, for a weight. */
  font: (weight: FontWeightName) => TextStyle;
}

const WEIGHT = { regular: '400', medium: '500', semibold: '600' } as const;

function defaultOs(): OS {
  return Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : 'ios';
}

export function buildTheme(o: ThemeOptions = {}): Theme {
  const { theme = 'paper', dark = false, easyView = false, highContrast = false, reduceMotion = false, fonts } = o;
  const os = o.os ?? defaultOs();
  const type = TYPE[easyView ? 'easy' : 'standard'];
  const font = (weight: FontWeightName): TextStyle => {
    if (!fonts) return { fontWeight: WEIGHT[weight] };
    return { fontFamily: weight === 'semibold' ? fonts.semibold : weight === 'medium' ? (fonts.medium ?? fonts.regular) : fonts.regular };
  };
  const text = (name: TextStyleName, emphasized = false): TextStyle => {
    const s = type[name];
    return { ...font(emphasized ? 'semibold' : s.weight), fontSize: s.fontSize, lineHeight: s.lineHeight };
  };
  const c = paletteFor(os, dark, theme, highContrast);
  return {
    c, type, theme, easyView, dark, os, highContrast, reduceMotion, fonts, text, font,
    minTarget: easyView ? MIN_TARGET : BASE_TARGET,
    extras: paletteExtrasFor(os, dark, theme, highContrast),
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
