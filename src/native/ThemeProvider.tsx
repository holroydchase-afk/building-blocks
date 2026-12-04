// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useMemo, type ReactNode } from 'react';
import { buildTheme, ThemeContext, type ThemeOptions } from './theme';
import { NO_SYSTEM_ACCESSIBILITY, useSystemAccessibility, type SystemAccessibilityStore } from './systemAccessibility';

export interface ThemeProviderProps extends ThemeOptions {
  children?: ReactNode;
  /** Take unset accessibility options from the phone (default true). An explicit prop always wins. */
  followSystem?: boolean;
  /** Where the phone's settings come from; for tests and apps. Defaults to the real AccessibilityInfo. */
  system?: SystemAccessibilityStore;
}

/** Sets the theme (or a custom `palette`), dark mode, preset, accessibility settings, platform and fonts for everything inside it. All props are optional;
 *  settings left unset follow the phone unless `followSystem` is false. */
export function ThemeProvider({
  children, theme, dark, palette, preset, easyView, highContrast, reduceMotion, boldText, reduceTransparency, screenReader, fontScale, os, fonts,
  followSystem = true, system,
}: ThemeProviderProps) {
  const sys = useSystemAccessibility(followSystem ? system : NO_SYSTEM_ACCESSIBILITY);
  const rm = reduceMotion ?? sys.reduceMotion;
  const hc = highContrast ?? sys.increaseContrast;
  const bt = boldText ?? sys.boldText;
  const rt = reduceTransparency ?? sys.reduceTransparency;
  const sr = screenReader ?? sys.screenReader;
  const fs = fontScale ?? sys.fontScale;
  const value = useMemo(
    () => buildTheme({ theme, dark, palette, preset, easyView, highContrast: hc, reduceMotion: rm, boldText: bt, reduceTransparency: rt, screenReader: sr, fontScale: fs, os, fonts }),
    [theme, dark, palette, preset, easyView, hc, rm, bt, rt, sr, fs, os, fonts],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
