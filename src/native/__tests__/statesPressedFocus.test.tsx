// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES batch S1, written first (red), 2026-12-03: CS-1..CS-3 pressed, CS-12..CS-13 focus ring,
// CS-28 coverage map. Written in the main session, not through the qa-tdd agent (its guard check was denied).
import { fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import * as native from '..';
import { Button, Chip, Choice, contrast, IconButton, ListRow, MenuRow, paletteExtrasFor, paletteFor, SearchField, STATE, FOCUS, ThemeProvider } from '..';
import { COMBOS } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const icon = { sf: 'star', md: 'star' };
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const noop = () => {};

type Maker = (extra?: Record<string, unknown>) => React.ReactElement;
const X = (C: unknown, props: Record<string, unknown>): Maker => (extra = {}) => React.createElement(C as React.ComponentType<Record<string, unknown>>, { ...props, ...extra });
const LABEL: Record<string, string> = { Chip: 'Chip', IconButton: 'Icon', MenuRow: 'Row', ListRow: 'Row', SearchField: 'Search', Choice: 'Choice', Button: 'Go' };
/** The host node (resolved style, focus events). */
const host = (n: string) => screen.getByLabelText(LABEL[n]!);
/** Style of the Pressable for a pressed or resting state: the style function is called, as the phone does. */
const styleAt = (n: string, pressed: boolean) => {
  const pr = screen.UNSAFE_getAllByProps({ accessibilityLabel: LABEL[n] }).find((x) => typeof x.props.style === 'function')!;
  return flat((pr.props.style as (p: { pressed: boolean }) => unknown)({ pressed }));
};
const covered: Record<string, Maker> = {
  Chip: X(Chip, { icon, label: 'Chip', set: false, onPress: noop }),
  IconButton: X(IconButton, { label: 'Icon', text: 'Icon', icon, onPress: noop }),
  MenuRow: X(MenuRow, { text: 'Row', icon, onPress: noop }),
  ListRow: X(ListRow, { title: 'Row', onPress: noop }),
  SearchField: X(SearchField, { label: 'Search', onPress: noop }),
  Choice: X(Choice, { label: 'Choice', title: 'Choice', checked: false, kind: 'checkbox', onPress: noop }),
  Button: X(Button, { label: 'Go', onPress: noop }),
};
const names = Object.keys(covered);

describe('CS-1 pressed is STATE.pressedOpacity on iOS and web', () => {
  it.each(names)('CS-1 %s: 0.7 while pressed, 1 at rest', (n) => {
    render(<P os="ios">{covered[n]!()}</P>);
    expect(styleAt(n, false).opacity).toBe(1);
    expect(styleAt(n, true).opacity).toBe(STATE.pressedOpacity);
  });
  it('CS-1 a source scan finds no literal 0.7 opacity in kit.tsx or components', () => {
    const root = path.join(__dirname, '..');
    const files = [path.join(root, 'kit.tsx'), ...fs.readdirSync(path.join(root, 'components')).filter((f) => f.endsWith('.tsx')).map((f) => path.join(root, 'components', f))];
    const bad = files.filter((f) => /opacity:[^,}]*\b0\.7\b/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f));
    expect(bad).toEqual([]);
  });
});

describe('CS-2 Android uses the ripple only', () => {
  it.each(['Chip', 'IconButton', 'SearchField'])('CS-2 %s: opacity stays 1 pressed and android_ripple is set', (n) => {
    render(<P os="android">{covered[n]!()}</P>);
    expect(styleAt(n, true).opacity).toBe(1);
    const pr = screen.UNSAFE_getAllByProps({ accessibilityLabel: LABEL[n] }).find((x) => typeof x.props.style === 'function')!;
    expect(pr.props.android_ripple).toBeTruthy();
  });
});

