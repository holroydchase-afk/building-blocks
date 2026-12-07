// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PF-1..PF-5: PasswordField layout and disabled behaviour (coverage gap, was 78%): the Show/Hide button sits over the
// end of the box, the text never runs under it, the caller's onLayout and style still apply, disabled means no toggle.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { PasswordField, SPACE, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const layout = (width: number, height: number, y = 0) => ({ nativeEvent: { layout: { x: 0, y, width, height } } });
const MARGIN = { marginTop: 7 };
const input = () => screen.getByLabelText('Password');

describe('PasswordField layout', () => {
  it('PF-1 the toggle box is pinned over the field box (top and height from the field layout)', () => {
    render(<P><PasswordField label="Password" value="" onChangeText={() => {}} /></P>);
    fireEvent(input(), 'layout', layout(300, 52, 20));
    const holder = screen.UNSAFE_root.findAll((n: { props: Record<string, unknown> }) => n.props.pointerEvents === 'box-none')[0]!;
    const s = flat(holder.props.style);
    expect(s.top).toBe(20);
    expect(s.height).toBe(52);
    expect(s.position).toBe('absolute');
    expect(s.right).toBe(0);
  });
  it('PF-2 the input reserves the toggle width plus SPACE.sm on the right so text never runs under the button', () => {
    render(<P><PasswordField label="Password" value="" onChangeText={() => {}} /></P>);
    expect(flat(input().props.style).paddingRight).toBe(SPACE.sm);
    const holder = screen.UNSAFE_root.findAll((n: { props: Record<string, unknown> }) => n.props.pointerEvents === 'box-none')[0]!;
    fireEvent(holder, 'layout', layout(64, 52));
    expect(flat(input().props.style).paddingRight).toBe(64 + SPACE.sm);
  });
  it('PF-3 the caller onLayout still fires, and the caller style is merged (not replaced)', () => {
    const onLayout = jest.fn();
    render(<P><PasswordField label="Password" value="" onChangeText={() => {}} onLayout={onLayout} style={MARGIN} /></P>);
    fireEvent(input(), 'layout', layout(300, 52));
    expect(onLayout).toHaveBeenCalledTimes(1);
    const s = flat(input().props.style);
    expect(s.marginTop).toBe(7);
    expect(s.paddingRight).toBe(SPACE.sm);
  });
});

describe('PasswordField disabled', () => {
  it('PF-4 a disabled field has a disabled toggle that does not unmask', () => {
    render(<P><PasswordField label="Password" value="x" disabled onChangeText={() => {}} /></P>);
    const b = screen.getByRole('button', { name: 'Show Password' });
    expect(b.props.accessibilityState?.disabled ?? b.props['aria-disabled']).toBeTruthy();
    fireEvent.press(b);
    expect(input().props.secureTextEntry).toBe(true);
  });
  it('PF-5 caller props cannot turn masking off (secureTextEntry follows the toggle only)', () => {
    render(<P><PasswordField label="Password" value="x" {...({ secureTextEntry: false } as object)} onChangeText={() => {}} /></P>);
    expect(input().props.secureTextEntry).toBe(true);
  });
});
