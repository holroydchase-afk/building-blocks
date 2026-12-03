// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CF-7 to CF-12, CF-23/CF-24/CF-27 (ButtonGroup part). SPEC-COMPOUND-FIELDS. Written first (red) by qa-tdd, 2026-12-03.
//
// ===== CONTRACT for the engineer (src/native/components/ButtonGroup.tsx, exported from index.ts with ButtonGroupProps) =====
// Spec props: { label, items: { key, label, icon?, disabled?, onPress? }[], value?, onChange?, testID? }.
// ASSUMED (spec silent), id = testID (default 'button-group'):
//   the group is `${id}` with accessibilityLabel = label and accessibilityRole 'radiogroup' (with value) or 'group' (without);
//   items are `${id}-item-${key}`, accessibilityRole 'radio' (toggle) or 'button' (actions), accessibilityLabel = item label,
//   accessibilityState { selected, disabled }, minHeight >= theme.minTarget, no fixed height or maxHeight on any of them, group never overflow hidden.
//   Selected = fill (backgroundColor differs from unselected) AND a heavier fontWeight on its label text (Txt emphasized).
//   A disabled item stays readable (style opacity 1) and does nothing on press.
//   Web (theme os web): the key handler (onKeyDown, event.key) is on the group or on each item (tests fire it on an item and let it bubble);
//   tabIndex 0 on the one active item, -1 on the others. Active starts at the selected item, else the first enabled item; focusing an item
//   (the 'focus' event) makes it active. ArrowLeft/ArrowRight move (wrapping, skipping disabled); in toggle mode they also select
//   (onChange(key)); in actions mode they only move. In right-to-left (I18nManager.isRTL) the two arrows swap. Home and End jump to the
//   first and last enabled item (and select in toggle mode). Keys call preventDefault.
//   Not web: no tabIndex requirement.
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { useState } from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import { ButtonGroup, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

type A = Record<string, unknown>;
const BG = ButtonGroup as unknown as React.ComponentType<A>;
const P = ThemeProvider as unknown as React.ComponentType<A & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const root = (p: string) => path.resolve(__dirname, '../../../', p);
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });
const RANGE = [{ key: 'day', label: 'Day' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }];
const th = buildTheme({ theme: 'paper', dark: false, highContrast: false });
const item = (k: string) => screen.getByTestId(`bg-item-${k}`);
afterEach(() => { jest.restoreAllMocks(); (I18nManager as { isRTL: boolean }).isRTL = false; });

function Toggle({ initial = 'day', items = RANGE, onChange }: { initial?: string; items?: A[]; onChange?: (k: string) => void }) {
  const [v, setV] = useState(initial);
  return <BG label="Range" items={items} value={v} onChange={(k: string) => { onChange?.(k); setV(k); }} testID="bg" />;
}
const webToggle = (p: A = {}) => render(<P theme="paper" os="web"><Toggle {...p} /></P>);
const tabs = (keys: string[]) => keys.filter((k) => item(k).props.tabIndex === 0);

eachTheme('CF-7 toggle: a radiogroup named by the label, 3 radios, one selected, and selected differs by more than colour', () => <BG label="Range" items={RANGE} value="week" onChange={() => {}} testID="bg" />, (tree, theme) => {
  const g = tree.getByTestId('bg');
  expect(g.props.accessibilityRole).toBe('radiogroup');
  expect(g.props.accessibilityLabel).toBe('Range');
  expect(tree.getAllByRole('radio')).toHaveLength(3);
  const sel = (k: string) => tree.getByTestId(`bg-item-${k}`).props.accessibilityState?.selected;
  expect([sel('day'), sel('week'), sel('month')]).toEqual([false, true, false]);
  const weight = (k: string, w: string) => flat(within(tree.getByTestId(`bg-item-${k}`)).getByText(w).props.style).fontWeight;
  expect(weight('week', 'Week')).not.toBe(weight('day', 'Day'));
  expect(flat(tree.getByTestId('bg-item-week').props.style).backgroundColor).not.toBe(flat(tree.getByTestId('bg-item-day').props.style).backgroundColor);
  expectLabelled(tree); expectTargets(tree, theme.minTarget); expectScalable(tree);
});

