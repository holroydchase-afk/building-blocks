// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES post-build edge tests from the qa-tdd review of stack S1..S4 (2026-12-03): combined
// states, busy then idle, error cleared, Android and web.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Button, contrast, Field, FAB, IconButton, OtpInput, paletteFor, PasswordField, Select, Textarea, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const icon = { sf: 'star', md: 'star' };
afterEach(() => jest.restoreAllMocks());
const OSES = ['ios', 'android', 'web'] as const;

describe.each(OSES)('combined and changing states on %s', (os) => {
  it(`CS-3 CS-9 ${os}: disabled and busy together: both states set, no press`, () => {
    const onPress = jest.fn();
    render(<P os={os}>{el(Button, { label: 'Go', onPress, disabled: true, busy: true })}</P>);
    const node = screen.getByLabelText('Go');
    expect(node.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    fireEvent.press(node);
    expect(onPress).not.toHaveBeenCalled();
  });
  it(`CS-9 ${os}: Button busy then idle presses once, label kept the whole time`, () => {
    const onPress = jest.fn();
    const { rerender } = render(<P os={os}>{el(Button, { label: 'Go', onPress, busy: true })}</P>);
    expect(screen.getByText('Go')).toBeTruthy();
    rerender(<P os={os}>{el(Button, { label: 'Go', onPress })}</P>);
    expect(screen.getByLabelText('Go').props.accessibilityState?.busy).toBeFalsy();
    fireEvent.press(screen.getByLabelText('Go'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it(`CS-9 ${os}: IconButton and FAB busy keep their word`, () => {
    render(<P os={os}>{el(IconButton, { label: 'Icon', text: 'IconWord', icon, onPress: () => {}, busy: true })}{el(FAB, { label: 'Add', icon, onPress: () => {}, busy: true })}</P>);
    expect(screen.getByText('IconWord')).toBeTruthy();
    expect(screen.getByLabelText('Add').props.accessibilityState).toMatchObject({ busy: true });
  });
});

describe('CS-17 CS-18 Textarea and PasswordField errors', () => {
  const alerts = () => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'alert');
  const invalid = () => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && n.props['aria-invalid'] === true);
  it.each([['Textarea', Textarea], ['PasswordField', PasswordField]] as const)('CS-17 %s: one alert, invalid input with the words as hint; clears', (_n, C) => {
    const { rerender } = render(<P>{el(C, { label: 'Thing', error: 'Required' })}</P>);
    expect(alerts()).toHaveLength(1);
    expect(invalid().some((x) => x.props.accessibilityHint === 'Required')).toBe(true);
    rerender(<P>{el(C, { label: 'Thing', error: '' })}</P>);
    expect(alerts()).toHaveLength(0);
    expect(invalid()).toHaveLength(0);
  });
  it('CS-15 web: aria-describedby on the input equals the alert node id', () => {
    const spy = jest.replaceProperty(Platform, 'OS', 'web');
    render(<P os="web">{el(Field, { label: 'Email', error: 'Enter an email' })}</P>);
    const alert = alerts()[0]!;
    const id = alert.props.id ?? alert.props.nativeID;
    const input = invalid()[0]!;
    expect(id).toBeTruthy();
    expect(input.props['aria-describedby']).toBe(id);
    spy.restore();
  });
  it('CS-15 ios and android: no aria-describedby is set', () => {
    render(<P os="android">{el(Field, { label: 'Email', error: 'Enter an email' })}</P>);
    expect(invalid()[0]!.props['aria-describedby']).toBeUndefined();
  });
  it('CS-16 Field error: 2 px dangerText edge, not colour alone', () => {
    render(<P>{el(Field, { label: 'Email', error: 'Enter an email' })}</P>);
    const input = invalid()[0]!;
    expect(flat(input.props.style).borderWidth).toBe(2);
    expect(flat(input.props.style).borderColor).toBe(paletteFor('ios', false).dangerText);
    expect(contrast(paletteFor('ios', false).dangerText, paletteFor('ios', false).bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('CS-12 a web field draws the ring', () => {
  it('CS-12 Field web: focus changes the edge, blur restores it, width constant', () => {
    render(<P os="web">{el(Field, { label: 'Name' })}</P>);
    const at = () => flat(screen.getByLabelText('Name').props.style);
    const w = at().borderWidth;
    const before = at().borderColor;
    fireEvent(screen.getByLabelText('Name'), 'focus');
    expect(at().borderColor).not.toBe(before);
    expect(at().borderWidth).toBe(w);
    fireEvent(screen.getByLabelText('Name'), 'blur');
    expect(at().borderColor).toBe(before);
  });
});

describe('CS-4 CS-20 disabled and error together', () => {
  it('Field disabled with an error still shows the words and is not editable', () => {
    render(<P>{el(Field, { label: 'Email', error: 'Enter an email', disabled: true })}</P>);
    expect(screen.getByText('Enter an email')).toBeTruthy();
    expect(screen.getByLabelText('Email').props.editable).toBe(false);
  });
  it('Select and OtpInput disabled keep error words', () => {
    render(<P>{el(Select, { label: 'Colour', value: null, options: [], onChange: () => {}, disabled: true, error: 'Required' })}{el(OtpInput, { label: 'Code', value: '', onChange: () => {}, disabled: true, error: 'Bad code' })}</P>);
    expect(screen.getByText('Required')).toBeTruthy();
    expect(screen.getByText('Bad code')).toBeTruthy();
  });
});
