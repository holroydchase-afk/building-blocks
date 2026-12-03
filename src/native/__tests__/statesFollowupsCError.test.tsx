// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR C (M2.3), BUG-10 red: Combobox and InputGroup tie their error to the input (CS2-15).
import { render, screen } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { Combobox, InputGroup, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const noop = () => {};
const SRC = path.join(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const componentSource = (name: string): string => {
  const own = path.join(SRC, 'components', `${name}.tsx`);
  return fs.existsSync(own) ? fs.readFileSync(own, 'utf8') : read('kit.tsx');
};
type Entry = { pressed: string; disabled: string; busy: string; focus: string; error: string };
const coverage = () => (require('../stateCoverage') as { STATE_COVERAGE: Record<string, Entry> }).STATE_COVERAGE;

describe('CS2-15 Combobox and InputGroup tie their error to the input', () => {
  const cases: Array<[string, (error: string | undefined) => React.ReactElement, string]> = [
    ['Combobox', (error) => el(Combobox, { label: 'Fruit', value: null, options: [{ value: 'a', label: 'Apple' }], onChange: noop, error }) as React.ReactElement, 'Fruit'],
    ['InputGroup', (error) => el(InputGroup, { label: 'Email', value: '', onChangeText: noop, error }) as React.ReactElement, 'Email'],
  ];
  const alerts = () => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && (n.props.role === 'alert' || n.props.accessibilityRole === 'alert'));
  it.each(cases)('CS2-15 %s with error "Required": 1 alert shows it, the input is aria-invalid with the hint "Required"', (_n, ui, label) => {
    render(<P>{ui('Required')}</P>);
    expect(alerts()).toHaveLength(1);
    expect(screen.getAllByText('Required')).toHaveLength(1);
    const input = screen.getByLabelText(label);
    expect(input.props['aria-invalid']).toBe(true);
    expect(input.props.accessibilityHint).toBe('Required');
  });
  it.each(cases)('CS2-15 %s with error "": 0 alerts, valid, no hint', (_n, ui, label) => {
    render(<P>{ui('')}</P>);
    expect(alerts()).toHaveLength(0);
    const input = screen.getByLabelText(label);
    expect(input.props['aria-invalid']).toBe(false);
    expect(input.props.accessibilityHint).toBeUndefined();
  });
  it.each(cases)('CS2-15 %s with no error: 0 alerts', (_n, ui) => {
    render(<P>{ui(undefined)}</P>);
    expect(alerts()).toHaveLength(0);
  });
  it('CS2-15 InputGroup keeps its addon words in the hint when there is no error, and the error wins when there is one', () => {
    const { rerender } = render(<P>{el(InputGroup, { label: 'Price', value: '', onChangeText: noop, start: { kind: 'text', text: 'USD' } })}</P>);
    expect(screen.getByLabelText('Price').props.accessibilityHint).toBe('USD');
    rerender(<P>{el(InputGroup, { label: 'Price', value: '', onChangeText: noop, start: { kind: 'text', text: 'USD' }, error: 'Too high' })}</P>);
    expect(String(screen.getByLabelText('Price').props.accessibilityHint)).toContain('Too high');
  });
  it('CS2-15 on the web the error is linked by aria-describedby to the alert id', () => {
    render(<P os="web">{cases[0]![1]('Required')}</P>);
    const input = screen.getByLabelText('Fruit');
    expect(typeof input.props['aria-describedby']).toBe('string');
    const alert = alerts()[0]!;
    expect(alert.props.id).toBe(input.props['aria-describedby']);
  });

  const NO_ERROR_PROP = Object.keys(coverage()).filter((n) => /^\s*n\/a/i.test(coverage()[n]!.error));
  it.each(NO_ERROR_PROP)('CS2-15 %s: error is "n/a" only if its source declares 0 `error?:`', (name) => {
    expect(coverage()[name]!.error).toMatch(/no error/i);
    if (fs.existsSync(path.join(SRC, 'components', `${name}.tsx`))) expect((componentSource(name).match(/\berror\?\s*:/g) ?? []).length).toBe(0);
  });
  const WITH_ERROR = ['Select', 'DatePicker', 'Combobox', 'InputGroup', 'OtpInput'];
  it.each(WITH_ERROR)('CS2-15 %s declares error?: and its error entry is not n/a', (name) => {
    expect(componentSource(name)).toMatch(/\berror\?\s*:\s*string/);
    expect(coverage()[name]!.error).not.toMatch(/^\s*n\/a/i);
  });
});

