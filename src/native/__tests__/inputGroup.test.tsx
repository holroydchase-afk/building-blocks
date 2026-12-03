// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CF-1 to CF-6, CF-26 (InputGroup half), CF-23/CF-24/CF-27 (InputGroup part). SPEC-COMPOUND-FIELDS. Written first (red) by qa-tdd, 2026-12-03.
//
// ===== CONTRACT for the engineer (src/native/components/InputGroup.tsx, exported from index.ts with InputGroupProps) =====
// Spec props: { label, value, onChangeText, start?: Addon, end?: Addon, error?, testID?, ...TextInputProps };
//   Addon = { kind: 'text', text } | { kind: 'icon', name } | { kind: 'button', label, onPress, icon? }.
// ASSUMED (spec silent), id = testID (default 'input-group'):
//   the input (TextInput) is `${id}`; the bordered box is `${id}-box`; the start addon is `${id}-start`; the end addon is `${id}-end`
//   (the pressable itself for a button addon); dividers are Views `${id}-divider-start` and `${id}-divider-end`, 1 pt wide, drawn only
//   when that addon exists, hidden from the accessibility tree. Document order inside the box: start, divider-start, input, divider-end, end.
//   The input is named by `label` (accessibilityLabel) with a visible label Txt above, like Field; its accessibilityHint is the text addons' text
//   joined by a space ("https://"). Icon addons carry accessibilityElementsHidden + importantForAccessibility 'no-hide-descendants'.
//   A button addon is a kit Button-like control: accessibilityRole button, accessibilityLabel = its label, visible word = label.
//   Focus ring (web only): box style borderWidth 2 and borderColor theme.c.accent while the input is focused; the input itself draws no
//   accent border; a focused button addon draws its own accent border (same two keys) and the box ring goes.
//   Direction: only logical or flex layout; no physical left/right style keys (borderLeft*, marginRight, ...) on the box, addons, dividers.
//   Box: flexDirection 'row', no wrap, minHeight >= theme.minTarget; input flex 1 and minWidth 0 (no horizontal overflow).
//   Error: like Field (alert + aria-invalid on the input).
import { fireEvent, render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import { InputGroup, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

type A = Record<string, unknown>;
const IG = InputGroup as unknown as React.ComponentType<A>;
const P = ThemeProvider as unknown as React.ComponentType<A & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const root = (p: string) => path.resolve(__dirname, '../../../', p);
const PHYSICAL = /^(border(Left|Right)|margin(Left|Right)|padding(Left|Right)|left|right)/;
const PASTE = { kind: 'button', label: 'Paste', onPress: () => {} };
const web = (props: A) => render(<P theme="paper" os="web"><IG label="Website" value="" onChangeText={() => {}} testID="ig" {...props} /></P>);
const th = buildTheme({ theme: 'paper', dark: false, highContrast: false });
afterEach(() => { jest.restoreAllMocks(); (I18nManager as { isRTL: boolean }).isRTL = false; });

eachTheme('CF-1 exactly one element is named by the label, it is the input, and its hint carries the text addon', () => <IG label="Website" value="" onChangeText={() => {}} start={{ kind: 'text', text: 'https://' }} testID="ig" />, (tree) => {
  const named = tree.getAllByLabelText('Website');
  expect(named).toHaveLength(1);
  expect(named[0]).toBe(tree.getByTestId('ig'));
  expect(String(named[0]?.props.accessibilityHint)).toContain('https://');
  expect(tree.getByText('Website')).toBeTruthy(); // visible label
});
describe('CF-1 hint', () => {
  it('CF-1 both text addons are in the hint; no text addon means no stray hint', () => {
    render(<P theme="paper"><IG label="Price" value="" onChangeText={() => {}} start={{ kind: 'text', text: '$' }} end={{ kind: 'text', text: 'USD' }} testID="ig" /></P>);
    const hint = String(screen.getByTestId('ig').props.accessibilityHint);
    expect(hint).toContain('$');
    expect(hint).toContain('USD');
    screen.unmount();
    render(<P theme="paper"><IG label="Price" value="" onChangeText={() => {}} testID="ig" /></P>);
    expect(screen.getByTestId('ig').props.accessibilityHint ?? '').toBe('');
  });
});

eachTheme('CF-2 an icon start addon is hidden; a button end addon is a labelled button with a visible word and a full target', () => <IG label="Website" value="" onChangeText={() => {}} start={{ kind: 'icon', name: 'link' }} end={PASTE} testID="ig" />, (tree, theme) => {
  const icon = tree.getByTestId('ig-start', { includeHiddenElements: true });
  expect(icon.props.accessibilityElementsHidden === true || icon.props.importantForAccessibility === 'no-hide-descendants' || icon.props['aria-hidden'] === true).toBe(true);
  expect(tree.queryByTestId('ig-start')).toBeNull(); // hidden elements are not found by default queries
  const b = tree.getByTestId('ig-end');
  expect(b.props.accessibilityRole).toBe('button');
  expect(b.props.accessibilityLabel).toBe('Paste');
  expect(tree.getByText('Paste')).toBeTruthy();
  expectLabelled(tree); expectTargets(tree, theme.minTarget); expectScalable(tree);
});

describe('CF-3 focus ring (web)', () => {
  it('CF-3 focused input: 1 ring on the box, none on the input; the Paste button has its own ring and then the box ring is gone', () => {
    web({ end: PASTE });
    const box = () => flat(screen.getByTestId('ig-box').props.style);
    const inputStyle = () => flat(screen.getByTestId('ig').props.style);
    const ringed = (s: Record<string, unknown>) => s.borderColor === th.c.accent && Number(s.borderWidth) >= 2;
    expect(ringed(box())).toBe(false);
    fireEvent(screen.getByTestId('ig'), 'focus');
    expect(ringed(box())).toBe(true);
    expect(ringed(inputStyle())).toBe(false);
    fireEvent(screen.getByTestId('ig'), 'blur');
    fireEvent(screen.getByTestId('ig-end'), 'focus');
    expect(ringed(box())).toBe(false);
    expect(ringed(flat(screen.getByTestId('ig-end').props.style))).toBe(true);
    fireEvent(screen.getByTestId('ig-end'), 'blur');
    expect(ringed(flat(screen.getByTestId('ig-end').props.style))).toBe(false);
  });
  it('CF-3 on a phone no web ring is drawn on the box', () => {
    render(<P theme="paper" os="ios"><IG label="Website" value="" onChangeText={() => {}} testID="ig" /></P>);
    fireEvent(screen.getByTestId('ig'), 'focus');
    expect(flat(screen.getByTestId('ig-box').props.style).borderColor).not.toBe(th.c.accent);
  });
});

describe('CF-4 error', () => {
  it('CF-4 error shows as an alert and marks the input invalid; without it 0 alerts', () => {
    render(<P theme="paper"><IG label="Website" value="" onChangeText={() => {}} error="Enter a URL" testID="ig" /></P>);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Enter a URL')).toBeTruthy();
    expect(screen.getByTestId('ig').props['aria-invalid']).toBe(true);
    screen.unmount();
    render(<P theme="paper"><IG label="Website" value="" onChangeText={() => {}} testID="ig" /></P>);
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    expect(screen.getByTestId('ig').props['aria-invalid']).toBeFalsy();
  });
});

describe('CF-5 addons are inert except the button', () => {
  it('CF-5 a text addon press changes nothing; the button addon press calls onPress each time (2 for 2)', () => {
    const onChangeText = jest.fn();
    const onPress = jest.fn();
    render(<P theme="paper"><IG label="Amount" value="" onChangeText={onChangeText} start={{ kind: 'text', text: 'USD' }} end={{ kind: 'button', label: 'Max', onPress }} testID="ig" /></P>);
    fireEvent.press(screen.getByText('USD'));
    expect(onChangeText).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Max'));
    fireEvent.press(screen.getByLabelText('Max'));
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(onChangeText).not.toHaveBeenCalled();
  });
  it('CF-5 typing reaches onChangeText once with the text', () => {
    const onChangeText = jest.fn();
    render(<P theme="paper"><IG label="Amount" value="" onChangeText={onChangeText} testID="ig" /></P>);
    fireEvent.changeText(screen.getByTestId('ig'), '12');
    expect(onChangeText).toHaveBeenCalledTimes(1);
    expect(onChangeText).toHaveBeenCalledWith('12');
  });
});

describe('CF-6 right-to-left: one continuous edge, two dividers, no physical sides', () => {
  const order = () => {
    const ids = ['ig-start', 'ig-divider-start', 'ig', 'ig-divider-end', 'ig-end'];
    return screen.UNSAFE_root.findAll((n: { type: unknown; props: A }) => typeof n.type === 'string' && ids.includes(String(n.props.testID))).map((n) => String(n.props.testID));
  };
  const both = { start: { kind: 'text', text: 'https://' }, end: PASTE };
  it('CF-6 with both addons: exactly 2 dividers, 1 pt, in the order start, divider, input, divider, end', () => {
    render(<P theme="paper"><IG label="Website" value="" onChangeText={() => {}} testID="ig" {...both} /></P>);
    expect(order()).toEqual(['ig-start', 'ig-divider-start', 'ig', 'ig-divider-end', 'ig-end']);
    for (const id of ['ig-divider-start', 'ig-divider-end']) expect(flat(screen.getByTestId(id, { includeHiddenElements: true }).props.style).width).toBe(1);
  });
  it('CF-6 one addon gives 1 divider and none gives 0', () => {
    render(<P theme="paper"><IG label="Website" value="" onChangeText={() => {}} testID="ig" start={{ kind: 'text', text: 'https://' }} /></P>);
    expect(order()).toEqual(['ig-start', 'ig-divider-start', 'ig']);
    screen.unmount();
    render(<P theme="paper"><IG label="Website" value="" onChangeText={() => {}} testID="ig" /></P>);
    expect(order()).toEqual(['ig']);
  });
  it('CF-6 in right-to-left the order is unchanged (the platform flips a plain row), the box is a plain row, and no style uses a physical side', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    render(<P theme="paper"><IG label="Website" value="" onChangeText={() => {}} testID="ig" {...both} /></P>);
    expect(order()).toEqual(['ig-start', 'ig-divider-start', 'ig', 'ig-divider-end', 'ig-end']);
    const box = flat(screen.getByTestId('ig-box').props.style);
    expect(box.flexDirection).toBe('row');
    for (const id of ['ig-box', 'ig-start', 'ig-end', 'ig-divider-start', 'ig-divider-end']) {
      const bad = Object.keys(flat(screen.getByTestId(id, { includeHiddenElements: true }).props.style)).filter((k) => PHYSICAL.test(k));
      expect([id, bad]).toEqual([id, []]);
    }
  });
  it('CF-6 the border is one edge: the box has the border, the addons and input draw none of their own', () => {
    render(<P theme="paper" os="ios"><IG label="Website" value="" onChangeText={() => {}} testID="ig" {...both} /></P>);
    for (const id of ['ig-start', 'ig']) expect(Number(flat(screen.getByTestId(id).props.style).borderWidth ?? 0)).toBe(0);
    const box = flat(screen.getByTestId('ig-box').props.style);
    expect(Number(box.borderWidth ?? 0) + Number(box.borderBottomWidth ?? 0)).toBeGreaterThan(0);
  });
});

describe('CF-26 phone width', () => {
  it('CF-26 InputGroup is one line at least minTarget tall and cannot overflow sideways (360 by 640)', () => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    jest.spyOn(dims, 'default').mockReturnValue({ width: 360, height: 640, scale: 3, fontScale: 1 });
    render(<P theme="paper" os="ios"><IG label="Website" value="" onChangeText={() => {}} testID="ig" start={{ kind: 'text', text: 'https://' }} end={PASTE} /></P>);
    const box = flat(screen.getByTestId('ig-box').props.style);
    expect(Number(box.minHeight)).toBeGreaterThanOrEqual(th.minTarget);
    expect(box.flexDirection).toBe('row');
    expect(box.flexWrap ?? 'nowrap').toBe('nowrap');
    const input = flat(screen.getByTestId('ig').props.style);
    expect(input.flex).toBe(1);
    expect(input.minWidth).toBe(0);
  });
});

