// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R10 and QA-R11 (same-root follow-ups filed by the QA-R8 run): react-native-web drops accessibilityState, so a selected or
// busy state never reaches the DOM unless the aria-* prop is passed itself. Written first (red) by qa-tdd, 2026-12-16, in the
// QA-R8 pattern (a11yWebStates.test.tsx): the platform comes from the ThemeProvider `os` prop, and "what reaches the DOM" is
// proven two ways: the props a component hands its Pressable or View, and react-native-web's own createDOMProps run on them
// (with its Pressable's aria-disabled step copied in). Conventions: web only; aria-busy only while busy (absent otherwise);
// selected on a role button is aria-pressed (aria-selected is not allowed on a button); phones unchanged.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { Chip, FeedCard, ListRow, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <P os={os}>{children}</P>;
type Props = Record<string, unknown>;
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
const PHONES = ['ios', 'android'] as const;
const noop = () => {};
const ICON = { sf: 'star', md: 'star' };

/** The outermost element with these props that carries a role: the props a component handed its Pressable or View. */
const outerBy = (match: Props): Props =>
  screen.UNSAFE_getAllByProps(match).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;
const outer = (testID: string): Props => outerBy({ testID });
/** Every aria-* key on these props, sorted: on a phone this must stay exactly what it was before the fix. */
const ariaKeys = (p: Props): string[] => Object.keys(p).filter((k) => k.startsWith('aria-')).sort();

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

// ---------- QA-R10 selected: Chip, ListRow, FeedCard reaction ----------
describe('QA-R10 Chip: set reaches the DOM as aria-pressed on the web', () => {
  const chip = (os: OS, set: boolean, disabled?: boolean) =>
    render(<In os={os}><Chip icon={ICON} label="Unread" set={set} onPress={noop} disabled={disabled} testID="chip" /></In>);
  it('QA-R10 web: a set Chip says aria-pressed true, and it reaches the DOM on a button', () => {
    chip('web', true);
    expect(outer('chip')['aria-pressed']).toBe(true);
    const dom = pressableDom(outer('chip'));
    expect(dom['aria-pressed']).toBe(true);
    expect(dom.role).toBe('button');
  });
  it('QA-R10 web: a Chip that is not set says aria-pressed false (a toggle that is off), and it reaches the DOM', () => {
    chip('web', false);
    expect(outer('chip')['aria-pressed']).toBe(false);
    expect(pressableDom(outer('chip'))['aria-pressed']).toBe(false);
  });
  it('QA-R10 web: a disabled set Chip says both aria-pressed and aria-disabled', () => {
    chip('web', true, true);
    const dom = pressableDom(outer('chip'));
    expect(dom['aria-pressed']).toBe(true);
    expect(dom['aria-disabled']).toBe(true);
  });
  it.each(PHONES)('QA-R10 %s: unchanged, selected stays in accessibilityState and no aria-* prop is added', (os) => {
    chip(os, true);
    expect(ariaKeys(outer('chip'))).toEqual([]);
    expect(outer('chip').accessibilityState).toEqual({ selected: true });
  });
});

describe('QA-R10 ListRow: a pressable row given selected says it with aria-pressed on the web', () => {
  const row = (os: OS, selected: boolean | undefined, disabled?: boolean) =>
    render(<In os={os}><ListRow title="Red" onPress={noop} selected={selected} disabled={disabled} testID="row" /></In>);
  it('QA-R10 web: a selected pressable row says aria-pressed true on its button, and it reaches the DOM', () => {
    row('web', true);
    expect(outer('row')['aria-pressed']).toBe(true);
    const dom = pressableDom(outer('row'));
    expect(dom['aria-pressed']).toBe(true);
    expect(dom.role).toBe('button');
  });
  it('QA-R10 web: a pressable row given selected false says aria-pressed false', () => {
    row('web', false);
    expect(outer('row')['aria-pressed']).toBe(false);
    expect(pressableDom(outer('row'))['aria-pressed']).toBe(false);
  });
  it.each(PHONES)('QA-R10 %s: unchanged, selected stays in accessibilityState on the row and the title, no aria-* prop is added', (os) => {
    row(os, true);
    expect(ariaKeys(outer('row'))).toEqual([]);
    expect(outer('row').accessibilityState).toEqual({ selected: true });
    const title = screen.UNSAFE_getAllByProps({ children: 'Red' }).find((n) => (n.props as Props).accessibilityState !== undefined)!;
    expect((title.props as Props).accessibilityState).toEqual({ selected: true });
  });
});

describe('QA-R10 FeedCard reaction: mine reaches the DOM as aria-pressed on the web', () => {
  const REACTIONS = [{ id: 'up', glyph: '+', label: 'Like', count: 2 }, { id: 'ok', glyph: '*', label: 'Agree' }];
  const card = (os: OS, mine: string | null) =>
    render(<In os={os}><FeedCard author="Sam Lee" when="Today" media={<Text>Media</Text>} reactions={{ items: REACTIONS, mine, onPress: noop }} /></In>);
  it('QA-R10 web: my reaction says aria-pressed true, the others false, and both reach the DOM', () => {
    card('web', 'up');
    const like = outerBy({ accessibilityLabel: 'Like, 2' });
    const agree = outerBy({ accessibilityLabel: 'Agree' });
    expect(like['aria-pressed']).toBe(true);
    expect(agree['aria-pressed']).toBe(false);
    expect(pressableDom(like)['aria-pressed']).toBe(true);
    expect(pressableDom(like).role).toBe('button');
    expect(pressableDom(agree)['aria-pressed']).toBe(false);
  });
  it.each(PHONES)('QA-R10 %s: unchanged, selected stays in accessibilityState and no aria-* prop is added', (os) => {
    card(os, 'up');
    const like = outerBy({ accessibilityLabel: 'Like, 2' });
    expect(ariaKeys(like)).toEqual([]);
    expect(like.accessibilityState).toEqual({ selected: true });
    expect(outerBy({ accessibilityLabel: 'Agree' }).accessibilityState).toEqual({ selected: false });
  });
});
