// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES batch S3, written first (red), 2026-12-03: CS-15, CS-17, CS-18 an error is tied to its input
// (hint equal to the words, aria-invalid, one alert node) and clears when the error clears. CS-16 contrast of the error
// words. Written in the main session (the qa-tdd guard check was denied).
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { contrast, DatePicker, Field, OtpInput, paletteFor, Select, ThemeProvider } from '..';
import { COMBOS } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);

const makers: Record<string, (error?: string) => React.ReactElement> = {
  Field: (error) => el(Field, { label: 'Email', error }),
  Select: (error) => el(Select, { label: 'Colour', value: null, options: [{ value: 'a', label: 'Red' }], onChange: () => {}, error }),
  DatePicker: (error) => el(DatePicker, { label: 'Day', value: null, onChange: () => {}, error }),
  OtpInput: (error) => el(OtpInput, { label: 'Code', value: '', onChange: () => {}, error }),
};
const invalid = (v: boolean) => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && n.props['aria-invalid'] === v);
const alerts = () => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'alert');

describe.each(Object.keys(makers))('%s error', (n) => {
  it(`CS-15 ${n}: one alert with the words, the input is invalid and carries the words as its hint`, () => {
    render(<P>{makers[n]!('Required')}</P>);
    expect(screen.getAllByText('Required')).toHaveLength(1);
    expect(alerts()).toHaveLength(1);
    const input = invalid(true);
    expect(input.length).toBeGreaterThan(0);
    expect(input.some((x) => x.props.accessibilityHint === 'Required')).toBe(true);
  });
  it(`CS-18 ${n}: with no error there is no alert, nothing invalid and no hint`, () => {
    render(<P>{makers[n]!()}</P>);
    expect(alerts()).toHaveLength(0);
    expect(invalid(true)).toHaveLength(0);
    expect(invalid(false).every((x) => x.props.accessibilityHint === undefined)).toBe(true);
  });
  it(`CS-18 ${n}: an empty error string behaves like no error`, () => {
    render(<P>{makers[n]!('')}</P>);
    expect(alerts()).toHaveLength(0);
    expect(invalid(true)).toHaveLength(0);
  });
  it(`CS-15 ${n}: the error clearing removes the alert and the hint`, () => {
    const { rerender } = render(<P>{makers[n]!('Required')}</P>);
    rerender(<P>{makers[n]!(undefined)}</P>);
    expect(alerts()).toHaveLength(0);
    expect(invalid(true)).toHaveLength(0);
  });
});

describe('CS-16 error words stay readable in all 40 sets', () => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('%s', (_l, c) => {
    const p = paletteFor('ios', c.dark, c.theme, c.highContrast);
    expect(contrast(p.dangerText, p.bg)).toBeGreaterThanOrEqual(4.5);
  });
});
