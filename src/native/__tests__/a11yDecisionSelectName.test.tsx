// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R13 Select trigger name (filed by the QA-R8 run, a11yWebStates.test.tsx). Written first (red) by qa-tdd, 2026-12-16.
// On the web the combobox already carries its open state in aria-expanded (QA-R8-3), and its name still ends in "collapsed"
// or "expanded", so a browser screen reader may say the state twice. The standard (WAI-ARIA 1.2 combobox; APG Select-Only
// Combobox; WCAG 4.1.2) keeps state in aria-expanded and out of the accessible name, so on the web the name is
// "Label, current choice" only. Phones (iOS, Android) keep their name with the word: the state there is spoken from it.
// The platform comes from the ThemeProvider `os` prop; "what reaches the DOM" is react-native-web's createDOMProps, with its
// Pressable's aria-disabled step copied in.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Select, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const PHONES = ['ios', 'android'] as const;
const OPTIONS = [{ value: 'red', label: 'Red' }, { value: 'green', label: 'Green' }];

function Host({ initial = 'green', ...rest }: { initial?: string } & Props) {
  const [v, setV] = useState(initial);
  return <Select label="Colour" value={v} options={OPTIONS} onChange={setV} testID="sel" {...rest} />;
}
const mount = (os: OS, props: Props = {}) => render(<P os={os}><Host {...props} /></P>);
/** The props the Select handed its Pressable (the outermost element with the testID that carries a role). */
const trigger = (): Props =>
  screen.UNSAFE_getAllByProps({ testID: 'sel' }).find((n) => (n.props as Props).accessibilityRole !== undefined)!.props as Props;
function domOf(props: Props): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries({ ...props, 'aria-disabled': props.disabled })) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps('div', plain);
}
const open = () => fireEvent.press(screen.getByTestId('sel'));

describe('QA-R13 Select on the web: the open state is in aria-expanded only, not in the name', () => {
  it('QA-R13 web: closed, the combobox is named "Colour, Green" with aria-expanded false, and that reaches the DOM', () => {
    mount('web');
    expect(trigger().accessibilityLabel).toBe('Colour, Green');
    const dom = domOf(trigger());
    expect(dom['aria-label']).toBe('Colour, Green');
    expect(dom['aria-expanded']).toBe(false);
    expect(dom.role).toBe('combobox');
  });
  it('QA-R13 web: open, the name stays "Colour, Green" and aria-expanded says true', () => {
    mount('web');
    open();
    expect(trigger().accessibilityLabel).toBe('Colour, Green');
    expect(domOf(trigger())['aria-expanded']).toBe(true);
  });
});

describe('QA-R13 guards: phones keep their name', () => {
  it.each(PHONES)('QA-R13 %s: unchanged, the name ends in collapsed, then expanded once open, and the aria-* keys stay as they were', (os) => {
    mount(os);
    expect(trigger().accessibilityLabel).toBe('Colour, Green, collapsed');
    expect(Object.keys(trigger()).filter((k) => k.startsWith('aria-')).sort()).toEqual(['aria-invalid']);
    open();
    expect(trigger().accessibilityLabel).toBe('Colour, Green, expanded');
  });
});

describe('QA-R13 post: the web name follows the value and never carries a state word', () => {
  const noWord = (name: unknown) => expect(String(name)).not.toMatch(/collapsed|expanded/);
  it('QA-R13 post web: with nothing chosen the name is "Colour, Choose"; a value not in the options reads the same', () => {
    const a = mount('web', { initial: '' });
    expect(trigger().accessibilityLabel).toBe('Colour, Choose');
    a.unmount();
    mount('web', { initial: 'purple' });
    expect(trigger().accessibilityLabel).toBe('Colour, Choose');
  });
  it('QA-R13 post web: picking an option closes the list, the name says the new choice, aria-expanded goes back to false', () => {
    mount('web');
    open();
    fireEvent.press(screen.getByLabelText('Red'));
    expect(trigger().accessibilityLabel).toBe('Colour, Red');
    expect(domOf(trigger())['aria-expanded']).toBe(false);
  });
  it('QA-R13 post web: a disabled Select has no state word in its name and says aria-disabled', () => {
    mount('web', { disabled: true });
    noWord(trigger().accessibilityLabel);
    expect(domOf(trigger())['aria-disabled']).toBe(true);
  });
  it('QA-R13 post web: the name still holds the visible label and value words (WCAG 2.5.3), and a searchable Select is named the same', () => {
    mount('web', { searchable: true });
    expect(screen.getByText('Colour')).toBeTruthy();
    expect(screen.getByText('Green')).toBeTruthy();
    expect(trigger().accessibilityLabel).toBe('Colour, Green');
    open();
    noWord(trigger().accessibilityLabel);
  });
  it.each(PHONES)('QA-R13 post %s: a disabled phone Select keeps collapsed in its name', (os) => {
    mount(os, { disabled: true });
    expect(trigger().accessibilityLabel).toBe('Colour, Green, collapsed');
  });
});
