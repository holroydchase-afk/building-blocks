// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-24.1..CG-24.3 Rating (SPEC-COMPONENT-GAPS batch P10). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Rating({ label, value, onChange?, max? = 5, readOnly?, allowClear?, testID? }). value is clamped to 0..max and rounded; NaN is 0.
//   Read-only (readOnly, or no onChange): ONE accessible element `${testID}` (role "image", label `${label}, ${now} of ${max}`), no buttons.
//   Interactive: container `${testID}` (role "adjustable", label = label, accessibilityValue { min: 0, max, now, text: `${now} of ${max}` },
//   accessibilityActions increment/decrement) holding one button per mark `${testID}-mark-${n}` (label `${n} of ${max}`,
//   state selected for n === now). Increment/decrement move by 1 and call onChange only when the number changes (lower bound 1,
//   or 0 with allowClear). Pressing mark n calls onChange(n); pressing the current value does nothing, or onChange(0) with allowClear.
//   Marks are drawn: n <= now filled (backgroundColor c.accent), others empty (transparent) and every mark has a c.accent outline
//   (borderWidth > 0), so fill-vs-empty is shape, not only colour. The text `${now} of ${max}` and the label are visible.
//   Every mark's hit area is at least theme.minTarget.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, Rating, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const mark = (n: number) => screen.getByTestId(`r-mark-${n}`);

describe('CG-24.1 read-only is one element with the spoken value', () => {
  it('exposes a single image named "label, 4 of 5" and no buttons', () => {
    render(<P><Rating label="Quality" value={4} readOnly testID="r" /></P>);
    const el = screen.getByTestId('r');
    expect(el.props.accessibilityRole).toBe('image');
    expect(el.props.accessibilityLabel).toBe('Quality, 4 of 5');
    expect(el.props.accessible).toBe(true);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
  it('is read-only too when no onChange is given', () => {
    render(<P><Rating label="Quality" value={2} testID="r" /></P>);
    expect(screen.getByTestId('r').props.accessibilityLabel).toBe('Quality, 2 of 5');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
  it('draws the value as text, not only marks', () => {
    render(<P><Rating label="Quality" value={4} readOnly testID="r" /></P>);
    expect(screen.getByText('4 of 5', { includeHiddenElements: true })).toBeTruthy();
  });
  it.each([[7, 5], [-2, 0], [Number.NaN, 0], [3.6, 4], [Infinity, 5]])('value %s is spoken as %s', (v, now) => {
    render(<P><Rating label="Quality" value={v} readOnly testID="r" /></P>);
    expect(screen.getByTestId('r').props.accessibilityLabel).toBe(`Quality, ${now} of 5`);
  });
  it('max changes the scale', () => {
    render(<P><Rating label="Quality" value={3} max={10} readOnly testID="r" /></P>);
    expect(screen.getByTestId('r').props.accessibilityLabel).toBe('Quality, 3 of 10');
  });
  it('interactive: adjustable container with value, plus one labelled button per mark', () => {
    render(<P><Rating label="Quality" value={3} onChange={() => {}} testID="r" /></P>);
    const el = screen.getByTestId('r');
    expect(el.props.accessibilityRole).toBe('adjustable');
    expect(el.props.accessibilityLabel).toBe('Quality');
    expect(el.props.accessibilityValue).toEqual({ min: 0, max: 5, now: 3, text: '3 of 5' });
    expect(el.props.accessibilityActions.map((a: { name: string }) => a.name).sort()).toEqual(['decrement', 'increment']);
    expect(screen.getAllByRole('button')).toHaveLength(5);
    for (const n of [1, 2, 3, 4, 5]) expect(screen.getByLabelText(`${n} of 5`)).toBeTruthy();
    expect(mark(3).props.accessibilityState.selected).toBe(true);
    expect(mark(2).props.accessibilityState.selected).toBeFalsy();
  });
});

describe('CG-24.2 pressing a mark calls onChange(n)', () => {
  it('calls onChange with the mark number', () => {
    const onChange = jest.fn();
    render(<P><Rating label="Quality" value={2} onChange={onChange} testID="r" /></P>);
    fireEvent.press(mark(4));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(4);
  });
  it('pressing the current value does not clear it', () => {
    const onChange = jest.fn();
    render(<P><Rating label="Quality" value={3} onChange={onChange} testID="r" /></P>);
    fireEvent.press(mark(3));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('allowClear: pressing the current value calls onChange(0)', () => {
    const onChange = jest.fn();
    render(<P><Rating label="Quality" value={3} onChange={onChange} allowClear testID="r" /></P>);
    fireEvent.press(mark(3));
    expect(onChange).toHaveBeenCalledWith(0);
  });
  it('increment and decrement move by one and stop at the ends', () => {
    const onChange = jest.fn();
    const { rerender } = render(<P><Rating label="Quality" value={3} onChange={onChange} testID="r" /></P>);
    fireEvent(screen.getByTestId('r'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenLastCalledWith(4);
    fireEvent(screen.getByTestId('r'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenLastCalledWith(2);
    onChange.mockClear();
    rerender(<P><Rating label="Quality" value={5} onChange={onChange} testID="r" /></P>);
    fireEvent(screen.getByTestId('r'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).not.toHaveBeenCalled();
    rerender(<P><Rating label="Quality" value={1} onChange={onChange} testID="r" /></P>);
    fireEvent(screen.getByTestId('r'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).not.toHaveBeenCalled();
  });
  it('allowClear lets decrement reach 0', () => {
    const onChange = jest.fn();
    render(<P><Rating label="Quality" value={1} onChange={onChange} allowClear testID="r" /></P>);
    fireEvent(screen.getByTestId('r'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenCalledWith(0);
  });
  it('read-only never calls onChange', () => {
    const onChange = jest.fn();
    render(<P><Rating label="Quality" value={2} onChange={onChange} readOnly testID="r" /></P>);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });
});

eachTheme('CG-24.3 marks reach minTarget; filled vs empty by fill AND outline, 3:1 in every theme and mode', () => <Rating label="Quality" value={3} onChange={() => {}} testID="r" />, (tree, theme) => {
  expectTargets(tree, theme.minTarget);
  expectLabelled(tree);
  expectScalable(tree);
  const dot = (n: number) => flat(tree.getByTestId(`r-dot-${n}`).props.style);
  expect(dot(3).backgroundColor).toBe(theme.c.accent);
  expect(dot(4).backgroundColor).not.toBe(theme.c.accent);
  for (const n of [3, 4]) {
    expect(Number(dot(n).borderWidth)).toBeGreaterThan(0);
    expect(dot(n).borderColor).toBe(theme.c.accent);
    expect(contrast(String(dot(n).borderColor), theme.c.bg)).toBeGreaterThanOrEqual(3);
  }
  expect(tree.getByText('3 of 5')).toBeTruthy();
});

eachTheme('CG-24.3 read-only text is readable and scalable', () => <Rating label="Quality" value={4} readOnly testID="r" />, (tree, theme) => {
  expectScalable(tree);
  expect(contrast(theme.c.ink, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
  expect(tree.getByTestId('r').props.accessibilityLabel).toBe('Quality, 4 of 5');
});