describe('CF-23 / CF-24 / CF-27 InputGroup package parts', () => {
  const src = fs.readFileSync(root('src/native/index.ts'), 'utf8');
  it('CF-23 one index line with its prop type, in alphabetical place among the component lines', () => {
    const lines = src.split('\n').filter((l) => l.includes("from './components/"));
    const mine = lines.filter((l) => l.includes("from './components/InputGroup'"));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatch(/type InputGroupProps/);
    const names = lines.map((l) => /export \{ (\w+)/.exec(l)?.[1] ?? '');
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
  it('CF-24 two stories (Light, Dark), a docs page, and no product words in the component, story or docs', () => {
    const story = fs.readFileSync(root('src/native/stories/InputGroup.stories.tsx'), 'utf8');
    expect(story).toMatch(/export const Light\b/);
    expect(story).toMatch(/export const Dark\b/);
    for (const f of ['src/native/components/InputGroup.tsx', 'src/native/stories/InputGroup.stories.tsx', 'docs/components/InputGroup.md']) {
      expect([f, /hearth|family|famil(y|ies)|photo|grandparent/i.test(fs.readFileSync(root(f), 'utf8'))]).toEqual([f, false]);
    }
  });
  it('CF-27 the docs page does not claim device proof (CF-25 is owed)', () => {
    const docs = fs.readFileSync(root('docs/components/InputGroup.md'), 'utf8');
    expect(docs).not.toMatch(/verified on a phone/i);
    expect(docs).not.toMatch(/tested with VoiceOver/i);
  });
});
