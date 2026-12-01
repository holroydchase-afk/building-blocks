// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-19.1 to CG-19.4 Popover (SPEC-COMPONENT-GAPS batch P8).
// Written first (red) by qa-tdd, 2026-12-01. Easy view is out of scope.
//
// ===== CONTRACT for the engineer (src/native/components/Popover.tsx, exported from index.ts with PopoverProps) =====
// Props: { trigger: ((open: boolean) => ReactNode) | { label: string; icon?: Icon }, children, title?, label? , closeLabel? = 'Close',
//          placement? = 'bottom' ('bottom' | 'top'), testID? = 'popover' }.
// testIDs (id = testID): trigger `id`; phone sheet `${id}-sheet` (a BottomSheet named by title, else label, else the trigger's label);
//   anchored panel `${id}-list` (role 'dialog', accessibilityLabel = the same name); scrim `${id}-scrim`.
// Trigger: Pressable, role 'button', accessibilityLabel = object trigger's label (or `label`, default 'Popover', for a function trigger),
//   accessibilityState.expanded, aria-haspopup 'dialog' on the web, minHeight >= theme.minTarget.
// Panel: shows `title` as a visible heading when given, then the children, then a visible Close button (`closeLabel`); on phones a BottomSheet.
// Web: anchored panel (transparent Modal) on os web or a window >= ANCHORED_MIN_WIDTH. placement 'top' prefers above; both flip to stay on screen.
//   Escape (keyDown on the panel) or a press on the scrim closes; focus enters the panel on open (focusNode(node,'panel')) and returns to the trigger on close.
// anchor.ts: positionLayer gains `prefer?: 'below' | 'above'` (default 'below'); FocusTarget gains 'panel'.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';
import { contrast, Popover, ThemeProvider, type Theme } from '..';
import * as anchor from '../components/_internal/anchor';
import { eachTheme, expectScalable } from './modes';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });
const PAPER = { theme: 'paper', dark: false, highContrast: false } as Theme;

const body = <Text>Panel words</Text>;
const ui = (extra: Record<string, unknown> = {}) => () => <Popover trigger={{ label: 'Details' }} title="About this" testID="popover" {...extra}>{body}</Popover>;
const web = (extra: Record<string, unknown> = {}) => render(
  <ThemeProvider theme={PAPER.theme} os="web"><Popover trigger={{ label: 'Details' }} title="About this" testID="popover" {...extra}>{body}</Popover></ThemeProvider>);
const open = () => fireEvent.press(screen.getByTestId('popover'));

