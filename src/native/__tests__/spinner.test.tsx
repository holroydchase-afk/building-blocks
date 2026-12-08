// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-8 Spinner (SPEC-COMPONENT-GAPS P1). Written first (red) by qa-tdd, 2026-12-01.
import { render } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, ActivityIndicator } from 'react-native';
import { contrast, Spinner, ThemeProvider } from '..';
import { eachTheme, expectScalable } from './modes';

let announce: jest.SpyInstance;
beforeEach(() => { announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); });
afterEach(() => { announce.mockRestore(); });

eachTheme('CG-8.1 name = label, busy, polite live region, role progressbar',
  () => <Spinner label="Loading messages" testID="sp" />,
  (t) => {
    const sp = t.getByTestId('sp');
    expect(sp.props.accessibilityRole).toBe('progressbar');
    expect(sp.props.accessibilityLabel).toBe('Loading messages');
    expect(sp.props.accessibilityState.busy).toBe(true);
    expect(sp.props.accessibilityLiveRegion).toBe('polite');
    expect(t.queryByText('Loading messages')).toBeNull(); // not drawn unless asked
    expectScalable(t);
  });

describe('CG-8.1 announced once on mount', () => {
  it('CG-8.1 announces the label once, and not again on re-render', () => {
    const t = render(<ThemeProvider><Spinner label="Loading messages" /></ThemeProvider>);
    t.rerender(<ThemeProvider><Spinner label="Loading messages" /></ThemeProvider>);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Loading messages');
  });
});

describe('CG-8.2 drawn label', () => {
  it('CG-8.2 showLabel draws the label as text', () => {
    const t = render(<ThemeProvider><Spinner label="Loading messages" showLabel /></ThemeProvider>);
    expect(t.getByText('Loading messages')).toBeTruthy();
  });
  it('CG-8.2 with reduceMotion the label is drawn even without showLabel', () => {
    const t = render(<ThemeProvider reduceMotion><Spinner label="Loading messages" /></ThemeProvider>);
    expect(t.getByText('Loading messages')).toBeTruthy();
  });
  it('CG-8.2 size sm uses the small indicator, md the large one', () => {
    const sm = render(<ThemeProvider><Spinner label="a" size="sm" /></ThemeProvider>);
    expect(sm.UNSAFE_getByType(ActivityIndicator).props.size).toBe('small');
    const md = render(<ThemeProvider><Spinner label="a" /></ThemeProvider>);
    expect(md.UNSAFE_getByType(ActivityIndicator).props.size).toBe('large');
  });
});

eachTheme('CG-8.3 not pressable; accent ring 3:1 on the page',
  () => <Spinner label="Loading messages" testID="sp" />,
  (t, theme) => {
    expect(t.getByTestId('sp').props.onPress).toBeUndefined();
    expect(t.getByTestId('sp').props.onClick).toBeUndefined();
    expect(t.UNSAFE_getByType(ActivityIndicator).props.color).toBe(theme.c.accent);
    expect(contrast(theme.c.accent, theme.c.bg)).toBeGreaterThanOrEqual(3);
    const roles = t.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole && n.props.accessibilityRole !== 'progressbar');
    expect(roles).toEqual([]);
  });
