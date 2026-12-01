// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-9 Divider (SPEC-COMPONENT-GAPS P1). Written first (red) by qa-tdd, 2026-12-01.
import { render } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, Divider, SPACE, ThemeProvider } from '..';
import { eachTheme, expectScalable } from './modes';

const HID = { includeHiddenElements: true } as const;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;

eachTheme('CG-9.1 plain divider has no role or label and is hidden from the accessibility tree',
  () => <Divider testID="d" />,
  (t, theme) => {
    const d = t.getByTestId('d', HID);
    expect(d.props.accessibilityRole).toBeUndefined();
    expect(d.props.accessibilityLabel).toBeUndefined();
    expect(d.props.accessible).not.toBe(true);
    expect(d.props.accessibilityElementsHidden).toBe(true);
    expect(d.props.importantForAccessibility).toBe('no-hide-descendants');
    const s = flat(d.props.style);
    expect(s.height).toBe(1);
    expect(s.backgroundColor).toBe(theme.c.line);
  });

eachTheme('CG-9.2 label renders as scalable, readable text, not a control',
  () => <Divider label="or" testID="d" />,
  (t, theme) => {
    const word = t.getByText('or');
    expect(flat(word.props.style).color).toBe(theme.c.muted);
    expect(contrast(theme.c.muted, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(t.getByTestId('d', HID).props.accessibilityElementsHidden).not.toBe(true);
    expect(t.getByTestId('d', HID).props.accessibilityRole).toBeUndefined();
    expectScalable(t);
  });

describe('CG-9.3 orientation and inset', () => {
  it('CG-9.3 vertical is a full-height 1 pt rule in the line color', () => {
    const t = render(<ThemeProvider><Divider orientation="vertical" testID="d" /></ThemeProvider>);
    const s = flat(t.getByTestId('d', HID).props.style);
    expect(s.width).toBe(1);
    expect(s.alignSelf).toBe('stretch');
    expect(t.getByTestId('d', HID).props.accessibilityElementsHidden).toBe(true);
  });
  it('CG-9.3 inset indents by SPACE.md on the start side (so it flips in right-to-left)', () => {
    const t = render(<ThemeProvider><Divider inset testID="d" /></ThemeProvider>);
    const s = flat(t.getByTestId('d', HID).props.style);
    expect(s.marginStart).toBe(SPACE.md);
    expect(s.marginLeft).toBeUndefined();
  });
  it('CG-9.3 no inset by default', () => {
    const t = render(<ThemeProvider><Divider testID="d" /></ThemeProvider>);
    expect(flat(t.getByTestId('d', HID).props.style).marginStart ?? 0).toBe(0);
  });
});