describe('CF-8 toggle presses', () => {
  it('CF-8 pressing Month calls onChange once with "month"; pressing the selected Week calls it 0 times', () => {
    const onChange = jest.fn();
    render(<P theme="paper"><BG label="Range" items={RANGE} value="week" onChange={onChange} testID="bg" /></P>);
    fireEvent.press(item('week'));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(item('month'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('month');
  });
  it('CF-8 a disabled item cannot be chosen and stays readable', () => {
    const onChange = jest.fn();
    render(<P theme="paper"><BG label="Range" items={[RANGE[0], { ...RANGE[1], disabled: true }, RANGE[2]]} value="day" onChange={onChange} testID="bg" /></P>);
    fireEvent.press(item('week'));
    expect(onChange).not.toHaveBeenCalled();
    expect(item('week').props.accessibilityState?.disabled).toBe(true);
    expect(Number(flat(item('week').props.style).opacity ?? 1)).toBe(1);
  });
});

describe('CF-9 attached actions (no value)', () => {
  it('CF-9 role group, items are buttons, each press calls its own onPress once, none is selected', () => {
    const a = jest.fn(); const b = jest.fn();
    render(<P theme="paper"><BG label="Edit" testID="bg" items={[{ key: 'cut', label: 'Cut', onPress: a }, { key: 'copy', label: 'Copy', onPress: b }]} /></P>);
    expect(screen.getByTestId('bg').props.accessibilityRole).toBe('group');
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    for (const k of ['cut', 'copy']) expect(item(k).props.accessibilityState?.selected).toBeFalsy();
    fireEvent.press(item('cut'));
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 0]);
    fireEvent.press(item('copy'));
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
  });
  it('CF-9 an item with no onPress does not throw when pressed', () => {
    render(<P theme="paper"><BG label="Edit" testID="bg" items={[{ key: 'cut', label: 'Cut' }]} /></P>);
    expect(() => fireEvent.press(item('cut'))).not.toThrow();
  });
});

describe('CF-10 keyboard (web)', () => {
  const MID_OFF = [RANGE[0], { ...RANGE[1], disabled: true }, RANGE[2]];
  it('CF-10 ArrowRight selects Month (Week skipped), another wraps to Day, and only the active item is a tab stop', () => {
    const onChange = jest.fn();
    webToggle({ items: MID_OFF, onChange });
    expect(tabs(['day', 'week', 'month'])).toEqual(['day']);
    fireEvent(item('day'), 'focus');
    const k = key('ArrowRight');
    fireEvent(item('day'), 'keyDown', k);
    expect(onChange).toHaveBeenLastCalledWith('month');
    expect(k.preventDefault).toHaveBeenCalled();
    expect(item('month').props.accessibilityState?.selected).toBe(true);
    expect(tabs(['day', 'week', 'month'])).toEqual(['month']);
    fireEvent(item('month'), 'keyDown', key('ArrowRight'));
    expect(onChange).toHaveBeenLastCalledWith('day');
    expect(tabs(['day', 'week', 'month'])).toEqual(['day']);
  });
  it('CF-10 ArrowLeft wraps backwards, Home and End jump to the first and last enabled item', () => {
    const onChange = jest.fn();
    webToggle({ items: MID_OFF, onChange });
    fireEvent(item('day'), 'keyDown', key('ArrowLeft'));
    expect(onChange).toHaveBeenLastCalledWith('month');
    fireEvent(item('month'), 'keyDown', key('Home'));
    expect(onChange).toHaveBeenLastCalledWith('day');
    fireEvent(item('day'), 'keyDown', key('End'));
    expect(onChange).toHaveBeenLastCalledWith('month');
  });
  it('CF-10 in right-to-left the arrows swap', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    const onChange = jest.fn();
    webToggle({ items: MID_OFF, onChange });
    fireEvent(item('day'), 'keyDown', key('ArrowLeft'));
    expect(onChange).toHaveBeenLastCalledWith('month');
    fireEvent(item('month'), 'keyDown', key('ArrowRight'));
    expect(onChange).toHaveBeenLastCalledWith('day');
  });
  it('CF-10 in actions mode arrows only move the tab stop and never press', () => {
    const onPress = jest.fn();
    render(<P theme="paper" os="web"><BG label="Edit" testID="bg" items={[{ key: 'a', label: 'A', onPress }, { key: 'b', label: 'B', onPress }, { key: 'c', label: 'C', disabled: true, onPress }]} /></P>);
    const stops = () => ['a', 'b', 'c'].filter((k) => item(k).props.tabIndex === 0);
    expect(stops()).toEqual(['a']);
    fireEvent(item('a'), 'keyDown', key('ArrowRight'));
    expect(stops()).toEqual(['b']);
    fireEvent(item('b'), 'keyDown', key('ArrowRight'));
    expect(stops()).toEqual(['a']); // c is disabled: wraps
    expect(onPress).not.toHaveBeenCalled();
  });
  it('CF-10 focusing an item with the pointer makes it the single tab stop', () => {
    webToggle();
    fireEvent(item('month'), 'focus');
    expect(tabs(['day', 'week', 'month'])).toEqual(['month']);
  });
});

