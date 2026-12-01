// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-2.1 to CG-2.5 (SPEC-COMPONENT-GAPS, batch P4): Tabs, the in-screen tab strip with an optional panel. Written first
// (red) by qa-tdd, 2026-12-01. Every combination of theme x light/dark x high contrast goes through `eachTheme`.
import { fireEvent, render, screen, within, type RenderResult } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { contrast, ThemeProvider, Tabs, type Theme } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';
import { focusInto } from '../components/_internal/focus';

jest.mock('../components/_internal/focus', () => ({ ...jest.requireActual('../components/_internal/focus'), focusInto: jest.fn() }));

const TABS = [{ key: 'a', label: 'Inbox', badge: 3 }, { key: 'b', label: 'Sent' }, { key: 'c', label: 'Drafts' }];
const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const PT = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const noop = () => {};
const mk = (props: Partial<React.ComponentProps<typeof Tabs>> = {}) => (
  <Tabs testID="t" tabs={TABS} value="a" onChange={noop} {...props} />
);
const VARIANTS = ['underline', 'segmented'] as const;

describe('CG-2.1 roles, selected state, names, panel', () => {
  for (const variant of VARIANTS) {
    eachTheme(`CG-2.1 ${variant}: tablist, tabs, selected, spoken names, tabpanel`, () => mk({ variant, renderPanel: (k) => <Text>{`panel ${k}`}</Text> }), (tree) => {
      expect(tree.getByTestId('t').props.accessibilityRole).toBe('tablist');
      const tabs = tree.getAllByRole('tab');
      expect(tabs).toHaveLength(3);
      expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(['Inbox, 3', 'Sent', 'Drafts']);
      expect(tabs.map((t) => !!t.props.accessibilityState.selected)).toEqual([true, false, false]);
      const panel = tree.getByTestId('t-panel');
      expect(panel.props.role).toBe('tabpanel');
      expect(panel.props.accessibilityLabel).toBe('Inbox');
      expect(tree.getByText('panel a')).toBeTruthy();
    });
  }
  it('CG-2.1 a zero, negative, NaN or fractional badge is not spoken; over 99 reads 99+', () => {
    render(<PT>{mk({ tabs: [{ key: 'a', label: 'A', badge: 0 }, { key: 'b', label: 'B', badge: -2 }, { key: 'c', label: 'C', badge: Number.NaN }, { key: 'd', label: 'D', badge: 2.9 }, { key: 'e', label: 'E', badge: 250 }] })}</PT>);
    expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual(['A', 'B', 'C', 'D, 2', 'E, 99+']);
  });
  it('CG-2.1 the panel mounts only the active tab and swaps when the value changes', () => {
    const renderPanel = jest.fn((k: string) => <Text>{`panel ${k}`}</Text>);
    const r = render(<PT>{mk({ renderPanel })}</PT>);
    expect(renderPanel.mock.calls.map((c) => c[0])).toEqual(['a']);
    r.rerender(<PT>{mk({ renderPanel, value: 'c' })}</PT>);
    expect(screen.queryByText('panel a')).toBeNull();
    expect(screen.getByText('panel c')).toBeTruthy();
    expect(renderPanel.mock.calls.map((c) => c[0])).not.toContain('b');
  });
  it('CG-2.1 without renderPanel there is no panel, and a value that matches no tab selects none and does not crash', () => {
    render(<PT>{mk({ value: 'zzz' })}</PT>);
    expect(screen.queryByTestId('t-panel')).toBeNull();
    expect(screen.getAllByRole('tab').filter((t) => t.props.accessibilityState.selected)).toHaveLength(0);
  });
  it('CG-2.1 an empty tab list renders an empty tablist without crashing', () => {
    render(<PT>{mk({ tabs: [], value: '' })}</PT>);
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });
});

