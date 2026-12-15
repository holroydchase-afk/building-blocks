// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R8-1..QA-R8-7 (follow-up from the A11Y-P2 semantics run): react-native-web drops accessibilityState, so an open/closed,
// busy or selected state never reaches the DOM unless the aria-* prop is passed itself. Written first (red) by qa-tdd,
// 2026-12-15, in the A11Y-P2-2 pattern (a11yP2Semantics.test.tsx): the platform comes from the ThemeProvider `os` prop, and
// "what reaches the DOM" is proven two ways: the props a component hands its Pressable, and react-native-web's own
// createDOMProps run on those props. Conventions: web only; aria-busy only while busy (absent otherwise); phones unchanged.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { Accordion, Button, DatePicker, FAB, IconButton, Menu, Popover, Select, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <P os={os}>{children}</P>;
type Props = Record<string, unknown>;
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
const PHONES = ['ios', 'android'] as const;
const noop = () => {};

/** The props a component handed to its Pressable: the outermost element with this testID that carries a role. */
const outer = (testID: string): Props =>
  screen.UNSAFE_getAllByProps({ testID }).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;

/** react-native-web's createDOMProps on these props: the attributes its View would put on the DOM element. */
function domOf(props: Props, element = 'div'): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps(element, plain);
}

/** What react-native-web's Pressable hands its View: every prop, then `aria-disabled` set from `disabled` (it overwrites any
 *  aria-disabled passed in). Run through createDOMProps, this is the DOM a Pressable with these props gets. */
const pressableDom = (props: Props): Record<string, unknown> => domOf({ ...props, 'aria-disabled': props.disabled });

// ---------- QA-R8-1 Accordion header ----------
const ITEMS = [
  { key: 'a', title: 'First', children: <Text>Body of first</Text> },
  { key: 'b', title: 'Second', children: <Text>Body of second</Text> },
];
describe('QA-R8-1 Accordion header: aria-expanded on the web', () => {
  const acc = (os: OS) => render(<In os={os}><Accordion items={ITEMS} testID="a" /></In>);
  it('QA-R8-1 web: a header says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    acc('web');
    expect(outer('a-header-a')['aria-expanded']).toBe(false);
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(outer('a-header-a')['aria-expanded']).toBe(true);
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(true);
    expect(domOf(outer('a-header-b'))['aria-expanded']).toBe(false);
  });
  it.each(PHONES)('QA-R8-1 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    acc(os);
    expect(outer('a-header-a')).not.toHaveProperty('aria-expanded');
    expect(outer('a-header-a').accessibilityState).toEqual({ expanded: false });
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(outer('a-header-a').accessibilityState).toEqual({ expanded: true });
  });
});

// ---------- QA-R8-2 Menu trigger ----------
const MENU_ITEMS = [{ label: 'Rename', onPress: noop }, { label: 'Archive', onPress: noop, disabled: true }];
describe('QA-R8-2 Menu trigger: aria-expanded on the web', () => {
  const menu = (os: OS) => render(<In os={os}><Menu trigger={{ label: 'More actions' }} items={MENU_ITEMS} testID="menu" /></In>);
  it('QA-R8-2 web: the trigger says aria-expanded false while closed and true once open, next to aria-haspopup, and both reach the DOM', () => {
    menu('web');
    expect(outer('menu')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('menu'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('menu'));
    expect(outer('menu')['aria-expanded']).toBe(true);
    const dom = pressableDom(outer('menu'));
    expect(dom['aria-expanded']).toBe(true);
    expect(dom['aria-haspopup']).toBe('menu');
  });
  it.each(PHONES)('QA-R8-2 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    menu(os);
    expect(outer('menu')).not.toHaveProperty('aria-expanded');
    expect(outer('menu').accessibilityState).toEqual({ expanded: false, disabled: false });
    fireEvent.press(screen.getByTestId('menu'));
    expect(outer('menu').accessibilityState).toEqual({ expanded: true, disabled: false });
  });
});

// ---------- QA-R8-3 Select trigger ----------
const OPTIONS = [{ value: 'red', label: 'Red' }, { value: 'green', label: 'Green' }, { value: 'blue', label: 'Blue', disabled: true }];
describe('QA-R8-3 Select trigger: aria-expanded on the web', () => {
  const sel = (os: OS) => render(<In os={os}><Select label="Colour" value="green" options={OPTIONS} onChange={noop} testID="sel" /></In>);
  it('QA-R8-3 web: the combobox trigger says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    sel('web');
    expect(outer('sel')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('sel'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('sel'));
    expect(outer('sel')['aria-expanded']).toBe(true);
    const dom = pressableDom(outer('sel'));
    expect(dom['aria-expanded']).toBe(true);
    expect(dom.role).toBe('combobox');
  });
  it.each(PHONES)('QA-R8-3 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    sel(os);
    expect(outer('sel')).not.toHaveProperty('aria-expanded');
    expect(outer('sel').accessibilityState).toEqual({ expanded: false, disabled: false });
    fireEvent.press(screen.getByTestId('sel'));
    expect(outer('sel').accessibilityState).toEqual({ expanded: true, disabled: false });
  });
});

