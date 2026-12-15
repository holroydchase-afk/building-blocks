// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-FIX-5..A11Y-FIX-8 (docs/product/A11Y-CODE-FOLLOWUPS.md, P1, web keyboard and focus). Written first (red) by qa-tdd,
// 2026-12-15. Every check runs on the web (ThemeProvider os="web") in all 40 theme, mode and contrast combinations, and
// the phones are checked to stay as they were.
//   A11Y-FIX-5 SwipeableRow action buttons: the focus ring contrasts 3:1 with the button's own fill (accent or danger).
//   A11Y-FIX-6 Switch: Space toggles exactly once (preventDefault), Enter is left to the press, disabled and busy ignore
//              keys, and the web draws no native switch (whose hidden checkbox was a second Tab stop).
//   A11Y-FIX-7 Tabs, segmented: the focus outline on the filled active pill contrasts 3:1 with the accent.
//   A11Y-FIX-8 StepScale: a focused row (selected or not) shows an indicator that differs from its unfocused look,
//              contrasts 3:1 with the page, and does not change the row's size.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Switch as RNSwitch } from 'react-native';
import { contrast, StepScale, SwipeableRow, Switch, Tabs, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { switchColors } from '../tokensExtra';
import { COMBOS, type Combo } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Style = Record<string, unknown>;
const flat = (s: unknown, pressed = false): Style =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed }) : s) as never) ?? {}) as Style;
const noop = () => {};
const HEX = /^#[0-9a-f]{6}$/i;
/** Contrast of two colours, 0 when either is missing, clear or not a plain hex colour. */
const ratio = (a: unknown, b: unknown): number => (typeof a === 'string' && typeof b === 'string' && HEX.test(a) && HEX.test(b) ? contrast(a, b) : 0);
const web = (combo: Combo, ui: React.ReactElement) =>
  render(<P os="web" theme={combo.theme} dark={combo.dark} highContrast={combo.highContrast}>{ui}</P>);
const themeOf = (combo: Combo, os = 'web') => buildTheme({ os: os as 'web', theme: combo.theme, dark: combo.dark, highContrast: combo.highContrast });
const ALL = COMBOS.map((c) => [c.label, c] as const);
type KeyArg = { key: string; nativeEvent: { key: string; repeat?: boolean }; repeat?: boolean; preventDefault: jest.Mock };
const keyEvent = (key: string, repeat = false): KeyArg => ({ key, nativeEvent: { key, ...(repeat ? { repeat } : null) }, ...(repeat ? { repeat } : null), preventDefault: jest.fn() });

// ---------- A11Y-FIX-5 SwipeableRow action buttons ----------
describe('A11Y-FIX-5 SwipeableRow: a focused action button shows a ring that contrasts 3:1 with its own fill (web)', () => {
  const actions = [{ label: 'Archive', onPress: noop }, { label: 'Delete', onPress: noop, tone: 'danger' as const }];
  it.each(ALL)('A11Y-FIX-5 %s: accent and danger buttons, focused ring 3:1 on the fill and visibly different from rest', (_l, combo) => {
    const t = web(combo, <SwipeableRow actions={actions} testID="sw"><></></SwipeableRow>);
    fireEvent.press(t.getByTestId('sw-more'));
    const bad: string[] = [];
    for (const i of [0, 1]) {
      const id = `sw-action-${i}`;
      const rest = flat(t.getByTestId(id).props.style);
      fireEvent(t.getByTestId(id), 'focus');
      const on = flat(t.getByTestId(id).props.style);
      const fill = on.backgroundColor;
      if (!(Number(on.borderWidth) >= 2)) bad.push(`${id} focused border ${String(on.borderWidth)} wide`);
      if (on.borderWidth !== rest.borderWidth) bad.push(`${id} border width changes on focus (${String(rest.borderWidth)} -> ${String(on.borderWidth)})`);
      if (!(ratio(on.borderColor, fill) >= 3)) bad.push(`${id} ring ${String(on.borderColor)} on fill ${String(fill)} is ${ratio(on.borderColor, fill).toFixed(2)}:1`);
      if (on.borderColor === rest.borderColor) bad.push(`${id} looks the same focused and at rest`);
      fireEvent(t.getByTestId(id), 'blur');
      if (flat(t.getByTestId(id).props.style).borderColor !== rest.borderColor) bad.push(`${id} keeps the ring after blur`);
    }
    t.unmount();
    expect(bad).toEqual([]);
  });
  it('A11Y-FIX-5 on iPhone a focused action button draws no ring (unchanged)', () => {
    const t = render(<P os="ios"><SwipeableRow actions={actions} showMore testID="sw"><></></SwipeableRow></P>);
    fireEvent.press(t.getByTestId('sw-more'));
    for (const i of [0, 1]) {
      const before = flat(t.getByTestId(`sw-action-${i}`).props.style);
      fireEvent(t.getByTestId(`sw-action-${i}`), 'focus');
      expect(flat(t.getByTestId(`sw-action-${i}`).props.style)).toEqual(before);
    }
  });
});

