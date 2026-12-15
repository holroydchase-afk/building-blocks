// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-7..A11Y-P2-11 (docs/product/A11Y-CODE-FOLLOWUPS.md, P2): names and labels a screen reader got wrong. Written first
// (red) by qa-tdd, 2026-12-15. Platform comes from the ThemeProvider `os` prop.
//   A11Y-P2-7  Avatar: `decorative` with `onPress` must never hide a working button (decorative is ignored, dev warning once).
//   A11Y-P2-8  AvatarTile: only whole numbers above 0 are shown and spoken as the count (Tabs badgeText rule); `across` that is
//              0, negative or not a number never gives an Infinity or NaN width.
//   A11Y-P2-9  IconButton: the spoken name contains the visible word (WCAG 2.5.3), the same guard as Button.
//   A11Y-P2-10 ImageTile: `onPress` without `label` is a button with a fallback name and a dev warning, never a nameless button.
//   A11Y-P2-11 VideoPlayer: Pause, Play, Sound on and Sound off are props (pauseText, playText, soundOnText, soundOffText) with
//              the English words as defaults, so a translated label and its visible word match.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Avatar, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
const OSES: OS[] = ['ios', 'android', 'web'];
const In = ({ os = 'ios', children }: { os?: OS; children: React.ReactNode }) => <ThemeProvider os={os}>{children}</ThemeProvider>;
const HIDDEN = { includeHiddenElements: true } as const;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
let warn: jest.SpyInstance;
beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { warn.mockRestore(); });

// ---------- A11Y-P2-7 Avatar ----------
describe('A11Y-P2-7 Avatar: decorative never hides a pressable avatar', () => {
  it.each(OSES)('A11Y-P2-7 %s: decorative with onPress is still a reachable button named by the name', (os) => {
    const onPress = jest.fn();
    render(<In os={os}><Avatar name="Ada Lovelace" decorative onPress={onPress} testID="a" /></In>);
    const btn = screen.getByRole('button', { name: 'Ada Lovelace' });
    expect(btn.props.accessibilityElementsHidden).not.toBe(true);
    expect(btn.props.importantForAccessibility).not.toBe('no-hide-descendants');
    expect(btn.props['aria-hidden']).not.toBe(true);
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('A11Y-P2-7 a dev build warns once that decorative is ignored on a pressable avatar', () => {
    const t = render(<In><Avatar name="Ada" decorative onPress={() => {}} /></In>);
    t.rerender(<In><Avatar name="Ada" decorative onPress={() => {}} /></In>);
    const mine = warn.mock.calls.filter((c) => /Avatar/.test(String(c[0])));
    expect(mine).toHaveLength(1);
    expect(String(mine[0]?.[0])).toMatch(/decorative/);
  });
  it('A11Y-P2-7 the other direction: decorative without onPress is still hidden, and no warning', () => {
    render(<In><Avatar name="Ada Lovelace" decorative testID="a" /></In>);
    expect(screen.queryByLabelText('Ada Lovelace')).toBeNull();
    expect(screen.getByTestId('a', HIDDEN).props.accessibilityElementsHidden).toBe(true);
    expect(warn.mock.calls.filter((c) => /Avatar/.test(String(c[0])))).toHaveLength(0);
  });
});
