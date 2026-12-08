// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR A (M2.1), written first (red), 2026-12-03: CS2-1..CS2-6. A disabled Select, Menu, Popover
// and DatePicker must not open by any route (keyboard, defaultOpen, a direct onPress); a selected disabled segmented
// tab uses the disabled fill and ink; only an enabled tab is a web tab stop; the arrow keys skip a disabled tab.
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { contrast, DatePicker, Menu, paletteExtrasFor, paletteFor, Popover, Select, Tabs, ThemeProvider } from '..';
import { COMBOS } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;

type Inst = ReturnType<typeof screen.UNSAFE_root.findAll>[number];
/** The composite trigger (the Pressable) that carries expanded state, so its handlers can be called directly. */
const trigger = (): Inst => {
  const all = screen.UNSAFE_root.findAll((n) => typeof n.type !== 'string' && !!n.props.accessibilityState && 'expanded' in (n.props.accessibilityState as object) && typeof n.props.onPress === 'function');
  return all[all.length - 1]!;
};
const expanded = () => (trigger().props.accessibilityState as { expanded?: boolean }).expanded;
const rowsWithRole = (role: string) => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && (n.props.role === role || n.props.accessibilityRole === role));

const select = (extra: Record<string, unknown> = {}) => el(Select, { label: 'Colour', value: null, options: [{ value: 'a', label: 'Red' }, { value: 'b', label: 'Blue' }], onChange: () => {}, ...extra });
const picker = (extra: Record<string, unknown> = {}) => el(DatePicker, { label: 'Day', value: null, onChange: () => {}, ...extra });
const menu = (extra: Record<string, unknown> = {}) => el(Menu, { trigger: { label: 'Actions' }, items: [{ label: 'Rename', onPress: () => {} }, { label: 'Delete', onPress: () => {} }], ...extra });
const popover = (extra: Record<string, unknown> = {}) => el(Popover, { trigger: { label: 'Info' }, title: 'Hello', children: <Text>Popover body</Text>, ...extra });

describe('CS2-1 a disabled Select or DatePicker does not open by keyboard or a direct press', () => {
  it('CS2-1 Select web: ArrowDown then ArrowUp on the trigger leave it closed with 0 options', () => {
    render(<P os="web">{select({ disabled: true })}</P>);
    act(() => { trigger().props.onKeyDown({ key: 'ArrowDown', preventDefault: () => {} }); });
    act(() => { trigger().props.onKeyDown({ key: 'ArrowUp', preventDefault: () => {} }); });
    expect(expanded()).toBe(false);
    expect(screen.queryByText('Red')).toBeNull();
    expect(screen.queryByText('Blue')).toBeNull();
    expect(rowsWithRole('option')).toHaveLength(0);
  });
  it('CS2-1 Select: a direct onPress on the trigger leaves it closed', () => {
    render(<P>{select({ disabled: true })}</P>);
    act(() => { trigger().props.onPress(); });
    expect(expanded()).toBe(false);
    expect(screen.queryByText('Red')).toBeNull();
  });
  it('CS2-1 DatePicker: a direct onPress on the trigger renders 0 calendar days', () => {
    render(<P os="web">{picker({ disabled: true })}</P>);
    act(() => { trigger().props.onPress(); });
    expect(expanded()).toBe(false);
    expect(screen.queryByText('15')).toBeNull();
    expect(screen.queryByText('Done')).toBeNull();
  });
});

