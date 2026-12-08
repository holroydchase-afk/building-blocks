// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-20.1..CG-20.4 OTP input (SPEC-COMPONENT-GAPS batch P11). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// OtpInput({ label, length? = 6, value, onChange, onComplete?, error?, testID? }), controlled.
//   ONE real TextInput `${testID}` named `${label}, ${length} digits` (accessibilityLabel), keyboardType number-pad,
//   textContentType "oneTimeCode", autoComplete "sms-otp", aria-invalid = !!error, no maxLength (the component trims paste itself),
//   drawn over `length` boxes `${testID}-box-${i}` that are decoration (accessibilityElementsHidden, importantForAccessibility
//   "no-hide-descendants", aria-hidden). A visible label Txt above (headline), like Field. Digit i of `value` is drawn in box i.
//   onChangeText(t): digits = t with every non-digit removed, cut to `length`; onChange(digits) when it differs from `value`.
//   onComplete(digits) fires when digits reach `length` and the field was not already complete; leaving full length (edit) re-arms it.
//   Boxes: minHeight theme.minTarget, border c.tabLine width 1 (3:1 on page and surface); digit text c.ink. The active box
//   (index min(value.length, length-1)) while the input is focused: border c.accent width 2. error: every box border c.dangerText
//   width 2 (wins over focus) and Field's alert (role alert, polite live region) with the words under the boxes.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, OtpInput, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const input = () => screen.getByTestId('otp');
// the boxes are hidden from screen readers on purpose, so queries must ask for hidden elements
const H = { includeHiddenElements: true };
const box = (i: number) => screen.getByTestId(`otp-box-${i}`, H);
const noop = () => {};
const change = (t: string) => fireEvent.changeText(input(), t);

