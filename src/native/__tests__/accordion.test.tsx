// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-13.1..CG-13.4 Accordion (SPEC-COMPONENT-GAPS batch P6). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Accordion({ items: { key, title, children, detail? }[], multiple? = false, defaultOpen?: string[], testID? }).
//   Header per item: Pressable `${testID}-header-${key}`, accessibilityRole button, accessibilityLabel = title,
//   accessibilityState { expanded }, aria-expanded on web, minHeight theme.minTarget, title drawn as text, detail (if any) drawn muted.
//   The body is mounted only while open: View `${testID}-body-${key}` with role="region" and accessibilityLabel = title.
//   Pressing a header toggles it; with multiple false, opening one closes the others; multiple true leaves the others alone.
//   defaultOpen lists keys open on first render (only the first is used when multiple is false). Chevron `${testID}-chevron-${key}`
//   is decorative (hidden from screen readers) and rotates with Animated.timing; with theme.reduceMotion no animation runs.
//   Web only (os "web"): onKeyDown on a header handles ArrowDown/ArrowUp (next/previous header, wrapping), Home and End by calling
//   .focus() on that header's host instance and preventDefault(). Enter and Space are the Pressable's own press (role button).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { Accordion } from '..';
import { ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
afterEach(() => { jest.restoreAllMocks(); });

const items = [
  { key: 'a', title: 'First', children: <Text>Body of first</Text>, detail: 'Quick note' },
  { key: 'b', title: 'Second', children: <Text>Body of second</Text> },
  { key: 'c', title: 'Third', children: <Text>Body of third</Text> },
];
const ui = (props: Record<string, unknown> = {}, p: Record<string, unknown> = {}) => render(<P {...p}><Accordion items={items} testID="a" {...props} /></P>);
const head = (k: string) => screen.getByTestId(`a-header-${k}`);
const body = (k: string) => screen.queryByTestId(`a-body-${k}`);

eachTheme('CG-13.1/13.3 Accordion headers: button, name, expanded, 44 pt, labelled, scalable', () => <Accordion items={items} defaultOpen={['b']} testID="a" />, (tree, theme) => {
  const hs = tree.getAllByRole('button');
  expect(hs).toHaveLength(3);
  expect(tree.getByTestId('a-header-a').props.accessibilityState.expanded).toBe(false);
  expect(tree.getByTestId('a-header-b').props.accessibilityState.expanded).toBe(true);
  expect(flat(tree.getByTestId('a-header-a').props.style).minHeight).toBeGreaterThanOrEqual(theme.minTarget);
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
});

describe('CG-13.1 header semantics', () => {
  it('is a button named by the title with expanded false, then true (react-native-web turns it into aria-expanded)', () => {
    ui({}, { os: 'web' });
    expect(head('a').props.accessibilityRole).toBe('button');
    expect(head('a').props.accessibilityLabel).toBe('First');
    expect(head('a').props.accessibilityState).toMatchObject({ expanded: false });
    fireEvent.press(head('a'));
    expect(head('a').props.accessibilityState).toMatchObject({ expanded: true });
  });
  it('draws the title and the detail as text; the chevron is hidden from screen readers', () => {
    ui();
    expect(screen.getByText('First')).toBeTruthy();
    expect(screen.getByText('Quick note')).toBeTruthy();
    const chev = screen.getByTestId('a-chevron-a', { includeHiddenElements: true });
    expect(chev.props.accessibilityElementsHidden === true || chev.props.importantForAccessibility === 'no-hide-descendants' || chev.props['aria-hidden'] === true).toBe(true);
  });
  it('the open body is a region named by its header', () => {
    ui({ defaultOpen: ['a'] });
    const region = screen.getByTestId('a-body-a');
    expect(region.props.role).toBe('region');
    expect(region.props.accessibilityLabel).toBe('First');
  });
  it('renders no header for an empty list', () => {
    render(<P><Accordion items={[]} testID="a" /></P>);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('CG-13.2 opening shows the body; multiple false closes the others', () => {
  it('mounts the body only while open and toggles on press', () => {
    ui();
    expect(body('a')).toBeNull();
    fireEvent.press(head('a'));
    expect(screen.getByText('Body of first')).toBeTruthy();
    fireEvent.press(head('a'));
    expect(screen.queryByText('Body of first')).toBeNull();
  });
  it('closes the others by default', () => {
    ui({ defaultOpen: ['a'] });
    fireEvent.press(head('b'));
    expect(body('a')).toBeNull();
    expect(body('b')).toBeTruthy();
    expect(head('a').props.accessibilityState.expanded).toBe(false);
  });
  it('multiple keeps the others open', () => {
    ui({ multiple: true, defaultOpen: ['a'] });
    fireEvent.press(head('b'));
    expect(body('a')).toBeTruthy();
    expect(body('b')).toBeTruthy();
  });
  it('defaultOpen opens that key on first render; without multiple only the first key counts', () => {
    ui({ defaultOpen: ['b', 'c'] });
    expect(body('b')).toBeTruthy();
    expect(body('c')).toBeNull();
  });
  it('an unknown defaultOpen key opens nothing and does not crash', () => {
    ui({ defaultOpen: ['zzz'] });
    expect(screen.queryByTestId(/a-body-/)).toBeNull();
  });
});

describe('CG-13.3 content wraps and never clips at 200 percent text', () => {
  it('headers have a minHeight, not a fixed height, and titles are not truncated', () => {
    ui({ defaultOpen: ['a'] });
    const s = flat(head('a').props.style);
    expect(s.height).toBeUndefined();
    expect(s.minHeight).toBeDefined();
    const texts = screen.UNSAFE_root.findAll((n: { type: unknown; props: Record<string, unknown> }) => n.type === 'Text');
    expect(texts.filter((t) => t.props.numberOfLines !== undefined)).toHaveLength(0);
  });
  it('a settled open body has no fixed height or hidden overflow', () => {
    ui({ defaultOpen: ['a'] });
    const s = flat(screen.getByTestId('a-body-a').props.style);
    expect(s.height).toBeUndefined();
    expect(s.maxHeight).toBeUndefined();
    expect(s.overflow).not.toBe('hidden');
  });
  it('the title uses a text style that scales (no allowFontScaling false) at fontScale 2', () => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    jest.spyOn(dims, 'default').mockReturnValue({ width: 320, height: 640, scale: 3, fontScale: 2 });
    const tree = ui({ defaultOpen: ['a'] });
    expectScalable(tree);
    expect(screen.getByText('Body of first')).toBeTruthy();
  });
});

describe('CG-13.2/13.3 motion', () => {
  it('animates the chevron when motion is allowed', () => {
    const timing = jest.spyOn(Animated, 'timing');
    ui();
    fireEvent.press(head('a'));
    expect(timing).toHaveBeenCalled();
  });
  it('runs no animation with reduceMotion, but the state still changes', () => {
    const timing = jest.spyOn(Animated, 'timing');
    ui({}, { reduceMotion: true });
    fireEvent.press(head('a'));
    expect(timing).not.toHaveBeenCalled();
    expect(head('a').props.accessibilityState.expanded).toBe(true);
    expect(body('a')).toBeTruthy();
  });
});

describe('CG-13.4 keyboard (web)', () => {
  const key = (k: string, from: string) => {
    const preventDefault = jest.fn();
    fireEvent(head(from), 'keyDown', { key: k, preventDefault });
    return preventDefault;
  };
  /** The header's ref is the mock View instance; give each one a focus() spy. */
  const spyFocus = () => Object.fromEntries(['a', 'b', 'c'].map((k) => {
    const f = jest.fn();
    const node = screen.UNSAFE_root.findAll((n: { props: Record<string, unknown>; instance: unknown }) => n.props.testID === `a-header-${k}` && !!n.instance)[0] as unknown as { instance: { focus: () => void } };
    node.instance.focus = f;
    return [k, f];
  })) as Record<string, jest.Mock>;
  it('Arrow Down and Up move between headers and wrap', () => {
    ui({}, { os: 'web' });
    const f = spyFocus();
    expect(key('ArrowDown', 'a')).toHaveBeenCalled();
    expect(f.b).toHaveBeenCalledTimes(1);
    key('ArrowDown', 'c');
    expect(f.a).toHaveBeenCalledTimes(1);
    key('ArrowUp', 'a');
    expect(f.c).toHaveBeenCalledTimes(1);
  });
  it('Home goes to the first header and End to the last', () => {
    ui({}, { os: 'web' });
    const f = spyFocus();
    key('End', 'a');
    expect(f.c).toHaveBeenCalledTimes(1);
    key('Home', 'b');
    expect(f.a).toHaveBeenCalledTimes(1);
  });
  it('other keys do nothing and are not swallowed', () => {
    ui({}, { os: 'web' });
    const f = spyFocus();
    expect(key('x', 'a')).not.toHaveBeenCalled();
    expect(f.a).not.toHaveBeenCalled();
    expect(f.b).not.toHaveBeenCalled();
  });
  it('Enter and Space do not toggle twice: the header is a button whose own press toggles once', () => {
    ui({}, { os: 'web' });
    fireEvent(head('a'), 'keyDown', { key: 'Enter', preventDefault: jest.fn() });
    expect(head('a').props.accessibilityState.expanded).toBe(false); // the Pressable turns Enter/Space into onPress itself
    fireEvent.press(head('a'));
    expect(head('a').props.accessibilityState.expanded).toBe(true);
  });
  it('phones have no key handler', () => {
    ui({}, { os: 'ios' });
    expect(head('a').props.onKeyDown).toBeUndefined();
  });
});