describe('CG-2.2 tapping and the active mark', () => {
  it('CG-2.2 tapping a tab calls onChange with its key once', () => {
    const onChange = jest.fn();
    render(<PT>{mk({ onChange })}</PT>);
    fireEvent.press(screen.getByRole('tab', { name: 'Sent' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('b');
  });
  eachTheme('CG-2.2 underline: the active tab has a heavier word and an accent underline, the others none', () => mk(), (tree, theme) => {
    const [a, b] = tree.getAllByRole('tab');
    const wa = flat(within(a!).getByText('Inbox').props.style).fontWeight;
    const wb = flat(within(b!).getByText('Sent').props.style).fontWeight;
    expect(wa).not.toBe(wb);
    expect(Number(flat(a!.props.style).borderBottomWidth)).toBeGreaterThanOrEqual(2);
    expect(flat(a!.props.style).borderBottomColor).toBe(theme.c.accent);
    expect(flat(b!.props.style).borderBottomColor).not.toBe(theme.c.accent);
  });
  eachTheme('CG-2.2 segmented: the active tab has a heavier word and a different fill', () => mk({ variant: 'segmented' }), (tree) => {
    const [a, b] = tree.getAllByRole('tab');
    expect(flat(within(a!).getByText('Inbox').props.style).fontWeight).not.toBe(flat(within(b!).getByText('Sent').props.style).fontWeight);
    expect(flat(a!.props.style).backgroundColor).not.toBe(flat(b!.props.style).backgroundColor);
  });
});

describe('CG-2.3 targets, scrolling, scaling', () => {
  for (const variant of VARIANTS) {
    eachTheme(`CG-2.3 ${variant}: every tab is labelled, at least minTarget, text scales`, () => mk({ variant }), (tree: RenderResult, theme: Theme) => {
      expectTargets(tree, theme.minTarget);
      expectLabelled(tree);
      expectScalable(tree);
    });
  }
  it('CG-2.3 the strip scrolls sideways, tabs have no fixed height and words are not cut to one line', () => {
    render(<PT>{mk()}</PT>);
    const scroller = screen.UNSAFE_root.findAll((n: { props: Record<string, unknown> }) => n.props.horizontal === true);
    expect(scroller.length).toBeGreaterThan(0);
    for (const t of screen.getAllByRole('tab')) expect(flat(t.props.style).height).toBeUndefined();
    for (const w of ['Inbox', 'Sent', 'Drafts']) expect(screen.getByText(w).props.numberOfLines).toBeUndefined();
  });
  it('CG-2.3 Easy view only makes the targets and words larger, never smaller than minTarget', () => {
    render(<PT easyView>{mk()}</PT>);
    for (const t of screen.getAllByRole('tab')) expect(Number(flat(t.props.style).minHeight)).toBeGreaterThanOrEqual(44);
  });
});

describe('CG-2.4 keyboard (web)', () => {
  const key = (el: unknown, k: string) => { const preventDefault = jest.fn(); fireEvent(el as never, 'keyDown', { key: k, nativeEvent: { key: k }, preventDefault }); return preventDefault; };
  const web = (props: Partial<React.ComponentProps<typeof Tabs>> = {}) => <PT os="web">{mk(props)}</PT>;
  beforeEach(() => (focusInto as jest.Mock).mockClear());
  it('CG-2.4 only the active tab is in the tab order; the others are -1 (web only)', () => {
    render(web({ value: 'b' }));
    expect(screen.getAllByRole('tab').map((t) => t.props.tabIndex)).toEqual([-1, 0, -1]);
  });
  it('CG-2.4 phones set no tabIndex', () => {
    render(<PT os="ios">{mk()}</PT>);
    expect(screen.getAllByRole('tab').map((t) => t.props.tabIndex)).toEqual([undefined, undefined, undefined]);
  });
  it('CG-2.4 ArrowRight and ArrowLeft move and activate, wrapping at the ends, and move focus to the new tab', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    const [a] = screen.getAllByRole('tab');
    const stop = key(a, 'ArrowRight');
    expect(onChange).toHaveBeenLastCalledWith('b');
    expect(stop).toHaveBeenCalled();
    expect(focusInto).toHaveBeenCalledTimes(1);
    key(a, 'ArrowLeft');
    expect(onChange).toHaveBeenLastCalledWith('c');
  });
  it('CG-2.4 Home and End go to the first and last tab', () => {
    const onChange = jest.fn();
    render(web({ onChange, value: 'b' }));
    const [, b] = screen.getAllByRole('tab');
    key(b, 'End');
    expect(onChange).toHaveBeenLastCalledWith('c');
    key(b, 'Home');
    expect(onChange).toHaveBeenLastCalledWith('a');
  });
  it('CG-2.4 other keys do nothing and are not swallowed', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    const stop = key(screen.getAllByRole('tab')[0], 'a');
    expect(onChange).not.toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();
  });
});

describe('UX-R1 a visible focus ring on the web (rule 8)', () => {
  it('UX-R1 a focused tab on the web draws the focus-ring colour as an outline; blur removes it; phones never draw one', () => {
    const web = render(<PT os="web">{mk()}</PT>);
    const [, b] = screen.getAllByRole('tab');
    expect(flat(b!.props.style).outlineWidth).toBeUndefined();
    fireEvent(b!, 'focus');
    const s = flat(screen.getAllByRole('tab')[1]!.props.style);
    expect(s.outlineStyle).toBe('solid');
    expect(Number(s.outlineWidth)).toBeGreaterThanOrEqual(2);
    expect(typeof s.outlineColor).toBe('string');
    fireEvent(screen.getAllByRole('tab')[1]!, 'blur');
    expect(flat(screen.getAllByRole('tab')[1]!.props.style).outlineWidth).toBeUndefined();
    web.unmount();
    render(<PT os="ios">{mk()}</PT>);
    fireEvent(screen.getAllByRole('tab')[1]!, 'focus');
    expect(flat(screen.getAllByRole('tab')[1]!.props.style).outlineWidth).toBeUndefined();
  });
  eachTheme('UX-R1 the ring colour is the theme focus-ring colour (3:1 on the page is proven by the foundation tests)', (theme) => <PT os="web" theme={theme.theme} dark={theme.dark} highContrast={theme.highContrast}>{mk()}</PT>, (tree, theme) => {
    fireEvent(tree.getAllByRole('tab')[0]!, 'focus');
    expect(flat(tree.getAllByRole('tab')[0]!.props.style).outlineColor).toBe(theme.extras.focusRing);
  });
});

describe('CG-2.5 contrast of active and inactive words on their fill', () => {
  for (const variant of VARIANTS) {
    eachTheme(`CG-2.5 ${variant}: 4.5:1 for the active and inactive words`, () => mk({ variant }), (tree, theme) => {
      const fillOf = (node: { props: { style?: unknown }; parent: unknown }): string => {
        let n = node as { props: { style?: unknown }; parent: unknown } | null;
        while (n) { const bg = flat(n.props?.style).backgroundColor; if (typeof bg === 'string' && bg !== 'transparent') return bg; n = n.parent as typeof n; }
        return theme.c.bg;
      };
      const tabs = tree.getAllByRole('tab');
      expect(tabs.map((t) => contrast(String(flat(within(t).getByText(t.props.accessibilityLabel.split(',')[0]).props.style).color), fillOf(t))).filter((r) => r < 4.5)).toEqual([]);
    });
  }
});