describe('CG-19.1 trigger and panel name', () => {
  eachTheme('CG-19.1 trigger has a label, collapsed state and a target of at least minTarget; the panel has a name and a visible Close', ui(), (tree, theme) => {
    const t = tree.getByTestId('popover');
    expect(t.props.accessibilityRole).toBe('button');
    expect(t.props.accessibilityLabel).toBe('Details');
    expect(t.props.accessibilityState?.expanded).toBe(false);
    expect(tree.getByText('Details')).toBeTruthy();
    expect(Number(flat(t.props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    expect(tree.queryByText('Panel words')).toBeNull();
    fireEvent.press(t);
    expect(tree.getByTestId('popover').props.accessibilityState?.expanded).toBe(true);
    expect(tree.getByText('Panel words')).toBeTruthy();
    expect(tree.getByText('About this')).toBeTruthy();
    expect(tree.getByTestId('popover-sheet').props.accessibilityLabel).toBe('About this');
    expect(Number(flat(tree.getByLabelText('Close').props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    expectScalable(tree);
  });
  it('CG-19.1 a function trigger gets the open flag and the label names it; with no title the sheet is named by the label', () => {
    const seen: boolean[] = [];
    render(<Popover label="Help" trigger={(o) => { seen.push(o); return <Text>{o ? 'Hide' : 'Show'}</Text>; }} testID="popover">{body}</Popover>);
    expect(screen.getByTestId('popover').props.accessibilityLabel).toBe('Help');
    open();
    expect(seen).toContain(true);
    expect(screen.getByText('Hide')).toBeTruthy();
    expect(screen.getByTestId('popover-sheet').props.accessibilityLabel).toBe('Help');
  });
  it('CG-19.1 the closeLabel words the Close button', () => {
    render(<Popover trigger={{ label: 'Details' }} closeLabel="Done" testID="popover">{body}</Popover>);
    open();
    expect(screen.getByLabelText('Done')).toBeTruthy();
  });
  it('CG-19.1 the web trigger announces a popup dialog and the anchored panel is a dialog named by the title', () => {
    web();
    expect(screen.getByTestId('popover').props['aria-haspopup']).toBe('dialog');
    open();
    const panel = screen.getByTestId('popover-list');
    expect(panel.props.role).toBe('dialog');
    expect(panel.props.accessibilityLabel).toBe('About this');
    expect(screen.getByLabelText('Close')).toBeTruthy();
  });
});

describe('CG-19.2 flips and phone sheet', () => {
  afterEach(() => jest.restoreAllMocks());
  const at = (rect: anchor.Rect) => jest.spyOn(anchor, 'measureAnchor').mockImplementation((_n, done) => done(rect));
  it('CG-19.2 a phone uses a BottomSheet with its Close that closes it', () => {
    render(<Popover trigger={{ label: 'Details' }} title="About this" testID="popover">{body}</Popover>);
    open();
    expect(screen.getByTestId('popover-sheet')).toBeTruthy();
    expect(screen.queryByTestId('popover-list')).toBeNull();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('Panel words')).toBeNull();
    expect(screen.getByTestId('popover').props.accessibilityState?.expanded).toBe(false);
  });
  it('CG-19.2 a tablet-wide window gets the anchored panel', () => {
    const real = Dimensions.get('window');
    Dimensions.set({ window: { ...real, width: anchor.ANCHORED_MIN_WIDTH + 100 } });
    try {
      render(<Popover trigger={{ label: 'Details' }} testID="popover">{body}</Popover>);
      open();
      expect(screen.getByTestId('popover-list')).toBeTruthy();
    } finally { act(() => { Dimensions.set({ window: real }); }); }
  });
  it('CG-19.2 below the trigger by default, and flips above when the trigger is at the bottom of the screen', () => {
    const win = Dimensions.get('window');
    at({ x: 20, y: win.height - 60, width: 120, height: 44 });
    web(); open();
    expect(Number(flat(screen.getByTestId('popover-list').props.style).top)).toBeLessThan(win.height - 60);
  });
  it('CG-19.2 stays below when there is room', () => {
    at({ x: 20, y: 40, width: 120, height: 44 });
    web(); open();
    expect(Number(flat(screen.getByTestId('popover-list').props.style).top)).toBeGreaterThan(84);
  });
  it('CG-19.2 placement top puts the panel above the trigger when there is room', () => {
    at({ x: 20, y: 600, width: 120, height: 44 });
    web({ placement: 'top' }); open();
    expect(Number(flat(screen.getByTestId('popover-list').props.style).top)).toBeLessThan(600);
  });
  it('CG-19.2 positionLayer honours prefer above when it fits, and still flips below when it does not', () => {
    const screenSize = { width: 400, height: 800 };
    const a = { x: 20, y: 400, width: 100, height: 40 };
    expect(anchor.positionLayer(a, { width: 200, height: 100 }, screenSize, { prefer: 'above' }).placement).toBe('above');
    expect(anchor.positionLayer(a, { width: 200, height: 100 }, screenSize).placement).toBe('below');
    expect(anchor.positionLayer({ ...a, y: 20 }, { width: 200, height: 300 }, screenSize, { prefer: 'above' }).placement).toBe('below');
  });
});

describe('CG-19.3 closing and focus', () => {
  afterEach(() => jest.restoreAllMocks());
  it('CG-19.3 focus enters the panel on open; Escape closes it and returns focus to the trigger', () => {
    const spy = jest.spyOn(anchor, 'focusNode');
    web(); open();
    expect(spy.mock.calls.map((c) => c[1])).toContain('panel');
    spy.mockClear();
    fireEvent(screen.getByTestId('popover-list'), 'keyDown', key('Escape'));
    expect(screen.queryByTestId('popover-list')).toBeNull();
    expect(spy.mock.calls.map((c) => c[1])).toEqual(['trigger']);
    expect(screen.getByTestId('popover').props.accessibilityState?.expanded).toBe(false);
  });
  it('CG-19.3 an outside press closes it and returns focus to the trigger', () => {
    const spy = jest.spyOn(anchor, 'focusNode');
    web(); open();
    spy.mockClear();
    fireEvent.press(screen.getByTestId('popover-scrim', { includeHiddenElements: true }));
    expect(screen.queryByTestId('popover-list')).toBeNull();
    expect(spy.mock.calls.map((c) => c[1])).toEqual(['trigger']);
  });
  it('CG-19.3 the Close button closes it and returns focus to the trigger', () => {
    const spy = jest.spyOn(anchor, 'focusNode');
    web(); open();
    spy.mockClear();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByTestId('popover-list')).toBeNull();
    expect(spy.mock.calls.map((c) => c[1])).toEqual(['trigger']);
  });
  it('CG-19.3 other keys do not close it, and ArrowDown on the trigger does not open it (a popover is not a menu)', () => {
    web();
    fireEvent(screen.getByTestId('popover'), 'keyDown', key('ArrowDown'));
    expect(screen.queryByTestId('popover-list')).toBeNull();
    open();
    fireEvent(screen.getByTestId('popover-list'), 'keyDown', key('a'));
    expect(screen.getByTestId('popover-list')).toBeTruthy();
  });
});

describe('CG-19.4 contrast', () => {
  eachTheme('CG-19.4 the panel is the surface colour and its words are ink, 4.5:1 or better', ui(), (tree, theme) => {
    fireEvent.press(tree.getByTestId('popover'));
    expect(flat(tree.getByTestId('popover-sheet').props.style).backgroundColor).toBe(theme.c.surface);
    expect(contrast(theme.c.ink, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(flat(tree.getByText('About this').props.style).color).toBe(theme.c.ink);
  });
});
