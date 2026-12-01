// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-7.1..CG-7.3 Progress (SPEC-COMPONENT-GAPS batch P2). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Progress({ value?, label, valueText?, tone? = 'accent', testID? }): one accessible element (role progressbar, name = label).
//   value 0..1 is clamped (-x -> 0, >1 -> 1), now = Math.round(value * 100); undefined or NaN is indeterminate (no `now`).
//   accessibilityValue = { min: 0, max: 100, now?, text?: valueText }. Track `${testID}-track` is c.fill, bar `${testID}-bar` is
//   the tone colour (accent | good -> c.safe | danger -> c.danger) at width `${now}%`. valueText is drawn under the bar; without
//   it a determinate bar draws `${now}%`; indeterminate draws nothing. The label is the spoken name only, not drawn.
//   Indeterminate: an Animated.loop moves the bar; with theme.reduceMotion no animation runs (the bar sits still at a partial width).
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { contrast, Progress, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
afterEach(() => { jest.restoreAllMocks(); });
const bar = () => screen.getByTestId('p-bar');

describe('CG-7.1 role, name, value now/min/max clamped to 0..100; NaN is indeterminate', () => {
  it('is one progressbar named by its label with min 0, max 100 and now', () => {
    render(<P><Progress label="Upload" value={0.5} testID="p" /></P>);
    const el = screen.getByLabelText('Upload');
    expect(el.props.accessibilityRole).toBe('progressbar');
    expect(el.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 });
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });
  it.each([[0, 0], [0.01, 1], [0.333, 33], [0.999, 100], [1, 100], [1.5, 100], [999, 100], [-0.5, 0], [-Infinity, 0], [Infinity, 100]])('value %s gives now %s', (v, now) => {
    render(<P><Progress label="Upload" value={v} testID="p" /></P>);
    expect(screen.getByLabelText('Upload').props.accessibilityValue).toEqual({ min: 0, max: 100, now });
  });
  it.each([[undefined], [Number.NaN]])('value %s is indeterminate: no now', (v) => {
    render(<P><Progress label="Upload" value={v} testID="p" /></P>);
    const val = screen.getByLabelText('Upload').props.accessibilityValue as Record<string, unknown>;
    expect(val.min).toBe(0);
    expect(val.max).toBe(100);
    expect('now' in val && val.now !== undefined).toBe(false);
  });
  it('valueText is also the spoken text', () => {
    render(<P><Progress label="Upload" value={0.6} valueText="3 of 5" testID="p" /></P>);
    expect(screen.getByLabelText('Upload').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 60, text: '3 of 5' });
  });
  it('the label is the name only: it is not drawn', () => {
    render(<P><Progress label="Upload" value={0.5} testID="p" /></P>);
    expect(screen.queryByText('Upload')).toBeNull();
  });
  it('is not a control (no press, no label-less pressable)', () => {
    render(<P><Progress label="Upload" value={0.5} testID="p" /></P>);
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('bar width follows the value, in percent', () => {
    render(<P><Progress label="Upload" value={0.25} testID="p" /></P>);
    expect(flat(bar().props.style).width).toBe('25%');
  });
});

describe('CG-7.2 bar vs track and text, not only colour', () => {
  it('draws valueText under the bar by default', () => {
    render(<P><Progress label="Upload" value={0.6} valueText="3 of 5" testID="p" /></P>);
    expect(screen.getByText('3 of 5')).toBeTruthy();
  });
  it('without valueText a determinate bar draws its percent', () => {
    render(<P><Progress label="Upload" value={0.6} testID="p" /></P>);
    expect(screen.getByText('60%')).toBeTruthy();
  });
  it('indeterminate draws no number', () => {
    render(<P><Progress label="Upload" testID="p" /></P>);
    expect(screen.queryByText(/%/)).toBeNull();
  });
  it('tones colour the bar: accent, good, danger', () => {
    const { buildTheme } = require('../theme') as typeof import('../theme');
    const c = buildTheme().c;
    const col = (tone?: 'good' | 'danger') => { const r = render(<P><Progress label="U" value={0.5} tone={tone} testID="p" /></P>); const v = flat(bar().props.style).backgroundColor; r.unmount(); return v; };
    expect(col()).toBe(c.accent);
    expect(col('good')).toBe(c.safe);
    expect(col('danger')).toBe(c.danger);
  });
});

eachTheme('CG-7.2 bar vs track 3:1 in every theme and mode; text scales', () => <Progress label="Upload" value={0.5} valueText="3 of 5" testID="p" />, (tree, theme) => {
  const track = flat(tree.getByTestId('p-track').props.style).backgroundColor as string;
  expect(track).toBe(theme.c.fill);
  for (const color of [theme.c.accent, theme.c.safe, theme.c.danger]) expect(contrast(color, track)).toBeGreaterThanOrEqual(3);
  expect(flat(tree.getByTestId('p-bar').props.style).backgroundColor).toBe(theme.c.accent);
  expectLabelled(tree);
  expectScalable(tree);
});

describe('CG-7.3 indeterminate animation is off with reduceMotion', () => {
  it('animates when motion is allowed', () => {
    const loop = jest.spyOn(Animated, 'loop');
    render(<P><Progress label="Upload" testID="p" /></P>);
    expect(loop).toHaveBeenCalled();
  });
  it('does not animate with reduceMotion, but still shows a bar and keeps the name', () => {
    const loop = jest.spyOn(Animated, 'loop');
    const timing = jest.spyOn(Animated, 'timing');
    render(<P reduceMotion><Progress label="Upload" testID="p" /></P>);
    expect(loop).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
    expect(screen.getByTestId('p-bar')).toBeTruthy();
    expect(screen.getByLabelText('Upload')).toBeTruthy();
  });
  it('a determinate bar never animates in a loop', () => {
    const loop = jest.spyOn(Animated, 'loop');
    render(<P><Progress label="Upload" value={0.4} testID="p" /></P>);
    expect(loop).not.toHaveBeenCalled();
  });
  it('stops the loop on unmount', () => {
    const stop = jest.fn();
    jest.spyOn(Animated, 'loop').mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() } as never);
    render(<P><Progress label="Upload" testID="p" /></P>).unmount();
    expect(stop).toHaveBeenCalled();
  });
});
