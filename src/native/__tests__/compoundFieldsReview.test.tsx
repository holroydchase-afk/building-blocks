// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UXR-1, UXR-2, UXR-9, UXR-9b: ux-reviewer findings on the compound fields (docs/runs/2026-12-03-ux-reviewer-compound-fields.md).
// Written first (red) by qa-tdd, 2026-12-03. Same ids and testID contract as buttonGroup.test.tsx and combobox.test.tsx.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { ButtonGroup, Combobox, contrast, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { COMBOS } from './modes';

type A = Record<string, unknown>;
const BG = ButtonGroup as unknown as React.ComponentType<A>;
const CB = Combobox as unknown as React.ComponentType<A>;
const P = ThemeProvider as unknown as React.ComponentType<A & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });
const RANGE = [{ key: 'day', label: 'Day' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }];
const OPTIONS = [{ value: 'red', label: 'Red' }, { value: 'green', label: 'Green' }, { value: 'gold', label: 'Gold', disabled: true }, { value: 'blue', label: 'Blue' }];
afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

describe('UXR-1 ButtonGroup focus ring on the filled item (web, borderColor ring per CS2-13)', () => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('UXR-1 %s: selected focused item rings with focusRingOnAccent; others keep focusRing', (_l, combo) => {
    const th = buildTheme({ theme: combo.theme, dark: combo.dark, highContrast: combo.highContrast });
    render(<P theme={combo.theme} dark={combo.dark} highContrast={combo.highContrast} os="web"><BG label="Range" items={RANGE} value="week" onChange={() => {}} testID="bg" /></P>);
    const ring = (k: string) => flat(screen.getByTestId(`bg-item-${k}`).props.style).borderColor; // CS2-13: the web ring is a 2 wide border, clear when blurred
    fireEvent(screen.getByTestId('bg-item-week'), 'focus');
    expect(ring('week')).toBe(th.extras.focusRingOnAccent);
    expect(contrast(th.extras.focusRingOnAccent, th.c.accent)).toBeGreaterThanOrEqual(3);
    fireEvent(screen.getByTestId('bg-item-week'), 'blur');
    fireEvent(screen.getByTestId('bg-item-day'), 'focus');
    expect(ring('day')).toBe(th.extras.focusRing);
    expect(ring('week')).not.toBe(th.extras.focusRingOnAccent); // no ring left on the blurred selected item
  });
});

describe('UXR-2 Combobox announces the count on iOS', () => {
  const run = (os: string) => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    render(<P theme="paper" os={os}><CB label="Colour" value="" options={OPTIONS} onChange={() => {}} testID="cb" /></P>);
    return spy;
  };
  const phoneType = (q: string) => act(() => { fireEvent.changeText(screen.getByTestId('cb-search'), q); });
  it('UXR-2 iOS: once per change of count, with the visible words, never repeated for the same count', () => {
    const spy = run('ios');
    fireEvent.press(screen.getByTestId('cb'));
    spy.mockClear(); // whether opening itself announces the starting count is the engineer's call
    phoneType('g');
    expect(spy.mock.calls.map((c) => c[0])).toEqual(['2 results']);
    expect(screen.getByText('2 results')).toBeTruthy();
    phoneType('gr');
    expect(spy.mock.calls.map((c) => c[0])).toEqual(['2 results', '1 result']);
    phoneType('gre');
    expect(spy).toHaveBeenCalledTimes(2); // count unchanged: nothing new
    phoneType('zz');
    expect(spy.mock.calls.map((c) => c[0])).toEqual(['2 results', '1 result', 'No results']);
    phoneType('zzz');
    expect(spy).toHaveBeenCalledTimes(3); // still no results: nothing new
  });
  it('UXR-2 iOS: a custom resultsLabel and emptyText are what is spoken', () => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    render(<P theme="paper" os="ios"><CB label="Colour" value="" options={OPTIONS} onChange={() => {}} testID="cb" resultsLabel={(n: number) => `${n} found`} emptyText="Nothing" /></P>);
    fireEvent.press(screen.getByTestId('cb')); spy.mockClear();
    phoneType('g'); phoneType('zz');
    expect(spy.mock.calls.map((c) => c[0])).toEqual(['2 found', 'Nothing']);
  });
  it('UXR-2 not on the web and not on Android (the live region covers them)', () => {
    const web = run('web');
    act(() => { fireEvent.changeText(screen.getByTestId('cb'), 'g'); });
    act(() => { fireEvent.changeText(screen.getByTestId('cb'), 'zz'); });
    fireEvent(screen.getByTestId('cb'), 'keyDown', key('Escape'));
    expect(web).not.toHaveBeenCalled();
    screen.unmount();
    const android = run('android');
    fireEvent.press(screen.getByTestId('cb'));
    phoneType('g'); phoneType('zz');
    expect(android).not.toHaveBeenCalled();
  });
  it('UXR-2 iOS: nothing is announced while the list is closed', () => {
    const spy = run('ios');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('UXR-9 default count words are singular for one', () => {
  const count = () => screen.getByTestId('cb-count').findAll((x: { type: unknown }) => x.type === 'Text').map((t: { children: unknown[] }) => t.children.join('')).join('');
  it('UXR-9 "1 result", "n results", "No results" (web)', () => {
    render(<P theme="paper" os="web"><CB label="Colour" value="" options={OPTIONS} onChange={() => {}} testID="cb" /></P>);
    const type = (q: string) => act(() => { fireEvent.changeText(screen.getByTestId('cb'), q); });
    type('g'); expect(count()).toBe('2 results');
    type('gr'); expect(count()).toBe('1 result');
    type('zz'); expect(count()).toBe('No results');
  });
  it('UXR-9 the same words on the phone sheet', () => {
    render(<P theme="paper" os="ios"><CB label="Colour" value="" options={OPTIONS} onChange={() => {}} testID="cb" /></P>);
    fireEvent.press(screen.getByTestId('cb'));
    act(() => { fireEvent.changeText(screen.getByTestId('cb-search'), 'bl'); });
    expect(screen.getByText('1 result')).toBeTruthy();
    expect(screen.queryByText('1 results')).toBeNull();
  });
  it('UXR-9b emptyText defaults to "No results" (and stays exactly that; ButtonGroup has no emptyText prop, 0 items renders nothing)', () => {
    render(<P theme="paper" os="web"><CB label="Colour" value="" options={[]} onChange={() => {}} testID="cb" /></P>);
    fireEvent(screen.getByTestId('cb'), 'keyDown', key('ArrowDown'));
    expect(screen.getByText('No results')).toBeTruthy();
    screen.unmount();
    render(<P theme="paper"><BG label="Range" items={[]} value="x" onChange={() => {}} testID="bg" /></P>);
    expect(screen.queryByTestId('bg')).toBeNull();
  });
});
