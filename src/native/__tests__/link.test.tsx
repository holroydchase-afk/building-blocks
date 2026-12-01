// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-10 Link (SPEC-COMPONENT-GAPS P1). Written first (red) by qa-tdd, 2026-12-01.
import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { Linking, StyleSheet } from 'react-native';
import { contrast, Link, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const noop = () => {};

eachTheme('CG-10.1 role link, name = text; external appends "opens in browser"',
  () => <><Link onPress={noop} testID="a">Read more</Link><Link href="https://example.com" external testID="b">Our site</Link></>,
  (t) => {
    expect(t.getByTestId('a').props.accessibilityRole).toBe('link');
    expect(t.getByTestId('a').props.accessibilityLabel).toBe('Read more');
    expect(t.getByTestId('b').props.accessibilityRole).toBe('link');
    expect(t.getByTestId('b').props.accessibilityLabel).toBe('Our site, opens in browser');
    expectLabelled(t);
    expectScalable(t);
  });

eachTheme('CG-10.2 underlined, accent text at 4.5:1 on the page and on a card',
  () => <Link onPress={noop}>Read more</Link>,
  (t, theme) => {
    const s = flat(t.getByText('Read more').props.style);
    expect(s.textDecorationLine).toBe('underline');
    expect(s.color).toBe(theme.c.accent);
    expect(contrast(theme.c.accent, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme.c.accent, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
  });

eachTheme('CG-10.2 ink tone is underlined ink',
  () => <Link onPress={noop} tone="ink">Read more</Link>,
  (t, theme) => {
    const s = flat(t.getByText('Read more').props.style);
    expect(s.textDecorationLine).toBe('underline');
    expect(s.color).toBe(theme.c.ink);
  });

eachTheme('CG-10.3 a block link reaches minTarget; an inline link reaches it with hitSlop',
  () => <><Link onPress={noop} testID="block">Block</Link><Link onPress={noop} inline testID="inline">Inline</Link></>,
  (t, theme) => {
    expectTargets(t, theme.minTarget);
    expect(flat(t.getByTestId('block').props.style).minHeight).toBe(theme.minTarget);
    expect(t.getByTestId('inline').props.hitSlop).toBeTruthy();
  });

describe('CG-10.4 press', () => {
  it('CG-10.4 onPress is called once', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><Link onPress={fn} testID="a">Go</Link></ThemeProvider>);
    fireEvent.press(t.getByTestId('a'));
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('CG-10.4 href opens through Linking.openURL once, with no other network call', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    const t = render(<ThemeProvider><Link href="https://example.com/a" testID="a">Go</Link></ThemeProvider>);
    fireEvent.press(t.getByTestId('a'));
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('https://example.com/a');
    open.mockRestore();
  });
  it('CG-10.4 one of onPress or href is required (type error otherwise)', () => {
    // @ts-expect-error neither onPress nor href
    const bad = <Link>Nothing</Link>;
    // @ts-expect-error both onPress and href
    const both = <Link onPress={noop} href="https://example.com">Both</Link>;
    expect(bad).toBeTruthy();
    expect(both).toBeTruthy();
  });
});
