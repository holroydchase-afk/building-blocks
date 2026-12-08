// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-17 pin (qa-tdd post-build, 2026-12-04): the shipped MONO_PALETTE, through ThemeProvider, keeps text and accent
// text at 4.5:1 in light, dark, normal and high contrast. The engineer checked this by hand; this pins it so a later
// grey tweak (or a change to the high-contrast derivation) can't quietly drop below the baseline. Never edit to get green.
import React from 'react';
import { renderHook } from '@testing-library/react-native';
import { contrast, MONO_PALETTE, ThemeProvider, useTheme, type Colors, type RoleName } from '../src/native';

type T = ReturnType<typeof useTheme>;
const themeWith = (dark: boolean, high: boolean): T => {
  const wrapper = ({ children }: { children?: React.ReactNode }) => (
    <ThemeProvider followSystem={false} os="ios" palette={MONO_PALETTE} dark={dark} highContrast={high}>{children}</ThemeProvider>
  );
  return renderHook(() => useTheme(), { wrapper }).result.current;
};

const SETS: Array<[boolean, boolean]> = [[false, false], [false, true], [true, false], [true, true]];
const label = (dark: boolean, high: boolean) => `${dark ? 'dark' : 'light'}${high ? ' high contrast' : ''}`;

// Text on every surface it is drawn on, and the text drawn on filled controls.
const PALETTE_PAIRS: Array<[keyof Colors, keyof Colors]> = [
  ['ink', 'bg'], ['ink', 'surface'], ['ink', 'fill'], ['ink', 'accentSoft'],
  ['muted', 'bg'], ['muted', 'surface'], ['muted', 'fill'],
  ['accent', 'bg'], ['accent', 'surface'], ['accent', 'fill'], ['accent', 'accentSoft'],
  ['accentInk', 'accent'], ['onDanger', 'danger'], ['dangerText', 'bg'], ['dangerText', 'surface'],
];

// The same foreground pairs SEM-2 holds every built-in theme to, plus placeholder (SEM-4).
const SEM_PAIRS: Array<[RoleName, RoleName]> = [
  ['foreground', 'background'], ['card-foreground', 'card'], ['popover-foreground', 'popover'], ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'], ['muted-foreground', 'muted'], ['accent-foreground', 'accent'], ['destructive-foreground', 'destructive'],
  ['success-foreground', 'success'], ['warning-foreground', 'warning'], ['info-foreground', 'info'], ['inverse-foreground', 'inverse'],
  ['destructive-text', 'background'], ['warning-text', 'background'], ['info-text', 'background'], ['success-text', 'background'],
  ['placeholder', 'background'], ['placeholder', 'card'],
];

describe('SITE-17 MONO_PALETTE text and accent text reach 4.5:1 in every mode and contrast set', () => {
  for (const [dark, high] of SETS) {
    it(`SITE-17 MONO_PALETTE ${label(dark, high)}: palette text pairs reach 4.5:1`, () => {
      const c = themeWith(dark, high).c;
      const fails: string[] = [];
      for (const [fg, on] of PALETTE_PAIRS) {
        const r = contrast(c[fg], c[on]);
        if (!(r >= 4.5)) fails.push(`${fg} ${c[fg]} on ${on} ${c[on]}: ${Number.isFinite(r) ? r.toFixed(2) : r}`);
      }
      expect(fails).toEqual([]);
    });

    it(`SITE-17 MONO_PALETTE ${label(dark, high)}: semantic foreground roles reach 4.5:1 (same bar as SEM-2)`, () => {
      const m = themeWith(dark, high).semantic;
      const fails: string[] = [];
      for (const [fg, on] of SEM_PAIRS) {
        const r = contrast(m[fg], m[on]);
        if (!(r >= 4.5)) fails.push(`${fg} ${m[fg]} on ${on} ${m[on]}: ${Number.isFinite(r) ? r.toFixed(2) : r}`);
      }
      expect(fails).toEqual([]);
    });
  }

  it('SITE-17 MONO_PALETTE is used whole in normal contrast and is not mutated by a high-contrast render', () => {
    const before = JSON.stringify(MONO_PALETTE);
    expect(themeWith(false, false).c).toEqual(MONO_PALETTE.light);
    expect(themeWith(true, false).c).toEqual(MONO_PALETTE.dark);
    themeWith(false, true);
    themeWith(true, true);
    expect(JSON.stringify(MONO_PALETTE)).toBe(before);
  });
});
