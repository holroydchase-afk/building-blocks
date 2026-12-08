// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES batch S2, written first (red), 2026-12-03: CS-4..CS-8 disabled, CS-9..CS-10 busy for the
// kit controls plus FAB and Link. Written in the main session (the qa-tdd guard check was denied).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Button, Chip, Choice, contrast, ErrorState, FAB, IconButton, Link, ListRow, MenuRow, paletteExtrasFor, paletteFor, SearchField, STATE, ThemeProvider } from '..';
import { COMBOS } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const icon = { sf: 'star', md: 'star' };
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);

const disabledControls: Record<string, (onPress: () => void) => React.ReactElement> = {
  IconButton: (onPress) => el(IconButton, { label: 'Icon', text: 'Icon', icon, onPress, disabled: true }),
  MenuRow: (onPress) => el(MenuRow, { text: 'Row', icon, onPress, disabled: true }),
  ListRow: (onPress) => el(ListRow, { title: 'Row', onPress, disabled: true }),
  Chip: (onPress) => el(Chip, { icon, label: 'Chip', set: false, onPress, disabled: true }),
  SearchField: (onPress) => el(SearchField, { label: 'Search', onPress, disabled: true }),
  FAB: (onPress) => el(FAB, { label: 'Add', icon, onPress, disabled: true }),
  Link: (onPress) => el(Link, { onPress, disabled: true, children: 'More' }),
  Button: (onPress) => el(Button, { label: 'Go', onPress, disabled: true }),
};
const LABEL: Record<string, string> = { IconButton: 'Icon', MenuRow: 'Row', ListRow: 'Row', Chip: 'Chip', SearchField: 'Search', FAB: 'Add', Link: 'More', Button: 'Go' };

describe('CS-4 disabled reads as disabled and takes no press', () => {
  it.each(Object.keys(disabledControls))('CS-4 %s', (n) => {
    const onPress = jest.fn();
    render(<P>{disabledControls[n]!(onPress)}</P>);
    const node = screen.getByLabelText(LABEL[n]!);
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(node);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CS-5 a disabled control stays readable in all 40 sets', () => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('CS-5 %s', (_l, c) => {
    const p = paletteFor('ios', c.dark, c.theme, c.highContrast);
    const x = paletteExtrasFor('ios', c.dark, c.theme, c.highContrast);
    expect(contrast(x.disabledInk, x.disabledFill)).toBeGreaterThanOrEqual(3);
    expect(contrast(x.disabledInk, p.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(p.muted, x.disabledFill)).toBeGreaterThanOrEqual(3);
  });
});

describe('CS-6 no opacity on anything that carries text', () => {
  it.each(['Button', 'Chip', 'Link'])('CS-6 %s root and words keep opacity 1', (n) => {
    render(<P>{disabledControls[n]!(() => {})}</P>);
    const node = screen.getByLabelText(LABEL[n]!);
    expect(flat(node.props.style).opacity ?? 1).toBe(1);
    const pr = screen.UNSAFE_getAllByProps({ accessibilityLabel: LABEL[n] }).find((x) => typeof x.props.style === 'function');
    if (pr) expect(flat((pr.props.style as (p: { pressed: boolean }) => unknown)({ pressed: false })).opacity ?? 1).toBe(1);
  });
  it('CS-6 STATE.disabledOpacity is 0.4 (used only for non-text media)', () => {
    expect(STATE.disabledOpacity).toBe(0.4);
  });
});

describe('CS-7 a disabled Choice is visibly muted and still states its value', () => {
  it.each(['checkbox', 'radio'] as const)('CS-7 %s', (kind) => {
    render(<P><Choice label="Pick" title="Pick me" checked kind={kind} disabled onPress={() => {}} /></P>);
    const node = screen.getByLabelText('Pick');
    expect(node.props.accessibilityState).toMatchObject({ checked: true, disabled: true });
    expect(flat(screen.getByText('Pick me').props.style).color).toBe(paletteFor('ios', false).muted);
  });
});

describe('CS-8 softDisabled still reaches onPress', () => {
  it('CS-8 Button softDisabled', () => {
    const onPress = jest.fn();
    render(<P><Button label="Go" softDisabled onPress={onPress} /></P>);
    fireEvent.press(screen.getByLabelText('Go'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Go').props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('CS-9 busy: state, no presses, label kept', () => {
  const busy: Record<string, (onPress: () => void) => React.ReactElement> = {
    Button: (onPress) => el(Button, { label: 'Go', onPress, busy: true }),
    IconButton: (onPress) => el(IconButton, { label: 'Icon', text: 'Icon', icon, onPress, busy: true }),
    FAB: (onPress) => el(FAB, { label: 'Add', icon, onPress, busy: true }),
    MenuRow: (onPress) => el(MenuRow, { text: 'Row', icon, onPress, busy: true }),
    Choice: (onPress) => el(Choice, { label: 'Pick', title: 'Pick me', checked: false, kind: 'checkbox', onPress, busy: true }),
  };
  const lab: Record<string, string> = { Button: 'Go', IconButton: 'Icon', FAB: 'Add', MenuRow: 'Row', Choice: 'Pick' };
  it.each(Object.keys(busy))('CS-9 %s', (n) => {
    const onPress = jest.fn();
    render(<P>{busy[n]!(onPress)}</P>);
    const node = screen.getByLabelText(lab[n]!);
    expect(node.props.accessibilityState).toMatchObject({ busy: true });
    fireEvent.press(node);
    fireEvent.press(node);
    expect(onPress).not.toHaveBeenCalled();
  });
  it('CS-9 busy going false lets the press through again', () => {
    const onPress = jest.fn();
    const { rerender } = render(<P>{el(IconButton, { label: 'Icon', text: 'Icon', icon, onPress, busy: true })}</P>);
    rerender(<P>{el(IconButton, { label: 'Icon', text: 'Icon', icon, onPress, busy: false })}</P>);
    fireEvent.press(screen.getByLabelText('Icon'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('CS-10 ErrorState retrying', () => {
  it('CS-10 retrying: the retry button is busy and 2 presses call nothing', () => {
    const onRetry = jest.fn();
    render(<P>{el(ErrorState, { line: 'Could not load', onRetry, retrying: true })}</P>);
    const b = screen.getByLabelText('Try again');
    expect(b.props.accessibilityState).toMatchObject({ busy: true });
    fireEvent.press(b);
    fireEvent.press(b);
    expect(onRetry).not.toHaveBeenCalled();
  });
  it('CS-10 not retrying: one press calls once and only 1 alert node exists', () => {
    const onRetry = jest.fn();
    render(<P>{el(ErrorState, { line: 'Could not load', onRetry })}</P>);
    fireEvent.press(screen.getByLabelText('Try again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.UNSAFE_getAllByProps({ accessibilityRole: 'alert' }).filter((n) => typeof n.type === 'string')).toHaveLength(1);
  });
});
