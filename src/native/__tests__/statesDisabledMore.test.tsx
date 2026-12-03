// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES batch S4, written first (red), 2026-12-03: CS-4 disabled triggers (Select, DatePicker, Menu,
// Popover) and CS-20 disabled fields (Field, Textarea, PasswordField, OtpInput). Written in the main session (the
// qa-tdd guard check was denied). Tabs items are left for a later batch.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { DatePicker, Field, Menu, OtpInput, PasswordField, Popover, Select, Textarea, ThemeProvider } from '..';
import { COMBOS } from './modes';
import { paletteExtrasFor } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;

describe('CS-4 a disabled trigger reads as disabled and does not open', () => {
  const triggers: Record<string, () => React.ReactElement> = {
    Select: () => el(Select, { label: 'Colour', value: null, options: [{ value: 'a', label: 'Red' }], onChange: () => {}, disabled: true }),
    DatePicker: () => el(DatePicker, { label: 'Day', value: null, onChange: () => {}, disabled: true }),
    Menu: () => el(Menu, { trigger: { label: 'Actions' }, items: [{ label: 'Rename', onPress: () => {} }], disabled: true }),
    Popover: () => el(Popover, { trigger: { label: 'Info' }, title: 'Hello', children: <Text>Popover body</Text>, disabled: true }),
  };
  const lab: Record<string, string> = { Select: 'Colour', DatePicker: 'Day', Menu: 'Actions', Popover: 'Info' };
  it.each(Object.keys(triggers))('CS-4 %s', (n) => {
    render(<P>{triggers[n]!()}</P>);
    const node = screen.getAllByLabelText(new RegExp(lab[n]!))[0]!;
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(node);
    expect(screen.queryByText('Rename')).toBeNull();
    expect(screen.queryByText('Popover body')).toBeNull();
    expect(screen.queryByText('Red')).toBeNull();
  });
});

describe('CS-20 a disabled field cannot be edited and says so', () => {
  const fields: Record<string, () => React.ReactElement> = {
    Field: () => el(Field, { label: 'Name', disabled: true }),
    Textarea: () => el(Textarea, { label: 'Notes', disabled: true }),
    PasswordField: () => el(PasswordField, { label: 'Secret', disabled: true }),
    OtpInput: () => el(OtpInput, { label: 'Code', value: '', onChange: () => {}, disabled: true, testID: 'otp' }),
  };
  const lab: Record<string, string> = { Field: 'Name', Textarea: 'Notes', PasswordField: 'Secret', OtpInput: 'Code' };
  it.each(Object.keys(fields))('CS-20 %s: not editable, disabled state, disabled fill', (n) => {
    render(<P>{fields[n]!()}</P>);
    const input = screen.getAllByLabelText(new RegExp(lab[n]!)).find((x) => 'editable' in x.props || x.props.accessibilityState)!;
    expect(input.props.editable).toBe(false);
    expect(input.props.accessibilityState).toMatchObject({ disabled: true });
    const fill = paletteExtrasFor('ios', false, 'paper', false).disabledFill;
    // CS2-18 (spec-driven change, 2026-12-03): the OtpInput fill is drawn on each box and its input is transparent; the other fields keep it on the input.
    if (n === 'OtpInput') {
      expect(flat(input.props.style).backgroundColor).toBe('transparent');
      const boxes = screen.getAllByTestId(/-box-\d+$/, { includeHiddenElements: true });
      expect(boxes.length).toBeGreaterThan(0);
      for (const b of boxes) expect(flat(b.props.style).backgroundColor).toBe(fill);
    } else expect(flat(input.props.style).backgroundColor).toBe(fill);
  });
  it('CS-20 PasswordField: the Show button is disabled too', () => {
    render(<P>{fields.PasswordField!()}</P>);
    expect(screen.getByLabelText('Show Secret').props.accessibilityState).toMatchObject({ disabled: true });
  });
  it.each(COMBOS.slice(0, 4).map((c) => [c.label, c] as const))('CS-20 Field fill follows the set %s', (_l, c) => {
    render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{fields.Field!()}</P>);
    const input = screen.getByLabelText('Name');
    expect(flat(input.props.style).backgroundColor).toBe(paletteExtrasFor('ios', c.dark, c.theme, c.highContrast).disabledFill);
  });
});
