// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R16 (filed by the decisions run, docs/runs/2026-12-15-qa-tdd-a11y-decisions.md): Screen's `fabSpace` keeps the FAB's
// room clear only on the web, so on iOS and Android a FAB still covers the last rows of a list and a control that has
// focus (WCAG 2.2 2.4.11 Focus Not Obscured (Minimum); on a phone, the screen reader's focus and a switch-control or
// keyboard user's highlight). Written first (red) by qa-tdd, 2026-12-16. Phones get the same room as bottom padding on the
// scroll content (React Native has no scroll-padding, so that part stays web only): the FAB's whole layer, as FAB draws
// it, which on a phone also sits above the bottom safe area (FAB's SafeAreaView has the bottom edge). Nothing changes on a
// screen that does not opt in. The platform comes from the ThemeProvider `os` prop.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Screen, SPACE, TabBarSpaceContext, ThemeProvider } from '..';
import { buildTheme } from '../theme';

type OS = 'ios' | 'android' | 'web';
type Style = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Style => (StyleSheet.flatten(s as never) ?? {}) as Style;
const PHONES = ['ios', 'android'] as const;
const scroll = () => screen.UNSAFE_getByType(ScrollView).props as Record<string, unknown>;
const contentPad = () => Number(flat(scroll().contentContainerStyle).paddingBottom ?? 0);
const page = (os: OS, props: Record<string, unknown> = {}, theme: Record<string, unknown> = {}) =>
  render(<P os={os} {...theme}><Screen testID="s" {...props}><Text>Row</Text></Screen></P>);
/** The least room a FAB layer takes: bottom gap, tab bar, button at minTarget, bottom safe area. */
const least = (theme: Record<string, unknown> = {}, under = 0, inset = 0) => buildTheme(theme as never).minTarget + SPACE.lg + under + inset;
const INSETS = { top: 47, bottom: 34, left: 0, right: 0 };

describe('QA-R16 Screen fabSpace on phones: the content keeps the FAB\'s room at the bottom', () => {
  it.each(PHONES)('QA-R16 %s: with fabSpace the scroll content ends with at least the FAB\'s room', (os) => {
    page(os, { fabSpace: true });
    expect(contentPad()).toBeGreaterThanOrEqual(least());
  });
  it.each(PHONES)('QA-R16 %s: the room includes the bottom safe area, as the FAB sits above it', (os) => {
    render(<P os={os}><SafeAreaInsetsContext.Provider value={INSETS}><Screen fabSpace><Text>Row</Text></Screen></SafeAreaInsetsContext.Provider></P>);
    expect(contentPad()).toBeGreaterThanOrEqual(least({}, 0, INSETS.bottom));
  });
  it.each(PHONES)('QA-R16 %s: under a floating tab bar the room includes the bar', (os) => {
    render(<P os={os}><TabBarSpaceContext.Provider value={80}><Screen fabSpace><Text>Row</Text></Screen></TabBarSpaceContext.Provider></P>);
    expect(contentPad()).toBeGreaterThanOrEqual(least({}, 80));
  });
  it.each(PHONES)('QA-R16 %s: a screen that does not scroll still pads its bottom by the room', (os) => {
    render(<P os={os}><Screen fabSpace scroll={false}><Text>Row</Text></Screen></P>);
    expect(screen.UNSAFE_queryByType(ScrollView)).toBeNull();
    const pads = screen.UNSAFE_getAllByType(View).map((v) => Number(flat(v.props.style).paddingBottom ?? 0));
    expect(Math.max(...pads)).toBeGreaterThanOrEqual(least());
  });
});

describe('QA-R16 guards: opt-in only, and no web-only style on phones', () => {
  it.each(PHONES)('QA-R16 %s: without fabSpace the content keeps its own bottom padding and the scroll view gets no style', (os) => {
    page(os);
    expect(contentPad()).toBe(SPACE.xxl);
    expect(scroll().style).toBeUndefined();
  });
  it.each(PHONES)('QA-R16 %s: fabSpace adds no scroll-padding style (a CSS property; React Native has none)', (os) => {
    page(os, { fabSpace: true });
    expect(flat(scroll().style)).not.toHaveProperty('scrollPaddingBottom');
  });
});

describe('QA-R16 post: the phone room follows the text size, the preset, the footer and the safe area', () => {
  it.each(PHONES)('QA-R16 post %s: a larger text size grows the room (1, 2, 3.1), never shrinks it', (os) => {
    const at = (fontScale: number) => { const t = page(os, { fabSpace: true }, { fontScale }); const v = contentPad(); t.unmount(); return v; };
    const [one, two, three] = [at(1), at(2), at(3.1)];
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
  });
  it.each(PHONES)('QA-R16 post %s: Easy view (48 pt targets) grows the room with the FAB', (os) => {
    page(os, { fabSpace: true }, { easyView: true });
    expect(contentPad()).toBeGreaterThanOrEqual(least({ easyView: true }));
  });
  it.each(PHONES)('QA-R16 post %s: fabSpace false is the same as leaving it out', (os) => {
    page(os, { fabSpace: false });
    expect(contentPad()).toBe(SPACE.xxl);
  });
  it.each(PHONES)('QA-R16 post %s: with a footer the content still keeps the room', (os) => {
    render(<P os={os}><Screen fabSpace footer={<Text>Save</Text>}><Text>Row</Text></Screen></P>);
    expect(contentPad()).toBeGreaterThanOrEqual(least());
  });
  it.each(PHONES)('QA-R16 post %s: a zero safe area adds nothing; a tall one (a 50 pt home area) is all added', (os) => {
    const at = (bottom: number) => {
      const t = render(<P os={os}><SafeAreaInsetsContext.Provider value={{ ...INSETS, bottom }}><Screen fabSpace><Text>Row</Text></Screen></SafeAreaInsetsContext.Provider></P>);
      const v = contentPad(); t.unmount(); return v;
    };
    const none = at(0);
    expect(none).toBe((() => { const t = page(os, { fabSpace: true }); const v = contentPad(); t.unmount(); return v; })());
    expect(at(50) - none).toBe(50);
  });
  it.each(PHONES)('QA-R16 post %s: the room is the same number the web uses for its content padding (one formula)', (os) => {
    const t = page('web', { fabSpace: true });
    const web = contentPad();
    t.unmount();
    page(os, { fabSpace: true });
    expect(contentPad()).toBe(web);
  });
  it('QA-R16 post web: the bottom safe area grows the web room too (the FAB layer keeps the bottom edge there as well)', () => {
    const t = page('web', { fabSpace: true });
    const plain = Number(flat(scroll().style).scrollPaddingBottom);
    t.unmount();
    render(<P os="web"><SafeAreaInsetsContext.Provider value={INSETS}><Screen fabSpace><Text>Row</Text></Screen></SafeAreaInsetsContext.Provider></P>);
    expect(Number(flat(scroll().style).scrollPaddingBottom)).toBe(plain + INSETS.bottom);
    expect(contentPad()).toBe(plain + INSETS.bottom);
  });
});
