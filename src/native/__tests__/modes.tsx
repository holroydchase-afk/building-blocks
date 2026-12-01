// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-0.3 (SPEC-COMPONENT-GAPS Step 0). Test infrastructure for every component test: render one UI in all ten themes,
// light and dark, then once more in the high-contrast set (40 combinations), and the three accessibility checks every
// control must pass. Written by qa-tdd, 2026-12-01. Not a test file (no .test suffix); import it from component tests.
import { render, type RenderResult } from '@testing-library/react-native';
import React, { type ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { THEME_NAMES, ThemeProvider, type Theme, type ThemeName } from '..';
import { buildTheme } from '../theme';

export interface Combo { theme: ThemeName; dark: boolean; highContrast: boolean; label: string }

/** Every theme x light/dark, normal contrast first, then the same 20 in the high-contrast set: 40 combinations. */
export const COMBOS: readonly Combo[] = [false, true].flatMap((highContrast) =>
  THEME_NAMES.flatMap((theme) => [false, true].map((dark) => ({ theme, dark, highContrast, label: `${theme} ${dark ? 'dark' : 'light'}${highContrast ? ' high-contrast' : ''}` }))));

/** describe(name) with one test per combination: renders ui(theme) inside a ThemeProvider and runs check on it. */
export function eachTheme(name: string, ui: (theme: Theme) => ReactElement, check: (tree: RenderResult, theme: Theme, combo: Combo) => void): void {
  describe(name, () => {
    it.each(COMBOS.map((c) => [c.label, c] as const))('%s', (_label, combo) => {
      const theme = buildTheme({ theme: combo.theme, dark: combo.dark, highContrast: combo.highContrast });
      const tree = render(<ThemeProvider theme={combo.theme} dark={combo.dark} highContrast={combo.highContrast}>{ui(theme)}</ThemeProvider>);
      try { check(tree, theme, combo); } finally { tree.unmount(); }
    });
  });
}

const ROLES = new Set(['button', 'link', 'switch', 'checkbox', 'radio', 'tab', 'menuitem', 'adjustable', 'combobox', 'togglebutton']);
type Node = RenderResult['root'];
const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const hosts = (tree: RenderResult): Node[] => tree.root.findAll((n) => typeof n.type === 'string');
const isPressable = (n: Node): boolean => ROLES.has(String(n.props.accessibilityRole ?? n.props.role ?? '')) || typeof n.props.onClick === 'function';
const name = (n: Node): string => `${String(n.type)}${n.props.testID ? `#${String(n.props.testID)}` : ''}`;

/** Every pressable's hit area is at least `min` tall (style minHeight/height plus hitSlop) and, where a width is set, wide. */
export function expectTargets(tree: RenderResult, min: number): void {
  const bad: string[] = [];
  for (const n of hosts(tree).filter(isPressable)) {
    const s = flat(n.props.style);
    const slop = (n.props.hitSlop ?? {}) as Record<string, number>;
    const h = Math.max(Number(s.minHeight ?? 0), Number(s.height ?? 0)) + (slop.top ?? 0) + (slop.bottom ?? 0);
    const wSet = s.minWidth !== undefined || s.width !== undefined;
    const w = Math.max(Number(s.minWidth ?? 0), Number(s.width ?? 0)) + (slop.left ?? 0) + (slop.right ?? 0);
    if (h < min || (wSet && w < min)) bad.push(`${name(n)} is ${w}x${h}, needs ${min}`);
  }
  expect(bad).toEqual([]);
}

/** Every pressable has a non-empty accessibility label. */
export function expectLabelled(tree: RenderResult): void {
  const bad = hosts(tree).filter(isPressable).filter((n) => !String(n.props.accessibilityLabel ?? n.props['aria-label'] ?? '').trim()).map(name);
  expect(bad).toEqual([]);
}

/** No element turns off font scaling. */
export function expectScalable(tree: RenderResult): void {
  expect(hosts(tree).filter((n) => n.props.allowFontScaling === false).map(name)).toEqual([]);
}
