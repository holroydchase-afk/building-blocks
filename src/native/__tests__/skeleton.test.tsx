// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-16.1..CG-16.3 Skeleton (SPEC-COMPONENT-GAPS batch P5). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Skeleton({ variant? = 'text' | 'rect' | 'round', lines? = 1, width?, height?, testID }): a placeholder that is never announced.
// Root (testID): accessibilityElementsHidden, importantForAccessibility "no-hide-descendants", aria-hidden; not `accessible`, no role, no text.
// Every bar has backgroundColor c.fill; the root itself is an Animated.View whose opacity pulses with ONE Animated.loop (any number of lines).
//   With theme.reduceMotion there is no Animated.loop or timing at all and the opacity stays 1. The loop stops on unmount.
// text: `lines` bars (testID `${testID}-line-${i}` from 0), lines clamped to >= 1 and floored to an integer. Each bar is as tall as the
//   body font size times the phone's fontScale; the gap between bars (style gap on the root) is (body lineHeight - fontSize) * fontScale,
//   so the rhythm follows the type scale (easy view or not). With lines > 1 the last bar is LAST_LINE_WIDTH ('60%') wide, the others
//   '100%'; `width` (number or percent string) sets the width of the whole block instead of '100%'.
// rect: one bar `${testID}-bar`, width default '100%', height default theme.minTarget * 2; both overridable; corners RADIUS.medium.
// round: one bar `${testID}-bar`, a circle: width = height = width ?? height ?? theme.minTarget, borderRadius RADIUS.pill.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { RADIUS, Skeleton, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { eachTheme, expectLabelled, expectScalable } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const withFontScale = (fontScale: number) => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
};
afterEach(() => { jest.restoreAllMocks(); });
const H = { includeHiddenElements: true } as const;
const line = (i: number) => screen.getByTestId(`s-line-${i}`, H);
const bar = () => screen.getByTestId('s-bar', H);

describe('CG-16.1 hidden from the accessibility tree; no role', () => {
  it.each([['text'], ['rect'], ['round']] as const)('%s is hidden, not accessible, no role, no words', (variant) => {
    render(<P><Skeleton variant={variant} testID="s" /></P>);
    const root = screen.getByTestId('s', H);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(root.props['aria-hidden']).toBe(true);
    expect(root.props.accessible).not.toBe(true);
    expect(root.props.accessibilityRole).toBeUndefined();
    expect(screen.queryByTestId('s')).toBeNull(); // the default queries skip it
    expect(screen.UNSAFE_queryAllByType(require('react-native').Text)).toHaveLength(0);
  });
  it('defaults to a single text line', () => {
    render(<P><Skeleton testID="s" /></P>);
    expect(screen.getByTestId('s-line-0', H)).toBeTruthy();
    expect(screen.queryByTestId('s-line-1', H)).toBeNull();
  });
});

describe('CG-16.2 the pulse is off with reduceMotion', () => {
  it('pulses with one loop however many lines', () => {
    const loop = jest.spyOn(Animated, 'loop');
    render(<P><Skeleton lines={4} testID="s" /></P>);
    expect(loop).toHaveBeenCalledTimes(1);
  });
  it('does not animate with reduceMotion, and the opacity stays 1', () => {
    const loop = jest.spyOn(Animated, 'loop');
    const timing = jest.spyOn(Animated, 'timing');
    render(<P reduceMotion><Skeleton lines={2} testID="s" /></P>);
    expect(loop).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
    expect(flat(screen.getByTestId('s', H).props.style).opacity ?? 1).toBe(1);
    expect(line(0)).toBeTruthy();
  });
  it('stops the loop on unmount', () => {
    const stop = jest.fn();
    jest.spyOn(Animated, 'loop').mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() } as never);
    render(<P><Skeleton testID="s" /></P>).unmount();
    expect(stop).toHaveBeenCalled();
  });
});

describe('CG-16.3 lines follow the current type scale', () => {
  it.each([[1], [2], [1.35]])('at font scale %s a bar is the body size and the gap is the leading', (fs) => {
    withFontScale(fs);
    render(<P><Skeleton lines={3} testID="s" /></P>);
    const body = buildTheme().text('body');
    for (const i of [0, 1, 2]) expect(flat(line(i).props.style).height).toBeCloseTo(Number(body.fontSize) * fs, 5);
    expect(flat(screen.getByTestId('s', H).props.style).gap).toBeCloseTo((Number(body.lineHeight) - Number(body.fontSize)) * fs, 5);
  });
  it('Easy view bars are taller than the standard ones', () => {
    withFontScale(1);
    const h = (easyView: boolean) => { const r = render(<P easyView={easyView}><Skeleton testID="s" /></P>); const v = Number(flat(line(0).props.style).height); r.unmount(); return v; };
    expect(h(true)).toBeGreaterThan(h(false));
  });
  it('the last of several lines is shorter; a single line is full width', () => {
    render(<P><Skeleton lines={3} testID="s" /></P>);
    expect(flat(line(0).props.style).width).toBe('100%');
    expect(flat(line(1).props.style).width).toBe('100%');
    expect(flat(line(2).props.style).width).toBe('60%');
  });
  it('a single line is full width', () => {
    render(<P><Skeleton testID="s" /></P>);
    expect(flat(line(0).props.style).width).toBe('100%');
  });
  it.each([[0, 1], [-3, 1], [Number.NaN, 1], [2.9, 2]])('lines %s draws %s bars', (lines, n) => {
    render(<P><Skeleton lines={lines} testID="s" /></P>);
    expect(screen.queryByTestId(`s-line-${n}`, H)).toBeNull();
    expect(screen.getByTestId(`s-line-${n - 1}`, H)).toBeTruthy();
  });
  it('width sets the width of the block', () => {
    render(<P><Skeleton lines={2} width={200} testID="s" /></P>);
    expect(flat(screen.getByTestId('s', H).props.style).width).toBe(200);
  });
});

describe('rect and round', () => {
  it('rect defaults to full width and a visible height, and takes both', () => {
    render(<P><Skeleton variant="rect" testID="s" /></P>);
    expect(flat(bar().props.style).width).toBe('100%');
    expect(flat(bar().props.style).height).toBe(buildTheme().minTarget * 2);
    expect(flat(bar().props.style).borderRadius).toBe(RADIUS.medium);
  });
  it('rect takes width and height', () => {
    render(<P><Skeleton variant="rect" width="50%" height={120} testID="s" /></P>);
    expect(flat(bar().props.style)).toMatchObject({ width: '50%', height: 120 });
  });
  it.each([[{ width: 60 }, 60], [{ height: 70 }, 70], [{ width: 50, height: 90 }, 50], [{}, buildTheme().minTarget]])('round %j is a %s circle', (props, side) => {
    render(<P><Skeleton variant="round" {...props} testID="s" /></P>);
    expect(flat(bar().props.style)).toMatchObject({ width: side, height: side, borderRadius: RADIUS.pill });
  });
});

eachTheme('CG-16.1 in every theme: placeholders on c.fill, no controls, no text', () => <><Skeleton lines={2} testID="t" /><Skeleton variant="rect" testID="r" /><Skeleton variant="round" testID="o" /></>, (tree, theme) => {
  expect(tree.queryByRole('button')).toBeNull();
  for (const id of ['t-line-0', 't-line-1', 'r-bar', 'o-bar']) expect(flat(tree.getByTestId(id, H).props.style).backgroundColor).toBe(theme.c.fill);
  expectLabelled(tree);
  expectScalable(tree);
});
