// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P3-1 Screen with a floating tab bar (WCAG 2.2 2.4.11 Focus Not Obscured (Minimum)), docs/product/A11Y-CODE-FOLLOWUPS.md.
// Written first (red), 2026-12-19. The floating bar sits over the bottom of the screen. The content already ends with the
// bar's room (COV-21, COV-22), so the last row can scroll clear of it, but on the web the browser scrolls a focused control
// only as far as the scroll container's edge, which is behind the bar. Contract: on the web, under a floating tab bar and
// with no footer, Screen's scroll container gets scroll-padding-bottom equal to the bar's room (useTabBarSpace(), the bar's
// height plus its gap, its breathing room and the bottom safe area), so a control that gets keyboard focus scrolls above
// the bar, for every row, not only the last. No bar (room 0, also while the bar steps aside for typing), a footer (the
// footer already sits above the bar and the scroll area ends above it), or iOS and Android (React Native has no scroll
// padding): no scroll padding. With `fabSpace` the FAB's room, which includes the bar, wins.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppTabBar, Button, Screen, SPACE, TabBarSpaceContext, ThemeProvider } from '..';
import { buildTheme } from '../theme';

type OS = 'ios' | 'android' | 'web';
type Style = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const S = Screen as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Style => (StyleSheet.flatten(s as never) ?? {}) as Style;
const scroll = () => screen.UNSAFE_getByType(ScrollView).props as Record<string, unknown>;
const scrollStyle = () => flat(scroll().style);
const contentStyle = () => flat(scroll().contentContainerStyle);
const UNDER = 96;
const page = (os: OS, under: number, props: Record<string, unknown> = {}) =>
  render(<P os={os}><TabBarSpaceContext.Provider value={under}><S testID="s" {...props}><Text>Row</Text></S></TabBarSpaceContext.Provider></P>);
const ICON = { sf: 'house', md: 'home' };
const TABS = [{ key: 'home', label: 'Home', icon: ICON }, { key: 'me', label: 'Me', icon: ICON }];

describe('A11Y-P3-1 web: a floating tab bar keeps its room clear when focus scrolls into view', () => {
  it('A11Y-P3-1 web: under a floating bar with no footer, the scroll container has scroll-padding-bottom equal to the bar\'s room', () => {
    page('web', UNDER);
    expect(scrollStyle().scrollPaddingBottom).toBe(UNDER);
  });
  it('A11Y-P3-1 web: the content still ends with the bar\'s room plus its own padding (at least the scroll padding)', () => {
    page('web', UNDER);
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl + UNDER);
    expect(Number(contentStyle().paddingBottom)).toBeGreaterThanOrEqual(Number(scrollStyle().scrollPaddingBottom));
  });
  it('A11Y-P3-1 web: inside a real AppTabBar the scroll padding is the bar\'s height plus its two gaps (no safe area here)', () => {
    render(
      <P os="web">
        <AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t"><S><Text>Row</Text></S></AppTabBar>
      </P>,
    );
    const height = Number(flat(screen.getByTestId('t').props.style).height);
    expect(height).toBeGreaterThanOrEqual(buildTheme({ os: 'web' } as never).minTarget);
    expect(scrollStyle().scrollPaddingBottom).toBe(height + SPACE.lg * 2);
  });
});

describe('A11Y-P3-1 guards: no bar, a footer, phones', () => {
  it('A11Y-P3-1 web: no floating bar (room 0, also while the bar steps aside for typing): no scroll padding, usual content padding', () => {
    page('web', 0);
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
  });
  it('A11Y-P3-1 web: with a footer the footer holds the bar\'s room, so the scroll area gets no scroll padding', () => {
    page('web', UNDER, { footer: <Button label="Save" onPress={() => {}} /> });
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
  });
  it.each(['ios', 'android'] as const)('A11Y-P3-1 %s: no scroll padding (React Native has none); the content keeps the bar\'s room', (os) => {
    page(os, UNDER);
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl + UNDER);
  });
  it('A11Y-P3-1 web: with fabSpace under the bar, the FAB\'s room (which includes the bar) is the scroll padding, never less', () => {
    page('web', UNDER, { fabSpace: true });
    const pad = Number(scrollStyle().scrollPaddingBottom);
    expect(pad).toBeGreaterThan(UNDER);
    expect(pad).toBeGreaterThanOrEqual(UNDER + SPACE.lg + buildTheme({ os: 'web' } as never).minTarget);
  });
  it('A11Y-P3-1 web: scroll false under the bar: no ScrollView, the body still ends with the bar\'s room', () => {
    render(<P os="web"><TabBarSpaceContext.Provider value={UNDER}><S scroll={false}><Text>Row</Text></S></TabBarSpaceContext.Provider></P>);
    expect(screen.UNSAFE_queryByType(ScrollView)).toBeNull();
    const pads = screen.UNSAFE_getAllByType(View).map((v) => Number(flat(v.props.style).paddingBottom ?? 0));
    expect(Math.max(...pads)).toBe(SPACE.xxl + UNDER);
  });
});