eachTheme('CG-20.1/20.3/20.4 OtpInput: one named input, hidden boxes, hints, 44 pt, contrast', () => <OtpInput label="Code" value="12" onChange={noop} testID="otp" />, (tree, theme) => {
  const field = tree.getByTestId('otp');
  expect(field.props.accessibilityLabel).toBe('Code, 6 digits');
  expect(tree.getByText('Code')).toBeTruthy();
  expect(tree.queryAllByLabelText(/Code/)).toHaveLength(1);
  expect(field.props.textContentType).toBe('oneTimeCode');
  expect(field.props.autoComplete).toBe('sms-otp');
  expect(field.props.keyboardType).toBe('number-pad');
  for (let i = 0; i < 6; i++) {
    const b = tree.getByTestId(`otp-box-${i}`, H);
    expect(b.props.accessibilityElementsHidden).toBe(true);
    expect(b.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(b.props['aria-hidden']).toBe(true);
    expect(flat(b.props.style).minHeight).toBe(theme.minTarget);
  }
  const edge = flat(tree.getByTestId('otp-box-5', H).props.style).borderColor as string;
  expect(edge).toBe(theme.c.tabLine);
  expect(contrast(edge, theme.c.bg)).toBeGreaterThanOrEqual(3);
  expect(contrast(edge, theme.c.surface)).toBeGreaterThanOrEqual(3);
  const digit = tree.getByText('1', H);
  expect(flat(digit.props.style).color).toBe(theme.c.ink);
  expect(contrast(theme.c.ink, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(theme.c.ink, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
});

eachTheme('CG-20.3/20.4 OtpInput error ring: danger edge on every box, alert words, invalid', () => <OtpInput label="Code" value="12" onChange={noop} error="That code is wrong" testID="otp" />, (tree, theme) => {
  expect(tree.getByRole('alert')).toBeTruthy();
  expect(tree.getByText('That code is wrong')).toBeTruthy();
  expect(tree.getByTestId('otp').props['aria-invalid']).toBe(true);
  for (let i = 0; i < 6; i++) {
    const s = flat(tree.getByTestId(`otp-box-${i}`, H).props.style);
    expect(s.borderColor).toBe(theme.c.dangerText);
    expect(s.borderWidth).toBe(2);
  }
  expect(contrast(theme.c.dangerText, theme.c.bg)).toBeGreaterThanOrEqual(3);
});

describe('CG-20.1 structure', () => {
  it('draws `length` boxes (default 6) and the digits of value, one per box', () => {
    render(<P><OtpInput label="Code" value="123" onChange={noop} testID="otp" /></P>);
    expect(screen.queryByTestId('otp-box-5', H)).toBeTruthy();
    expect(screen.queryByTestId('otp-box-6', H)).toBeNull();
    expect(screen.getByText('1', H)).toBeTruthy();
    expect(screen.getByText('3', H)).toBeTruthy();
  });
  it('length 4 draws 4 boxes and says "4 digits"', () => {
    render(<P><OtpInput label="PIN" length={4} value="" onChange={noop} testID="otp" /></P>);
    expect(screen.queryByTestId('otp-box-3', H)).toBeTruthy();
    expect(screen.queryByTestId('otp-box-4', H)).toBeNull();
    expect(input().props.accessibilityLabel).toBe('PIN, 4 digits');
  });
  it('without an error there is no alert and aria-invalid is false', () => {
    render(<P><OtpInput label="Code" value="" onChange={noop} testID="otp" /></P>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input().props['aria-invalid']).toBe(false);
  });
  it('the input sets no maxLength (paste is trimmed by the component)', () => {
    render(<P><OtpInput label="Code" value="" onChange={noop} testID="otp" /></P>);
    expect(input().props.maxLength).toBeUndefined();
  });
});

describe('CG-20.2 digits only, paste trimmed, onComplete once per full value', () => {
  const setup = (value = '') => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    const ui = (v: string) => <P><OtpInput label="Code" value={v} onChange={onChange} onComplete={onComplete} testID="otp" /></P>;
    const t = render(ui(value));
    return { onChange, onComplete, rerender: (v: string) => t.rerender(ui(v)) };
  };
  it('removes letters and spaces', () => {
    const { onChange } = setup();
    change('1a2 b3-');
    expect(onChange).toHaveBeenLastCalledWith('123');
  });
  it('trims a pasted code longer than length to length', () => {
    const { onChange } = setup();
    change('12345678');
    expect(onChange).toHaveBeenLastCalledWith('123456');
  });
  it('a pasted code with separators ("123 456") becomes the 6 digits', () => {
    const { onChange } = setup();
    change('123 456');
    expect(onChange).toHaveBeenLastCalledWith('123456');
  });
  it('does not call onChange when nothing changes (letters only on an empty field)', () => {
    const { onChange } = setup();
    change('abc');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('onComplete fires once at full length with the code', () => {
    const { onComplete, rerender } = setup('12345');
    change('123456');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('123456');
    rerender('123456');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
  it('a paste into an empty field completes once', () => {
    const { onComplete } = setup();
    change('987654321');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('987654');
  });
  it('typing the same full code again without leaving full length does not fire twice', () => {
    const { onComplete, rerender } = setup('12345');
    change('123456'); rerender('123456');
    change('1234567'); // more digits, still full
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
  it('fires again after an edit and a refill', () => {
    const { onComplete, rerender } = setup('12345');
    change('123456'); rerender('123456');
    change('12345'); rerender('12345');
    change('123459'); rerender('123459');
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenLastCalledWith('123459');
  });
  it('never fires below full length', () => {
    const { onComplete } = setup();
    change('12345');
    expect(onComplete).not.toHaveBeenCalled();
  });
  it('works without onComplete', () => {
    render(<P><OtpInput label="Code" value="12345" onChange={noop} testID="otp" /></P>);
    expect(() => change('123456')).not.toThrow();
  });
});

describe('CG-20.3 focus: the active box rings in the accent, as Field does on the web', () => {
  it.each([['ios'], ['web']])('os %s: focusing marks box index value.length with a 2 pt accent edge; blur clears it', (os) => {
    render(<P os={os}><OtpInput label="Code" value="12" onChange={noop} testID="otp" /></P>);
    const before = flat(box(2).props.style);
    expect(before.borderWidth).toBe(1);
    fireEvent(input(), 'focus');
    const { buildTheme } = require('../theme') as typeof import('../theme');
    const accent = buildTheme({ os } as never).c.accent;
    expect(flat(box(2).props.style)).toMatchObject({ borderColor: accent, borderWidth: 2 });
    expect(flat(box(1).props.style).borderWidth).toBe(1);
    fireEvent(input(), 'blur');
    expect(flat(box(2).props.style).borderWidth).toBe(1);
  });
  it('a full code rings the last box', () => {
    render(<P><OtpInput label="Code" value="123456" onChange={noop} testID="otp" /></P>);
    fireEvent(input(), 'focus');
    expect(flat(box(5).props.style).borderWidth).toBe(2);
  });
  it('an error wins over focus', () => {
    render(<P><OtpInput label="Code" value="12" onChange={noop} error="Wrong" testID="otp" /></P>);
    fireEvent(input(), 'focus');
    const { buildTheme } = require('../theme') as typeof import('../theme');
    expect(flat(box(2).props.style).borderColor).toBe(buildTheme().c.dangerText);
  });
});

// UX-R1 (ux-reviewer, P1): react-native-web logs an error for the style property `direction`. The code must read left to right
// even in a right-to-left layout, so the boxes row reverses its own flex direction instead.
describe('UX-R1 boxes read left to right in every layout without the `direction` style', () => {
  type J = { props?: Record<string, unknown>; children?: unknown };
  const walk = (n: unknown, f: (j: J) => void): void => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach((x) => walk(x, f)); return; }
    const j = n as J; f(j); walk(j.children, f);
  };
  afterEach(() => { (require('react-native').I18nManager as { isRTL: boolean }).isRTL = false; });
  it('no element sets a `direction` style', () => {
    render(<P><OtpInput label="Code" value="12" onChange={noop} testID="otp" /></P>);
    const found: string[] = [];
    walk(screen.toJSON(), (j) => { if ('direction' in flat(j.props?.style)) found.push('direction'); });
    expect(found).toEqual([]);
  });
  it.each([[false, 'row'], [true, 'row-reverse']])('isRTL %s: the boxes row is flexDirection %s', (rtl, want) => {
    (require('react-native').I18nManager as { isRTL: boolean }).isRTL = rtl as boolean;
    render(<P><OtpInput label="Code" value="12" onChange={noop} testID="otp" /></P>);
    const rows: unknown[] = [];
    walk(screen.toJSON(), (j) => { if (j.props?.pointerEvents === 'none' || flat(j.props?.style).pointerEvents === 'none') rows.push(flat(j.props?.style).flexDirection); });
    expect(rows).toContain(want);
  });
});
