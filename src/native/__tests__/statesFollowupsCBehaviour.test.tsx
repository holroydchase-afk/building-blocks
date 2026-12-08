// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES-2 PR C (M2.3), post-build (green): disabled takes no press (CS2-11), the Field focus edge in 40 sets (CS2-14), PullToRefresh and ImageViewer states (CS2-16).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, ImageViewer, Link, paletteFor, PullToRefresh, Slider, Switch, Field, ThemeProvider } from '..';
import { COMBOS } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const el = (C: unknown, props: Record<string, unknown>) => React.createElement(C as React.ComponentType<Record<string, unknown>>, props);
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const noop = () => {};

type Inst = ReturnType<typeof screen.UNSAFE_root.findAll>[number];
/** The Pressable (the node with an onPress) for a label; its style may be a function of { pressed } or a plain style. */
const pressableByLabel = (label: string | RegExp): Inst => {
  const all = screen.UNSAFE_root.findAll((n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(String(n.props.accessibilityLabel ?? ''))));
  const withFn = all.find((n) => typeof n.props.style === 'function');
  const found = withFn ?? all[0];
  if (!found) throw new Error(`no pressable labelled ${String(label)}`);
  return found;
};
describe('CS2-11 Switch, Slider and Link take nothing while disabled', () => {
  it('CS2-11 Switch disabled: 1 press calls onValueChange 0 times and says disabled', () => {
    const onValueChange = jest.fn();
    render(<P>{el(Switch, { label: 'Wi-Fi', value: false, onValueChange, disabled: true })}</P>);
    const node = screen.getByLabelText('Wi-Fi');
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(node);
    expect(onValueChange).toHaveBeenCalledTimes(0);
  });
  it('CS2-11 Slider disabled: increment, decrement and the keys change nothing and it says disabled', () => {
    const onChange = jest.fn();
    render(<P os="web">{el(Slider, { label: 'Volume', value: 5, min: 0, max: 10, onChange, disabled: true, testID: 's' })}</P>);
    const node = screen.getByTestId('s');
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent(node, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    fireEvent(node, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    fireEvent(node, 'keyDown', { key: 'ArrowRight', preventDefault: () => {} });
    expect(onChange).toHaveBeenCalledTimes(0);
  });
  it('CS2-11 Slider enabled: one increment calls onChange once (regression guard)', () => {
    const onChange = jest.fn();
    render(<P>{el(Slider, { label: 'Volume', value: 5, min: 0, max: 10, onChange, testID: 's' })}</P>);
    fireEvent(screen.getByTestId('s'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(6);
  });
  it('CS2-11 Link disabled: 1 press calls onPress 0 times and says disabled', () => {
    const onPress = jest.fn();
    render(<P>{el(Link, { onPress, disabled: true, children: 'Terms' })}</P>);
    const node = screen.getByLabelText('Terms');
    expect(node.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(node);
    expect(onPress).toHaveBeenCalledTimes(0);
  });
  it('CS2-11 Link disabled with an href: 1 press does not open the address', () => {
    const { Linking } = require('react-native') as typeof import('react-native');
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    render(<P>{el(Link, { href: 'https://example.com', disabled: true, children: 'Terms' })}</P>);
    fireEvent.press(screen.getByLabelText('Terms'));
    expect(open).toHaveBeenCalledTimes(0);
    open.mockRestore();
  });
});


// ----------------------------------------------------------------------------------------------------------
describe('CS2-14 a focused Field on the web has a 2 wide edge in c.accent, 3:1 on the page, in every set', () => {
  for (const c of COMBOS) {
    it(`CS2-14 ${c.label}`, () => {
      const p = paletteFor('web', c.dark, c.theme, c.highContrast);
      render(<P os="web" theme={c.theme} dark={c.dark} highContrast={c.highContrast}>{el(Field, { label: 'Name', value: '', onChangeText: noop })}</P>);
      const input = screen.getByLabelText('Name');
      fireEvent(input, 'focus');
      const s = flat(screen.getByLabelText('Name').props.style);
      expect(s.borderWidth).toBe(2);
      expect(s.borderColor).toBe(p.accent);
      expect(contrast(p.accent, p.bg)).toBeGreaterThanOrEqual(3);
    });
  }
});

// ----------------------------------------------------------------------------------------------------------
describe('CS2-16 PullToRefresh and ImageViewer states, and the containers that carry none of their own', () => {
  it('CS2-16 PullToRefresh refreshing: the refresh button is busy and 2 presses call onRefresh 0 times', () => {
    const onRefresh = jest.fn().mockResolvedValue(undefined);
    render(<P>{el(PullToRefresh, { onRefresh, refreshing: true, testID: 'p', children: el(require('react-native').ScrollView, {}) })}</P>);
    const btn = screen.getByTestId('p-refresh');
    expect(btn.props.accessibilityState).toMatchObject({ busy: true });
    fireEvent.press(btn);
    fireEvent.press(btn);
    expect(onRefresh).toHaveBeenCalledTimes(0);
  });
  it('CS2-16 PullToRefresh idle: 1 press calls onRefresh once (regression guard)', async () => {
    const onRefresh = jest.fn().mockResolvedValue(undefined);
    render(<P>{el(PullToRefresh, { onRefresh, testID: 'p', children: el(require('react-native').ScrollView, {}) })}</P>);
    await act(async () => { fireEvent.press(screen.getByTestId('p-refresh')); });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
  const ITEMS = [{ id: 'a', source: { uri: 'sample://a' }, label: 'Red barn' }, { id: 'b', source: { uri: 'sample://b' }, label: 'Blue lake' }];
  it('CS2-16 ImageViewer: Previous at the first image says disabled and 2 presses call onIndexChange 0 times', () => {
    const onIndexChange = jest.fn();
    render(<P>{el(ImageViewer, { visible: true, items: ITEMS, index: 0, onIndexChange, onClose: noop })}</P>);
    const prev = screen.getByTestId('viewer-previous');
    expect(prev.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(prev);
    fireEvent.press(prev);
    expect(onIndexChange).toHaveBeenCalledTimes(0);
  });
  it('CS2-16 ImageViewer: Zoom out while not zoomed says disabled and a press changes nothing', () => {
    render(<P>{el(ImageViewer, { visible: true, items: ITEMS, index: 0, onIndexChange: noop, onClose: noop })}</P>);
    const out = screen.getByTestId('viewer-zoom-out');
    expect(out.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(out);
    const scale = ((flat(screen.getByTestId('viewer-stage').props.style).transform as Array<{ scale?: number }> | undefined) ?? []).find((t) => 'scale' in t)?.scale ?? 1;
    expect(scale).toBe(1);
  });
  it('CS2-16 ImageViewer: a disabled control does not dim when pressed (the pressed look is off while disabled)', () => {
    render(<P os="ios">{el(ImageViewer, { visible: true, items: ITEMS, index: 0, onIndexChange: noop, onClose: noop })}</P>);
    const prev = pressableByLabel('Previous');
    const s = prev.props.style;
    const at = (pressed: boolean) => flat(typeof s === 'function' ? (s as (p: { pressed: boolean }) => unknown)({ pressed }) : s);
    expect(at(true).opacity ?? 1).toBe(1);
  });
});