describe('CF-11 degenerate input', () => {
  it('CF-11 0 items renders nothing', () => {
    render(<P theme="paper"><BG label="Range" items={[]} value="x" onChange={() => {}} testID="bg" /></P>);
    expect(screen.queryByTestId('bg')).toBeNull();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
  it('CF-11 a value matching no key selects nothing and the first enabled item is the tab stop (web)', () => {
    render(<P theme="paper" os="web"><BG label="Range" items={[{ ...RANGE[0], disabled: true }, RANGE[1], RANGE[2]]} value="zzz" onChange={() => {}} testID="bg" /></P>);
    for (const k of ['day', 'week', 'month']) expect(item(k).props.accessibilityState?.selected).toBe(false);
    expect(tabs(['day', 'week', 'month'])).toEqual(['week']);
  });
  it('CF-11 all disabled: still readable and inert, and no key moves anything', () => {
    const onChange = jest.fn();
    render(<P theme="paper" os="web"><BG label="Range" testID="bg" value="day" onChange={onChange} items={RANGE.map((i) => ({ ...i, disabled: true }))} /></P>);
    for (const k of ['day', 'week', 'month']) {
      expect(screen.getByText(RANGE.find((i) => i.key === k)!.label)).toBeTruthy();
      expect(item(k).props.accessibilityState?.disabled).toBe(true);
      expect(Number(flat(item(k).props.style).opacity ?? 1)).toBe(1);
      fireEvent.press(item(k));
      fireEvent(item(k), 'keyDown', key('ArrowRight'));
    }
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CF-11 a toggle with no onChange does not throw when pressed', () => {
    render(<P theme="paper"><BG label="Range" items={RANGE} value="day" testID="bg" /></P>);
    expect(() => fireEvent.press(item('week'))).not.toThrow();
  });
});

describe('CF-12 large text', () => {
  it('CF-12 at 200 percent text scale labels wrap, nothing clips, every item is at least minTarget tall', () => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    jest.spyOn(dims, 'default').mockReturnValue({ width: 360, height: 640, scale: 3, fontScale: 2 });
    const long = [{ key: 'a', label: 'Every other Thursday afternoon' }, { key: 'b', label: 'Quarterly' }];
    render(<P theme="paper"><BG label="Repeat" items={long} value="a" onChange={() => {}} testID="bg" /></P>);
    expectScalable(screen);
    const g = flat(screen.getByTestId('bg').props.style);
    expect(g.height).toBeUndefined(); expect(g.maxHeight).toBeUndefined(); expect(g.overflow).not.toBe('hidden');
    for (const k of ['a', 'b']) {
      const s = flat(item(k).props.style);
      expect(Number(s.minHeight)).toBeGreaterThanOrEqual(th.minTarget);
      expect(s.height).toBeUndefined(); expect(s.maxHeight).toBeUndefined();
    }
    const text = within(item('a')).getByText('Every other Thursday afternoon');
    expect(text.props.numberOfLines).toBeUndefined();
  });
});

describe('CF-23 / CF-24 / CF-27 ButtonGroup package parts', () => {
  const src = fs.readFileSync(root('src/native/index.ts'), 'utf8');
  it('CF-23 one index line with its prop type; package.json dependencies unchanged', () => {
    const mine = src.split('\n').filter((l) => l.includes("from './components/ButtonGroup'"));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatch(/type ButtonGroupProps/);
    const deps = (JSON.parse(fs.readFileSync(root('package.json'), 'utf8')) as { dependencies: Record<string, string> }).dependencies;
    expect(deps).toEqual({ '@noble/ciphers': '2.1.1', '@noble/curves': '2.0.1', '@noble/hashes': '2.0.1', 'jpeg-js': '0.4.4', 'ts-mls': '1.6.4' });
  });
  it('CF-24 two stories (Light, Dark), a docs page, and no product words', () => {
    const story = fs.readFileSync(root('src/native/stories/ButtonGroup.stories.tsx'), 'utf8');
    expect(story).toMatch(/export const Light\b/);
    expect(story).toMatch(/export const Dark\b/);
    for (const f of ['src/native/components/ButtonGroup.tsx', 'src/native/stories/ButtonGroup.stories.tsx', 'docs/components/ButtonGroup.md']) {
      expect([f, /hearth|famil(y|ies)|photo|grandparent/i.test(fs.readFileSync(root(f), 'utf8'))]).toEqual([f, false]);
    }
  });
  it('CF-27 the docs page does not claim device proof (CF-25 is owed)', () => {
    const docs = fs.readFileSync(root('docs/components/ButtonGroup.md'), 'utf8');
    expect(docs).not.toMatch(/verified on a phone/i);
    expect(docs).not.toMatch(/tested with VoiceOver/i);
  });
});
