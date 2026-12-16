// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-17 FAB covering a focused control (WCAG 2.2 2.4.11 Focus Not Obscured (Minimum)), docs/product/A11Y-CODE-FOLLOWUPS.md.
// Written first (red) by qa-tdd, 2026-12-16. The API picked is the smallest additive, optional one: a boolean `fabSpace` on
// Screen, default off, which a screen that shows a FAB passes. On the web it keeps the FAB's room clear at the bottom of the
// scroll area: scroll-padding-bottom on the scroll container (so the browser scrolls a focused control above the FAB, for
// any row, not only the last) and the same bottom padding on the content (so the last row can scroll clear of it). The room
// is the FAB's whole layer: its bottom gap (SPACE.lg) plus the tab bar under it, its button (at least minTarget, or the
// word's line at the current text size) and a compact FAB's caption line with its gap. Screens without the prop are
// unchanged. Phones got the content padding later (QA-R16, a11yFabSpacePhones.test.tsx); scroll-padding stays web only.
// The platform comes from the ThemeProvider `os` prop.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, FAB, Screen, SPACE, TabBarSpaceContext, ThemeProvider } from '..';
import { buildTheme } from '../theme';

type OS = 'ios' | 'android' | 'web';
type Style = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
// Typed loosely so this file compiles before the prop exists (red first).
const S = Screen as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Style => (StyleSheet.flatten(s as never) ?? {}) as Style;
const PHONES = ['ios', 'android'] as const;
const scroll = () => screen.UNSAFE_getByType(ScrollView).props as Record<string, unknown>;
const scrollStyle = () => flat(scroll().style);
const contentStyle = () => flat(scroll().contentContainerStyle);
const page = (os: OS, props: Record<string, unknown> = {}, theme: Record<string, unknown> = {}) =>
  render(<P os={os} {...theme}><S testID="s" {...props}><Text>Row</Text></S></P>);
/** The least room a FAB layer takes at this theme: bottom gap, tab bar, button at minTarget. */
const least = (theme: Record<string, unknown> = {}, under = 0) => buildTheme(theme as never).minTarget + SPACE.lg + under;

describe('A11Y-P2-17 Screen fabSpace (web): the FAB\'s room stays clear when focus scrolls into view (WCAG 2.4.11)', () => {
  it('A11Y-P2-17 web: with fabSpace the scroll container has scroll-padding-bottom of at least the FAB\'s room', () => {
    page('web', { fabSpace: true });
    expect(Number(scrollStyle().scrollPaddingBottom ?? 0)).toBeGreaterThanOrEqual(least());
  });
  it('A11Y-P2-17 web: with fabSpace the content ends with at least the same room, so the last row can scroll clear of the FAB', () => {
    page('web', { fabSpace: true });
    expect(Number(contentStyle().paddingBottom ?? 0)).toBeGreaterThanOrEqual(least());
    expect(Number(contentStyle().paddingBottom)).toBeGreaterThanOrEqual(Number(scrollStyle().scrollPaddingBottom));
  });
});

describe('A11Y-P2-17 guards: default off, phones keep their scroll style', () => {
  it('A11Y-P2-17 web: without fabSpace the scroll container gets no scroll padding and the content keeps its own bottom padding', () => {
    page('web');
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
  });
  // [contract QA-R16]: phones now get the FAB's room as content padding (was: fabSpace changed nothing on a phone). The scroll
  // style stays as it was (scroll-padding is CSS, web only); everything else in the content style is kept.
  it.each(PHONES)('A11Y-P2-17 %s: fabSpace adds no scroll padding and keeps the scroll style; only the content padding grows (QA-R16)', (os) => {
    const a = page(os);
    const before = { style: scroll().style, content: contentStyle() };
    a.unmount();
    page(os, { fabSpace: true });
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(scroll().style).toEqual(before.style);
    const { paddingBottom, ...rest } = contentStyle();
    const { paddingBottom: was, ...restBefore } = before.content;
    expect(rest).toEqual(restBefore);
    expect(Number(paddingBottom)).toBeGreaterThanOrEqual(Math.max(least(), Number(was)));
  });
});

describe('A11Y-P2-17 post: the room follows the tab bar, the preset, the text size and the layout (web)', () => {
  it('A11Y-P2-17 post web: under a floating tab bar the room includes the bar, as the FAB sits above it', () => {
    render(<P os="web"><TabBarSpaceContext.Provider value={80}><S fabSpace><Text>Row</Text></S></TabBarSpaceContext.Provider></P>);
    expect(Number(scrollStyle().scrollPaddingBottom)).toBeGreaterThanOrEqual(least({}, 80));
    expect(Number(contentStyle().paddingBottom)).toBeGreaterThanOrEqual(least({}, 80));
  });
  it('A11Y-P2-17 post web: Easy view (48 pt targets) grows the room with the FAB', () => {
    page('web', { fabSpace: true }, { easyView: true });
    expect(buildTheme({ easyView: true } as never).minTarget).toBe(48);
    expect(Number(scrollStyle().scrollPaddingBottom)).toBeGreaterThanOrEqual(least({ easyView: true }));
  });
  it('A11Y-P2-17 post web: a larger text size grows the room (the FAB word and caption grow), never shrinks it', () => {
    const at = (fontScale: number) => { const t = page('web', { fabSpace: true }, { fontScale }); const v = Number(scrollStyle().scrollPaddingBottom); t.unmount(); return v; };
    const [one, two, three] = [at(1), at(2), at(3.1)];
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
    const t = buildTheme({ fontScale: 3.1 } as never);
    expect(three).toBeGreaterThanOrEqual(SPACE.lg + (t.text('body').lineHeight ?? 0) * 3.1);
  });
  it('A11Y-P2-17 post web: a screen that does not scroll still pads its bottom by the room', () => {
    render(<P os="web"><S fabSpace scroll={false} testID="s"><Text>Row</Text></S></P>);
    expect(screen.UNSAFE_queryByType(ScrollView)).toBeNull();
    const pads = screen.UNSAFE_getAllByType(View).map((v) => Number(flat(v.props.style).paddingBottom ?? 0));
    expect(Math.max(...pads)).toBeGreaterThanOrEqual(least());
  });
  it('A11Y-P2-17 post web: fabSpace false is the same as leaving it out', () => {
    page('web', { fabSpace: false });
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
  });
  it('A11Y-P2-17 post web: with a footer the scroll area still keeps the room (the FAB floats over the screen, not the footer)', () => {
    render(<P os="web"><S fabSpace footer={<Button label="Save" onPress={() => {}} />}><Text>Row</Text></S></P>);
    expect(Number(scrollStyle().scrollPaddingBottom)).toBeGreaterThanOrEqual(least());
  });
  it('A11Y-P2-17 post web: the FAB itself is unchanged by fabSpace (same layer padding with or without it)', () => {
    const layer = () => flat(screen.getByTestId('f-layer').props.style).paddingBottom;
    const a = render(<P os="web"><View><S><Text>Row</Text></S><FAB label="Add item" icon={{ sf: 'plus', md: 'add' }} onPress={() => {}} testID="f" /></View></P>);
    const before = layer();
    a.unmount();
    render(<P os="web"><View><S fabSpace><Text>Row</Text></S><FAB label="Add item" icon={{ sf: 'plus', md: 'add' }} onPress={() => {}} testID="f" /></View></P>);
    expect(layer()).toBe(before);
    expect(before).toBe(SPACE.lg);
  });
});