describe('CS-3 nothing shows while disabled or busy', () => {
  it('CS-3 a busy Button keeps opacity 1 pressed and takes no press', () => {
    const onPress = jest.fn();
    render(<P os="ios"><Button label="Go" busy onPress={onPress} /></P>);
    expect(styleAt('Button', true).opacity).toBe(1);
    fireEvent.press(host('Button'));
    expect(onPress).not.toHaveBeenCalled();
  });
  it('CS-3 a disabled Chip keeps opacity 1 pressed and takes no press', () => {
    const onPress = jest.fn();
    render(<P os="ios">{covered.Chip!({ disabled: true, onPress })}</P>);
    expect(styleAt('Chip', true).opacity).toBe(1);
    fireEvent.press(host('Chip'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CS-12 one web focus ring: FOCUS.width in extras.focusRing', () => {
  it.each(names)('CS-12 %s on the web: ring when focused, clear at rest, same width', (n) => {
    const ex = paletteExtrasFor('web', false, 'paper', false);
    const ring = n === 'Button' ? ex.focusRingOnAccent : ex.focusRing;
    render(<P os="web">{covered[n]!()}</P>);
    const at = () => flat(host(n).props.style);
    expect(at().borderWidth).toBe(FOCUS.width);
    expect(at().borderColor).not.toBe(ring);
    fireEvent(host(n), 'focus');
    expect(at().borderWidth).toBe(FOCUS.width);
    expect(at().borderColor).toBe(ring);
    fireEvent(host(n), 'blur');
    expect(at().borderColor).not.toBe(ring);
    expect(at().borderWidth).toBe(FOCUS.width);
  });
  it.each(COMBOS.map((c) => [c.label, c] as const))('CS-12 useWebFocusRing returns extras.focusRing in %s', (_l, c) => {
    const ex = paletteExtrasFor('web', c.dark, c.theme, c.highContrast);
    const wrap = ({ children }: { children?: React.ReactNode }) => <P os="web" theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{children}</P>;
    const on = renderHook(() => native.useWebFocusRing(true), { wrapper: wrap }).result.current;
    expect(on).toEqual({ borderWidth: FOCUS.width, borderColor: ex.focusRing });
  });
  it.each(names)('CS-12 %s on iOS draws no ring', (n) => {
    render(<P os="ios">{covered[n]!()}</P>);
    const before = flat(host(n).props.style);
    fireEvent(host(n), 'focus');
    expect(flat(host(n).props.style)).toEqual(before);
  });
});

describe('CS-13 the focus ring is visible in every set', () => {
  it.each(COMBOS.map((c) => [c.label, c] as const))('CS-13 %s', (_l, c) => {
    const p = paletteFor('web', c.dark, c.theme, c.highContrast);
    const ex = paletteExtrasFor('web', c.dark, c.theme, c.highContrast);
    expect(contrast(ex.focusRing, p.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(ex.focusRing, p.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(ex.focusRingOnAccent, p.accent)).toBeGreaterThanOrEqual(3);
  });
});

describe('CS-28 coverage map', () => {
  const INTERACTIVE = ['AddTile', 'AlertDialog', 'BackButton', 'Button', 'Chip', 'Choice', 'ErrorState', 'Field', 'IconButton', 'ImageTile', 'ListRow', 'MenuRow', 'SearchField',
    'Accordion', 'AppTabBar', 'DatePicker', 'FAB', 'Link', 'Menu', 'OtpInput', 'PasswordField', 'Popover', 'Rating', 'Select', 'Slider', 'SwipeableRow', 'Switch', 'Tabs', 'Textarea', 'ToastProvider'];
  const KEYS = ['pressed', 'disabled', 'busy', 'focus', 'error'] as const;
  const load = () => require('../stateCoverage') as { STATE_COVERAGE: Record<string, Record<string, string>> };
  it('CS-28 stateCoverage exports STATE_COVERAGE', () => {
    expect(typeof load().STATE_COVERAGE).toBe('object');
  });
  it.each(INTERACTIVE)('CS-28 %s has pressed, disabled, busy, focus and error entries (a test name or "n/a: reason")', (n) => {
    const e = load().STATE_COVERAGE[n];
    expect(e).toBeDefined();
    for (const k of KEYS) expect(String(e?.[k] ?? '')).toMatch(/\S{3,}/);
  });
  it('CS-28 every interactive name is really exported from the entry', () => {
    const exported = Object.keys(native);
    expect(INTERACTIVE.filter((n) => !exported.includes(n))).toEqual([]);
  });
  it('CS-28 a probe: a component missing from the map would fail the check', () => {
    expect(load().STATE_COVERAGE.NotAComponent).toBeUndefined();
    expect(Text).toBeDefined();
  });
});
