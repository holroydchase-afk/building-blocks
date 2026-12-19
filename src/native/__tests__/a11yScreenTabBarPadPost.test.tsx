// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P3-1 post-build (qa-tdd, 2026-12-19), WCAG 2.2 2.4.11 Focus Not Obscured (Minimum). Written after the build from what the
// diff revealed: the web scroll padding under a floating tab bar must follow the bar's real room as it changes (a bottom safe
// area, a larger text size, the bar stepping aside while a field is focused, a footer coming and going), and the FAB path
// that existed before keeps its own numbers. Contract and pre-build tests: a11yScreenTabBarPad.test.tsx.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { AppTabBar, Button, Field, Screen, SHOW_AGAIN_MS, SPACE, TabBarSpaceContext, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
type Style = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const S = Screen as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Style => (StyleSheet.flatten(s as never) ?? {}) as Style;
const scrollStyle = () => flat(screen.UNSAFE_getByType(ScrollView).props.style);
const contentStyle = () => flat(screen.UNSAFE_getByType(ScrollView).props.contentContainerStyle);
const UNDER = 96;
const ICON = { sf: 'house', md: 'home' };
const TABS = [{ key: 'home', label: 'Home', icon: ICON }, { key: 'me', label: 'Me', icon: ICON }];
const page = (os: OS, under: number, props: Record<string, unknown> = {}) => (
  <P os={os}><TabBarSpaceContext.Provider value={under}><S {...props}><Text>Row</Text></S></TabBarSpaceContext.Provider></P>
);
const barHeight = () => Number(flat(screen.getByTestId('t').props.style).height);

describe('A11Y-P3-1 post: the scroll padding follows the real bar', () => {
  it('A11Y-P3-1 web: with a bottom safe area (a phone with a home indicator), the scroll padding includes it', () => {
    const insets = { top: 0, right: 0, bottom: 34, left: 0 };
    render(
      <SafeAreaInsetsContext.Provider value={insets}>
        <P os="web"><AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t"><S><Text>Row</Text></S></AppTabBar></P>
      </SafeAreaInsetsContext.Provider>,
    );
    expect(scrollStyle().scrollPaddingBottom).toBe(barHeight() + SPACE.lg * 2 + 34);
  });
  it('A11Y-P3-1 web: at a large text size the bar grows and the scroll padding grows with it', () => {
    const at = (fontScale: number) => {
      const r = render(<P os="web" fontScale={fontScale}><AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t"><S><Text>Row</Text></S></AppTabBar></P>);
      const out = { height: barHeight(), pad: Number(scrollStyle().scrollPaddingBottom) };
      r.unmount();
      return out;
    };
    const normal = at(1);
    const large = at(2);
    expect(large.height).toBeGreaterThan(normal.height);
    expect(large.pad).toBe(large.height + SPACE.lg * 2);
    expect(large.pad).toBeGreaterThan(normal.pad);
  });
});

describe('A11Y-P3-1 post: the bar steps aside while a field is focused', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  it('A11Y-P3-1 web: focusing a field drops the scroll padding; it comes back after the bar returns', () => {
    render(
      <P os="web">
        <AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t">
          <S><Field label="Name" value="" onChangeText={() => {}} /></S>
        </AppTabBar>
      </P>,
    );
    const pad = Number(scrollStyle().scrollPaddingBottom);
    expect(pad).toBeGreaterThan(0);
    const input = screen.getByLabelText('Name');
    act(() => { fireEvent(input, 'focus'); });
    expect(screen.queryByTestId('t')).toBeNull();
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    act(() => { fireEvent(input, 'blur'); });
    act(() => { jest.advanceTimersByTime(SHOW_AGAIN_MS); });
    expect(screen.getByTestId('t')).toBeTruthy();
    expect(scrollStyle().scrollPaddingBottom).toBe(pad);
  });
});

describe('A11Y-P3-1 post: a footer coming and going', () => {
  it('A11Y-P3-1 web: adding a footer removes the scroll padding, removing it puts the padding back', () => {
    const r = render(page('web', UNDER));
    expect(scrollStyle().scrollPaddingBottom).toBe(UNDER);
    r.rerender(page('web', UNDER, { footer: <Button label="Save" onPress={() => {}} /> }));
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    r.rerender(page('web', UNDER));
    expect(scrollStyle().scrollPaddingBottom).toBe(UNDER);
  });
});

describe('A11Y-P3-1 post: the FAB path that existed before', () => {
  it('A11Y-P3-1 web: fabSpace with no bar keeps its own scroll padding, and under a bar it is exactly the bar\'s room more', () => {
    render(page('web', 0, { fabSpace: true }));
    const alone = Number(scrollStyle().scrollPaddingBottom);
    expect(alone).toBeGreaterThan(0);
    screen.unmount();
    render(page('web', UNDER, { fabSpace: true }));
    expect(Number(scrollStyle().scrollPaddingBottom)).toBe(alone + UNDER);
    expect(contentStyle().paddingBottom).toBe(alone + UNDER);
  });
  it.each(['ios', 'android'] as const)('A11Y-P3-1 %s: fabSpace under a bar adds no scroll padding (phones have none)', (os) => {
    render(page(os, UNDER, { fabSpace: true }));
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl + UNDER);
  });
  it('A11Y-P3-1 web: a room that is not a number (NaN) is no bar: no scroll padding, usual content padding', () => {
    render(page('web', NaN));
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
  });
});

describe('A11Y-P3-1 post: a room that is not a usable size (BUG-1)', () => {
  // TabBarSpaceContext is public, so an app can put any number in it. A negative or infinite room is no room: a negative
  // scroll-padding is invalid CSS (the browser drops it) and an infinite one is not a length.
  for (const [name, under] of [['negative', -20], ['Infinity', Infinity], ['-Infinity', -Infinity]] as const) {
    it(`A11Y-P3-1 web BUG-1: a ${name} room gives no scroll padding and the usual content padding`, () => {
      render(page('web', under));
      expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
      expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
    });
  }
});
