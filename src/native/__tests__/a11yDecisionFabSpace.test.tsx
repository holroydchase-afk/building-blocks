// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-17 FAB covering a focused control (WCAG 2.2 2.4.11 Focus Not Obscured (Minimum)), docs/product/A11Y-CODE-FOLLOWUPS.md.
// Written first (red) by qa-tdd, 2026-12-16. The API picked is the smallest additive, optional one: a boolean `fabSpace` on
// Screen, default off, which a screen that shows a FAB passes. On the web it keeps the FAB's room clear at the bottom of the
// scroll area: scroll-padding-bottom on the scroll container (so the browser scrolls a focused control above the FAB, for
// any row, not only the last) and the same bottom padding on the content (so the last row can scroll clear of it). The room
// is the FAB's whole layer: its bottom gap (SPACE.lg) plus the tab bar under it, its button (at least minTarget, or the
// word's line at the current text size) and a compact FAB's caption line with its gap. Phones and screens without the prop
// are unchanged. The platform comes from the ThemeProvider `os` prop.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Screen, SPACE, ThemeProvider } from '..';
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

describe('A11Y-P2-17 guards: default off, phones unchanged', () => {
  it('A11Y-P2-17 web: without fabSpace the scroll container gets no scroll padding and the content keeps its own bottom padding', () => {
    page('web');
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(contentStyle().paddingBottom).toBe(SPACE.xxl);
  });
  it.each(PHONES)('A11Y-P2-17 %s: fabSpace changes nothing (no scroll padding, same content padding, same scroll style)', (os) => {
    const a = page(os);
    const before = { style: scroll().style, content: contentStyle() };
    a.unmount();
    page(os, { fabSpace: true });
    expect(scrollStyle()).not.toHaveProperty('scrollPaddingBottom');
    expect(scroll().style).toEqual(before.style);
    expect(contentStyle()).toEqual(before.content);
  });
});
