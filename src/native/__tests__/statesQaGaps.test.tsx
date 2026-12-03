// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES post-build gap tests from the qa-tdd review of stack S1..S4 (2026-12-03).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import * as native from '..';
import { Button, Field, ImageTile, Switch, Tabs, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;

describe('QA-R1 CS-9 Switch takes busy', () => {
  it('QA-R1 CS-9 a busy Switch says busy, ignores 2 presses and keeps its label', () => {
    const onValueChange = jest.fn();
    render(<P>{el(Switch, { label: 'Wi-Fi', value: false, onValueChange, busy: true })}</P>);
    const node = screen.getByLabelText('Wi-Fi');
    expect(node.props.accessibilityState).toMatchObject({ busy: true, checked: false });
    fireEvent.press(node);
    fireEvent.press(node);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByText('Wi-Fi')).toBeTruthy();
  });
  it('QA-R1 CS-9 busy then idle lets the press through', () => {
    const onValueChange = jest.fn();
    const { rerender } = render(<P>{el(Switch, { label: 'Wi-Fi', value: false, onValueChange, busy: true })}</P>);
    rerender(<P>{el(Switch, { label: 'Wi-Fi', value: false, onValueChange, busy: false })}</P>);
    fireEvent.press(screen.getByLabelText('Wi-Fi'));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('QA-R2 CS-4 a disabled Tabs item reads as disabled and does not select', () => {
  it('QA-R2 CS-4 Tabs item', () => {
    const onChange = jest.fn();
    render(<P>{el(Tabs, { tabs: [{ key: 'a', label: 'First' }, { key: 'b', label: 'Second', disabled: true }], value: 'a', onChange })}</P>);
    const node = screen.getByLabelText(/Second/);
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(node);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('QA-R3 CS-4 a disabled ImageTile reads as disabled and takes no press', () => {
  it('QA-R3 CS-4 ImageTile disabled: state disabled, no press', () => {
    const onPress = jest.fn();
    render(<P>{el(ImageTile, { label: 'Beach', onPress, disabled: true, children: React.createElement('View', { testID: 'img', style: { opacity: 1 } }) })}</P>);
    const node = screen.getByLabelText('Beach');
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(node);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('QA-R4 CS-28 a new export with no entry fails the drift guard', () => {
  // Only the clearly non-interactive exports are exempt; anything else must be in STATE_COVERAGE (a test ID or n/a: reason).
  const NOT_INTERACTIVE = ['Badge', 'Card', 'DateStamp', 'Divider', 'GroupedSection', 'IconProvider', 'KeyboardAvoidingForm', 'Loading', 'MenuLine', 'Progress', 'Row', 'Screen', 'ScreenHeader', 'Skeleton', 'Spinner', 'Stack', 'ThemeProvider', 'Txt'];
  it('QA-R4 CS-28 every PascalCase component export is in STATE_COVERAGE or the non-interactive list', () => {
    const { STATE_COVERAGE } = require('../stateCoverage') as { STATE_COVERAGE: Record<string, unknown> };
    const exported = Object.keys(native).filter((k) => /^[A-Z]/.test(k) && typeof (native as Record<string, unknown>)[k] === 'function');
    expect(exported.filter((k) => !(k in STATE_COVERAGE) && !NOT_INTERACTIVE.includes(k))).toEqual([]);
  });
  it('QA-R4 CS-28 every STATE_COVERAGE key is still an export (no stale rows)', () => {
    const { STATE_COVERAGE } = require('../stateCoverage') as { STATE_COVERAGE: Record<string, unknown> };
    expect(Object.keys(STATE_COVERAGE).filter((k) => !(k in native))).toEqual([]);
  });
});
