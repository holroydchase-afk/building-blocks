// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-21.1..CG-21.3 PasswordField (SPEC-COMPONENT-GAPS batch P9). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// PasswordField(Field props & { showLabel? = 'Show', hideLabel? = 'Hide' }) in src/native/components/PasswordField.tsx. Wraps Field
//   (no new input styling). The input has secureTextEntry true until the toggle is pressed. The toggle is a kit Button (role button)
//   at the end of the field; its VISIBLE word is showLabel while masked and hideLabel while shown; its accessibilityLabel is
//   `${word} ${label}` (e.g. "Show Password", "Hide Password"); target at least theme.minTarget. Defaults (the caller can override):
//   autoComplete 'password', textContentType 'password', autoCapitalize 'none', autoCorrect false. Never sets importantForAutofill
//   to 'no' or autoComplete 'off' itself. Never calls console.* and never puts the value in an accessibility prop.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { PasswordField, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const input = () => screen.getByLabelText('Password');
afterEach(() => { jest.restoreAllMocks(); });

eachTheme('CG-21.1 PasswordField renders Field: visible label, name, error alert, masked by default', () => <PasswordField label="Password" error="Too short" value="" onChangeText={() => {}} />, (tree) => {
  expect(tree.getByText('Password')).toBeTruthy();
  const box = tree.getByLabelText('Password');
  expect(box.props.secureTextEntry).toBe(true);
  expect(box.props['aria-invalid']).toBe(true);
  expect(tree.getByRole('alert')).toBeTruthy();
  expect(tree.getByText('Too short')).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, 44);
});

describe('CG-21.1 without an error, and Field props pass through', () => {
  it('has no alert, is not invalid and masks the input', () => {
    render(<P><PasswordField label="Password" value="" onChangeText={() => {}} /></P>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input().props['aria-invalid']).toBe(false);
    expect(input().props.secureTextEntry).toBe(true);
  });
  it('passes placeholder, onChangeText and value through', () => {
    const onChangeText = jest.fn();
    render(<P><PasswordField label="Password" placeholder="At least 8" value="abc" onChangeText={onChangeText} /></P>);
    expect(input().props.placeholder).toBe('At least 8');
    expect(input().props.value).toBe('abc');
    fireEvent.changeText(input(), 'abcd');
    expect(onChangeText).toHaveBeenCalledWith('abcd');
  });
  it('underline Field prop still works (same look as Field)', () => {
    render(<P><PasswordField label="Password" underline value="" onChangeText={() => {}} /></P>);
    expect(flat(input().props.style).borderBottomWidth).toBeGreaterThan(0);
  });
});

describe('CG-21.2 the toggle is a labelled button with a visible word that flips masking and its own word', () => {
  const mount = (extra: Record<string, unknown> = {}) => render(<P><PasswordField label="Password" value="secret" onChangeText={() => {}} {...extra} /></P>);
  it('starts as a button named "Show Password" with the visible word Show', () => {
    mount();
    const b = screen.getByRole('button', { name: 'Show Password' });
    expect(b).toBeTruthy();
    expect(screen.getByText('Show')).toBeTruthy();
    expect(screen.queryByText('Hide')).toBeNull();
  });
  it('pressing it unmasks and the word and name become Hide', () => {
    mount();
    fireEvent.press(screen.getByRole('button', { name: 'Show Password' }));
    expect(input().props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: 'Hide Password' })).toBeTruthy();
    expect(screen.getByText('Hide')).toBeTruthy();
    expect(screen.queryByText('Show')).toBeNull();
  });
  it('pressing again masks again', () => {
    mount();
    fireEvent.press(screen.getByRole('button', { name: 'Show Password' }));
    fireEvent.press(screen.getByRole('button', { name: 'Hide Password' }));
    expect(input().props.secureTextEntry).toBe(true);
    expect(screen.getByText('Show')).toBeTruthy();
  });
  it('showLabel and hideLabel are the words (any language)', () => {
    mount({ showLabel: 'Mostrar', hideLabel: 'Ocultar' });
    expect(screen.getByText('Mostrar')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Mostrar Password' }));
    expect(screen.getByText('Ocultar')).toBeTruthy();
  });
  it('the toggle is the only button and keeps the value the person typed', () => {
    mount();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', { name: 'Show Password' }));
    expect(input().props.value).toBe('secret');
  });
  it('the toggle is at least minTarget tall', () => {
    mount();
    const b = screen.getByRole('button', { name: 'Show Password' });
    expect(Number(flat(b.props.style).minHeight ?? 0)).toBeGreaterThanOrEqual(44);
  });
});

describe('CG-21.3 never logs the value, keeps password autofill hints, never turns autofill off', () => {
  it('default hints for password managers', () => {
    render(<P><PasswordField label="Password" value="" onChangeText={() => {}} /></P>);
    expect(input().props.autoComplete).toBe('password');
    expect(input().props.textContentType).toBe('password');
    expect(input().props.autoCapitalize).toBe('none');
    expect(input().props.autoCorrect).toBe(false);
  });
  it('the app can ask for a new password hint instead', () => {
    render(<P><PasswordField label="Password" autoComplete="new-password" textContentType="newPassword" value="" onChangeText={() => {}} /></P>);
    expect(input().props.autoComplete).toBe('new-password');
    expect(input().props.textContentType).toBe('newPassword');
  });
  it('does not switch autofill off on its own', () => {
    render(<P><PasswordField label="Password" value="" onChangeText={() => {}} /></P>);
    expect(input().props.importantForAutofill).not.toBe('no');
    expect(input().props.importantForAutofill).not.toBe('noExcludeDescendants');
    expect(input().props.autoComplete).not.toBe('off');
  });
  it('makes no console call carrying the value while typing and toggling', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => {}));
    render(<P><PasswordField label="Password" value="hunter2-secret" onChangeText={() => {}} /></P>);
    fireEvent.changeText(input(), 'hunter2-secret!');
    fireEvent.press(screen.getByRole('button', { name: 'Show Password' }));
    fireEvent.press(screen.getByRole('button', { name: 'Hide Password' }));
    const said = spies.flatMap((s) => s.mock.calls).map((a) => a.map(String).join(' ')).join('\n');
    expect(said).not.toContain('hunter2');
  });
  it('the value is in no accessibility prop (masked or shown)', () => {
    render(<P><PasswordField label="Password" value="hunter2-secret" onChangeText={() => {}} /></P>);
    const leaks = () => screen.UNSAFE_root.findAll((n: { props: Record<string, unknown>; type: unknown }) => typeof n.type === 'string'
      && ['accessibilityLabel', 'accessibilityValue', 'accessibilityHint', 'aria-label', 'aria-valuetext'].some((k) => JSON.stringify(n.props[k] ?? '').includes('hunter2')));
    expect(leaks()).toHaveLength(0);
    fireEvent.press(screen.getByRole('button', { name: 'Show Password' }));
    expect(leaks()).toHaveLength(0);
  });
});