// ---------- QA-R8-4 Popover trigger ----------
describe('QA-R8-4 Popover trigger: aria-expanded on the web', () => {
  const pop = (os: OS) => render(<In os={os}><Popover trigger={{ label: 'Details' }} title="About this" testID="pop"><Text>Body</Text></Popover></In>);
  it('QA-R8-4 web: the trigger says aria-expanded false while closed and true once open, next to aria-haspopup, and both reach the DOM', () => {
    pop('web');
    expect(outer('pop')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('pop'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('pop'));
    expect(outer('pop')['aria-expanded']).toBe(true);
    const dom = pressableDom(outer('pop'));
    expect(dom['aria-expanded']).toBe(true);
    expect(dom['aria-haspopup']).toBe('dialog');
  });
  it.each(PHONES)('QA-R8-4 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    pop(os);
    expect(outer('pop')).not.toHaveProperty('aria-expanded');
    expect(outer('pop').accessibilityState).toEqual({ expanded: false, disabled: false });
    fireEvent.press(screen.getByTestId('pop'));
    expect(outer('pop').accessibilityState).toEqual({ expanded: true, disabled: false });
  });
});

// ---------- QA-R8-5 DatePicker trigger ----------
const NOW = new Date(2026, 2, 3, 9, 30);
describe('QA-R8-5 DatePicker trigger: aria-expanded on the web', () => {
  const dp = (os: OS) => render(<In os={os}><DatePicker label="Due date" value={null} onChange={noop} now={NOW} testID="d" /></In>);
  it('QA-R8-5 web: the trigger says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    dp('web');
    expect(outer('d')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('d'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('d'));
    expect(outer('d')['aria-expanded']).toBe(true);
    expect(pressableDom(outer('d'))['aria-expanded']).toBe(true);
  });
  it.each(PHONES)('QA-R8-5 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    dp(os);
    expect(outer('d')).not.toHaveProperty('aria-expanded');
    expect(outer('d').accessibilityState).toEqual({ expanded: false, disabled: false });
  });
});

// ---------- QA-R8-7 Button, IconButton and FAB busy; Button selected ----------
const ICON = { sf: 'plus', md: 'add' };
type Busy = (os: OS, busy: boolean) => void;
const BUSY: Array<[string, Busy, Props]> = [
  ['Button', (os, busy) => { render(<In os={os}><Button label="Save" onPress={noop} busy={busy} testID="x" /></In>); }, { disabled: false, selected: false }],
  ['IconButton', (os, busy) => { render(<In os={os}><IconButton label="Share" text="Share" icon={ICON} onPress={noop} busy={busy} testID="x" /></In>); }, { disabled: false }],
  ['FAB', (os, busy) => { render(<In os={os}><FAB label="Add" icon={ICON} onPress={noop} busy={busy} testID="x" /></In>); }, { disabled: false }],
];
describe.each(BUSY)('QA-R8-7 %s busy: aria-busy on the web', (_name, draw, phoneState) => {
  it('QA-R8-7 web: a busy one says aria-busy true, and it reaches the DOM', () => {
    draw('web', true);
    expect(outer('x')['aria-busy']).toBe(true);
    expect(pressableDom(outer('x'))['aria-busy']).toBe(true);
  });
  it('QA-R8-7 web: one that is not busy has no aria-busy at all', () => {
    draw('web', false);
    expect(outer('x')).not.toHaveProperty('aria-busy');
    expect(pressableDom(outer('x'))).not.toHaveProperty('aria-busy');
  });
  it.each(PHONES)('QA-R8-7 %s: unchanged, busy stays in accessibilityState and no aria-busy is added', (os) => {
    draw(os, true);
    expect(outer('x')).not.toHaveProperty('aria-busy');
    expect(outer('x').accessibilityState).toEqual({ ...phoneState, busy: true });
  });
});

describe('QA-R8-7 Button selected: aria-pressed on the web', () => {
  const btn = (os: OS, selected?: boolean) => render(<In os={os}><Button label="Grid" onPress={noop} selected={selected} testID="b" /></In>);
  it.each([true, false])('QA-R8-7 web: a Button given selected=%s says aria-pressed with that value, and it reaches the DOM', (selected) => {
    btn('web', selected);
    expect(outer('b')['aria-pressed']).toBe(selected);
    const dom = pressableDom(outer('b'));
    expect(dom['aria-pressed']).toBe(selected);
    expect(dom.role).toBe('button');
  });
  it('QA-R8-7 web: a Button with no selected prop is a plain button, with no aria-pressed', () => {
    btn('web');
    expect(outer('b')).not.toHaveProperty('aria-pressed');
    expect(pressableDom(outer('b'))).not.toHaveProperty('aria-pressed');
  });
  it.each(PHONES)('QA-R8-7 %s: unchanged, selected stays in accessibilityState and no aria-pressed is added', (os) => {
    btn(os, true);
    expect(outer('b')).not.toHaveProperty('aria-pressed');
    expect(outer('b').accessibilityState).toEqual({ disabled: false, selected: true, busy: false });
  });
});
