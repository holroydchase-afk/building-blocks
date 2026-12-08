// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR C (M2.3), BUG-9 red: one web focus ring, always 2 wide (CS2-13).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Accordion, AddCard, Avatar, AvatarTile, ButtonGroup, Carousel, Combobox, paletteExtrasFor, Rating, Slider, SwipeableRow, Switch, FOCUS, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
const icon = { sf: 'star', md: 'star' };
type Inst = ReturnType<typeof screen.UNSAFE_root.findAll>[number];

describe('CS2-13 one web focus ring: FOCUS.width (2) in extras.focusRing, still 2 wide when blurred, none on ios', () => {
  const people = [{ key: 'a', label: 'Alpha' }, { key: 'b', label: 'Beta' }];
  type Case = { name: string; ui: () => React.ReactElement; node: () => Inst | ReturnType<typeof screen.getByTestId>; onAccent?: boolean };
  const cases: Case[] = [
    { name: 'Accordion header', ui: () => el(Accordion, { items: [{ key: 'a', title: 'First', children: null }], testID: 'ac' }) as React.ReactElement, node: () => screen.getByTestId('ac-header-a') },
    { name: 'Rating mark', ui: () => el(Rating, { label: 'Quality', value: 2, onChange: noop, testID: 'r' }) as React.ReactElement, node: () => screen.getByTestId('r-mark-3') },
    { name: 'Slider', ui: () => el(Slider, { label: 'Volume', value: 3, min: 0, max: 10, onChange: noop, testID: 'sl' }) as React.ReactElement, node: () => screen.getByTestId('sl') },
    { name: 'SwipeableRow More', ui: () => el(SwipeableRow, { actions: [{ label: 'Delete', onPress: noop }], showMore: true, testID: 'sw', children: null }) as React.ReactElement, node: () => screen.getByTestId('sw-more') },
    { name: 'Switch', ui: () => el(Switch, { label: 'Wi-Fi', value: false, onValueChange: noop, testID: 'sx' }) as React.ReactElement, node: () => screen.getByTestId('sx') },
    { name: 'ButtonGroup item', ui: () => el(ButtonGroup, { label: 'Pick', items: people, value: 'b', onChange: noop, testID: 'bg' }) as React.ReactElement, node: () => screen.getByTestId('bg-item-a') },
    { name: 'ButtonGroup selected item', ui: () => el(ButtonGroup, { label: 'Pick', items: people, value: 'b', onChange: noop, testID: 'bg' }) as React.ReactElement, node: () => screen.getByTestId('bg-item-b'), onAccent: true },
    { name: 'Combobox input', ui: () => el(Combobox, { label: 'Fruit', value: null, options: [{ value: 'a', label: 'Apple' }], onChange: noop }) as React.ReactElement, node: () => screen.getByLabelText('Fruit') },
    { name: 'Carousel Next', ui: () => el(Carousel, { label: 'Photos', items: ['a', 'b'], keyExtractor: (s: string) => s, renderItem: () => null, testID: 'ca' }) as React.ReactElement, node: () => screen.getByTestId('ca-next') },
    { name: 'AvatarTile', ui: () => el(AvatarTile, { name: 'Family', count: 3, avatars: ['Ann Lee'], picked: false, onPress: noop, across: 2 }) as React.ReactElement, node: () => screen.getByLabelText(/^Family,/) },
    { name: 'AddCard', ui: () => el(AddCard, { label: 'Add a photo', title: 'Add', icon, onPress: noop }) as React.ReactElement, node: () => screen.getByLabelText('Add a photo') },
    { name: 'Avatar with onPress', ui: () => el(Avatar, { name: 'Ann Lee', onPress: noop, testID: 'av' }) as React.ReactElement, node: () => screen.getByTestId('av') },
  ];
  const ringOf = (n: Case) => flat(n.node().props.style);
  cases.forEach((c) => {
    it(`CS2-13 ${c.name} on the web: ring of width 2 in the focus-ring colour when focused, transparent but still 2 wide after blur`, () => {
    const x = paletteExtrasFor('web', false, 'paper', false);
    const want = c.onAccent ? x.focusRingOnAccent : x.focusRing;
    render(<P os="web">{c.ui()}</P>);
    expect(ringOf(c).borderWidth).toBe(FOCUS.width);
    expect(FOCUS.width).toBe(2);
    expect(ringOf(c).borderColor).not.toBe(want);
    fireEvent(c.node() as never, 'focus');
    expect(ringOf(c).borderWidth).toBe(2);
    expect(ringOf(c).borderColor).toBe(want);
    fireEvent(c.node() as never, 'blur');
    expect(ringOf(c).borderWidth).toBe(2);
    expect(ringOf(c).borderColor).toBe('transparent');
  });
  });
  cases.forEach((c) => {
    it(`CS2-13 ${c.name} on ios draws no ring: focusing changes nothing and no 2 wide edge in the ring colour`, () => {
    const x = paletteExtrasFor('ios', false, 'paper', false);
    render(<P os="ios">{c.ui()}</P>);
    const before = ringOf(c);
    fireEvent(c.node() as never, 'focus');
    const after = ringOf(c);
    expect(after).toEqual(before);
    expect([x.focusRing, x.focusRingOnAccent]).not.toContain(after.borderColor);
  });
  });
});

