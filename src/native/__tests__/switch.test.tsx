// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-3 Switch (SPEC-COMPONENT-GAPS P1). Written first (red) by qa-tdd, 2026-12-01. Easy view is out of scope.
import { fireEvent, render, type RenderResult } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Switch as RNSwitch } from 'react-native';
import { contrast, Switch } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
/** The prop the web build reads: Pressable folds it into the host's accessibilityState, so look at the element that was given it. */
const ariaChecked = (t: RenderResult) => [true, false].find((v) => t.UNSAFE_queryAllByProps({ 'aria-checked': v }).length > 0);

eachTheme('CG-3.1 role switch, name = label, checked and aria-checked follow value',
  () => <Switch label="Reminders" value onValueChange={noop} testID="sw" />,
  (t) => {
    const sw = t.getByTestId('sw');
    expect(sw.props.accessibilityRole).toBe('switch');
    expect(sw.props.accessibilityLabel).toBe('Reminders');
    expect(sw.props.accessibilityState.checked).toBe(true);
    expect(ariaChecked(t)).toBe(true); // Pressable folds it into the host's state; the web build reads the prop
    expectLabelled(t);
    expectScalable(t);
  });

eachTheme('CG-3.1 off state reports checked false',
  () => <Switch label="Reminders" value={false} onValueChange={noop} testID="sw" />,
  (t) => {
    expect(t.getByTestId('sw').props.accessibilityState.checked).toBe(false);
    expect(ariaChecked(t)).toBe(false);
  });

eachTheme('CG-3.3 hit area at least minTarget and the On/Off word is visible by default',
  () => <Switch label="Reminders" value onValueChange={noop} testID="sw" />,
  (t, theme) => {
    expectTargets(t, theme.minTarget);
    expect(flat(t.getByTestId('sw').props.style).minHeight).toBe(theme.minTarget);
    expect(t.getByText('On')).toBeTruthy();
    expect(t.getByText('Reminders')).toBeTruthy();
  });

describe('CG-3.2 toggling', () => {
  it('CG-3.2 pressing the control calls onValueChange(!value) once', () => {
    const fn = jest.fn();
    const t = render(<Switch label="Reminders" value={false} onValueChange={fn} testID="sw" />);
    fireEvent.press(t.getByTestId('sw'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(true);
  });
  it('CG-3.2 pressing the label toggles from on to off, once', () => {
    const fn = jest.fn();
    const t = render(<Switch label="Reminders" value onValueChange={fn} />);
    fireEvent.press(t.getByText('Reminders'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(false);
  });
  it('CG-3.2 disabled does not call, and stays readable (no fade)', () => {
    const fn = jest.fn();
    const t = render(<Switch label="Reminders" value={false} disabled onValueChange={fn} testID="sw" />);
    fireEvent.press(t.getByTestId('sw'));
    fireEvent.press(t.getByText('Reminders'));
    expect(fn).not.toHaveBeenCalled();
    expect(t.getByTestId('sw').props.accessibilityState.disabled).toBe(true);
    const s = flat(t.getByTestId('sw').props.style);
    expect(s.opacity === undefined || s.opacity === 1).toBe(true);
  });
});

describe('CG-3.3 showWord', () => {
  it('CG-3.3 showWord false hides the word but keeps the label', () => {
    const t = render(<Switch label="Reminders" value showWord={false} onValueChange={noop} />);
    expect(t.queryByText('On')).toBeNull();
    expect(t.getByText('Reminders')).toBeTruthy();
  });
});

eachTheme('CG-3.4 off track 3:1 against the page; on track 3:1 too',
  () => <Switch label="Reminders" value={false} onValueChange={noop} />,
  (t, theme) => {
    const track = t.UNSAFE_getByType(RNSwitch).props.trackColor as { true: string; false: string };
    expect(contrast(track.false, theme.c.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(track.true, theme.c.bg)).toBeGreaterThanOrEqual(3);
    expect(t.UNSAFE_getByType(RNSwitch).props.thumbColor).toBeTruthy();
  });