describe('CS2-2 a disabled Menu or Popover does not open by defaultOpen or a direct press', () => {
  it('CS2-2 Menu disabled with defaultOpen: 0 menu items, trigger not expanded', () => {
    render(<P>{menu({ disabled: true, defaultOpen: true })}</P>);
    expect(screen.queryByText('Rename')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
    expect(expanded()).toBe(false);
  });
  it('CS2-2 Menu disabled: a direct onPress on the trigger leaves it closed', () => {
    render(<P>{menu({ disabled: true })}</P>);
    act(() => { trigger().props.onPress(); });
    expect(screen.queryByText('Rename')).toBeNull();
    expect(expanded()).toBe(false);
  });
  it('CS2-2 Popover disabled: a direct onPress on the trigger renders 0 panel nodes', () => {
    render(<P>{popover({ disabled: true })}</P>);
    act(() => { trigger().props.onPress(); });
    expect(screen.queryByText('Popover body')).toBeNull();
    expect(expanded()).toBe(false);
  });
});

describe('CS2-3 an enabled trigger still opens (the disabled check must not block the normal path)', () => {
  const cases: Array<[string, () => React.ReactElement, string]> = [
    ['Select', () => select(), 'Red'],
    ['Menu', () => menu(), 'Rename'],
    ['Popover', () => popover(), 'Popover body'],
    ['DatePicker', () => picker(), 'Done'],
  ];
  it.each(cases)('CS2-3 %s: pressed once, the panel renders and expanded is true', (_n, ui, word) => {
    render(<P os="web">{ui()}</P>);
    expect(screen.queryByText(word)).toBeNull();
    act(() => { trigger().props.onPress(); });
    expect(expanded()).toBe(true);
    expect(screen.getAllByText(word)).toHaveLength(1);
  });
});

const TABS = [{ key: 'a', label: 'Alpha' }, { key: 'b', label: 'Beta', disabled: true }, { key: 'c', label: 'Gamma' }];
const tabs = (extra: Record<string, unknown> = {}) => el(Tabs, { tabs: TABS, value: 'b', onChange: () => {}, testID: 't', ...extra });
const tab = (k: string) => screen.getByTestId(`t-tab-${k}`);

describe('CS2-4 a selected disabled segmented tab uses the disabled fill and ink in every set', () => {
  for (const c of COMBOS) {
  it(`CS2-4 ${c.label}`, () => {
    render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{tabs({ variant: 'segmented' })}</P>);
    const x = paletteExtrasFor('ios', c.dark, c.theme, c.highContrast);
    const accent = paletteFor('ios', c.dark, c.theme, c.highContrast).accent;
    const bg = flat(tab('b').props.style).backgroundColor;
    expect(bg).not.toBe(accent);
    expect(bg).toBe(x.disabledFill);
    const ink = flat(within(tab('b')).getByText('Beta').props.style).color as string;
    expect(ink).toBe(x.disabledInk);
    expect(contrast(ink, x.disabledFill)).toBeGreaterThanOrEqual(3);
  });
  }
});

describe('CS2-5 on the web only an enabled tab is a tab stop', () => {
  const stops = () => ['a', 'b', 'c'].map((k) => tab(k).props.tabIndex);
  it('CS2-5 value b disabled: tab a is 0, b and c are -1', () => {
    render(<P os="web">{tabs()}</P>);
    expect(stops()).toEqual([0, -1, -1]);
  });
  it('CS2-5 all 3 tabs disabled: all 3 are -1', () => {
    render(<P os="web">{tabs({ tabs: TABS.map((t) => ({ ...t, disabled: true })) })}</P>);
    expect(stops()).toEqual([-1, -1, -1]);
  });
  it('CS2-5 value c enabled: only c is 0', () => {
    render(<P os="web">{tabs({ value: 'c' })}</P>);
    expect(stops()).toEqual([-1, -1, 0]);
  });
  it('CS2-5 value a enabled: only a is 0 (regression guard)', () => {
    render(<P os="web">{tabs({ value: 'a' })}</P>);
    expect(stops()).toEqual([0, -1, -1]);
  });
});

describe('CS2-6 the arrow keys skip a disabled tab and the underline variant keeps its ink contrast', () => {
  it('CS2-6 web: ArrowRight on a goes to c, b skipped, onChange called once with c', () => {
    const onChange = jest.fn();
    render(<P os="web">{tabs({ value: 'a', onChange })}</P>);
    fireEvent(tab('a'), 'keyDown', { key: 'ArrowRight', preventDefault: () => {} });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('c');
  });
  it.each(COMBOS.map((c) => [c.label, c] as const))('CS2-6 underline disabled ink is 3:1 on the page: %s', (_l, c) => {
    render(<P theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{tabs({ variant: 'underline', value: 'a' })}</P>);
    const x = paletteExtrasFor('ios', c.dark, c.theme, c.highContrast);
    const ink = flat(within(tab('b')).getByText('Beta').props.style).color as string;
    expect(ink).toBe(x.disabledInk);
    expect(contrast(ink, paletteFor('ios', c.dark, c.theme, c.highContrast).bg)).toBeGreaterThanOrEqual(3);
  });
});
