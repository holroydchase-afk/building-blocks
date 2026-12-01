// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-11.1 to CG-11.5 Menu (SPEC-COMPONENT-GAPS batch P3). Written first (red) by qa-tdd, 2026-12-01. Easy view is out of scope.
//
// ===== CONTRACT for the engineer (src/native/components/Menu.tsx, exported from index.ts with MenuProps and MenuItem) =====
// Props: { trigger: ((open: boolean) => ReactNode) | { label: string; icon?: Icon }, items: (MenuItem | 'separator')[], label? = 'Menu',
//          closeLabel? = 'Close', testID? = 'menu' }, MenuItem = { label, icon?, onPress, tone?: 'danger', disabled? }.
// testIDs (id = testID): trigger `id`; phone sheet `${id}-sheet` (a BottomSheet, label = `label`); anchored list `${id}-list`; item rows `${id}-item-${index}`
//   (index counts items and separators together); separator `${id}-separator-${index}`; scrim (outside press) `${id}-scrim`.
// Trigger: a Pressable, accessibilityRole 'button', accessibilityLabel = the object trigger's label, or `label` for a function trigger; accessibilityState.expanded;
//   accessibilityHint 'menu'; haspopup on the web (aria-haspopup 'menu', aria-expanded); minHeight >= theme.minTarget. A function trigger gets `open`.
// Layer: as Select (BottomSheet on phones; anchored list in a transparent Modal on os web or a window >= ANCHORED_MIN_WIDTH; own Close button `closeLabel`).
// Items: accessibilityRole 'button' on phones, 'menuitem' on the web; visible word; minHeight >= theme.minTarget; disabled stays readable (no fade) and does nothing;
//   pressing calls onPress once then closes; tone 'danger' draws the word in theme.c.dangerText.
// Separator: a hairline in c.line (this lane has no Divider yet: P1), hidden from screen readers (accessibilityElementsHidden, no role, no label).
// Web keys on the list (onKeyDown): ArrowDown/ArrowUp/Home/End move the active item (skipping disabled and separators), Enter runs it, Escape closes, letters type ahead.
//   Roving tabIndex (0 on the active item only). Focus enters the first enabled item on open (anchor.focusNode(node, 'option')) and returns to the trigger on close
//   (anchor.focusNode(node, 'trigger')).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';
import { contrast, Menu, ThemeProvider, type Theme } from '..';
import * as anchor from '../components/_internal/anchor';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });
const PAPER = { theme: 'paper', dark: false, highContrast: false } as Theme;

interface Handlers { edit: jest.Mock; share: jest.Mock; del: jest.Mock; off: jest.Mock }
const handlers = (): Handlers => ({ edit: jest.fn(), share: jest.fn(), del: jest.fn(), off: jest.fn() });
const items = (h: Handlers) => [
  { label: 'Edit', icon: { sf: 'pencil', md: 'edit' }, onPress: h.edit },
  { label: 'Share', onPress: h.share },
  { label: 'Archive', onPress: h.off, disabled: true },
  'separator' as const,
  { label: 'Delete', tone: 'danger' as const, onPress: h.del },
];
const ui = (h = handlers(), extra: Record<string, unknown> = {}) => () => <Menu trigger={{ label: 'More actions' }} items={items(h)} testID="menu" {...extra} />;
const web = (h = handlers(), extra: Record<string, unknown> = {}) => render(
  <ThemeProvider theme={PAPER.theme} os="web"><Menu trigger={{ label: 'More actions' }} items={items(h)} testID="menu" {...extra} /></ThemeProvider>);
const open = () => fireEvent.press(screen.getByTestId('menu'));

describe('CG-11.1 trigger and opening', () => {
  eachTheme('CG-11.1 trigger has a label, collapsed state and a target of at least minTarget; opening shows every item with its word', ui(), (tree, theme) => {
    const t = tree.getByTestId('menu');
    expect(t.props.accessibilityLabel).toBe('More actions');
    expect(t.props.accessibilityState?.expanded).toBe(false);
    expect(t.props.accessibilityHint).toBe('menu');
    expect(tree.getByText('More actions')).toBeTruthy();
    expect(Number(flat(t.props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    expectLabelled(tree); expectTargets(tree, theme.minTarget); expectScalable(tree);
    fireEvent.press(t);
    expect(tree.getByTestId('menu').props.accessibilityState?.expanded).toBe(true);
    for (const w of ['Edit', 'Share', 'Archive', 'Delete']) expect(tree.getByText(w)).toBeTruthy();
  });
  it('CG-11.1 a function trigger gets the open flag and the menu label names it', () => {
    const seen: boolean[] = [];
    render(<Menu label="Row actions" trigger={(o) => { seen.push(o); return <Text>{o ? 'Hide' : 'Show'}</Text>; }} items={items(handlers())} testID="menu" />);
    expect(screen.getByTestId('menu').props.accessibilityLabel).toBe('Row actions');
    expect(screen.getByText('Show')).toBeTruthy();
    open();
    expect(seen).toContain(true);
    expect(screen.getByText('Hide')).toBeTruthy();
  });
  it('CG-11.1 the label defaults to a plain word', () => {
    render(<Menu trigger={() => <Text>x</Text>} items={[]} testID="menu" />);
    expect(screen.getByTestId('menu').props.accessibilityLabel).toBe('Menu');
  });
  it('CG-11.1 the web trigger announces a popup menu and its expanded state', () => {
    web();
    expect(screen.getByTestId('menu').props['aria-haspopup']).toBe('menu');
    expect(screen.getByTestId('menu').props.accessibilityState?.expanded).toBe(false); // Pressable folds aria-expanded into the state
    open();
    expect(screen.getByTestId('menu').props.accessibilityState?.expanded).toBe(true);
  });
});

describe('CG-11.2 items', () => {
  it('CG-11.2 pressing an item calls its handler once, then the menu closes', () => {
    const h = handlers();
    render(<Menu trigger={{ label: 'More actions' }} items={items(h)} testID="menu" />);
    open();
    fireEvent.press(screen.getByTestId('menu-item-1'));
    expect(h.share).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('menu-item-0')).toBeNull();
    expect(screen.getByTestId('menu').props.accessibilityState?.expanded).toBe(false);
  });
  it('CG-11.2 a disabled item does nothing, stays readable and does not close the menu', () => {
    const h = handlers();
    render(<Menu trigger={{ label: 'More actions' }} items={items(h)} testID="menu" />);
    open();
    const row = screen.getByTestId('menu-item-2');
    fireEvent.press(row);
    expect(h.off).not.toHaveBeenCalled();
    expect(row.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByText('Archive')).toBeTruthy();
    expect(Number(flat(row.props.style).opacity ?? 1)).toBe(1);
    expect(screen.getByTestId('menu-item-0')).toBeTruthy();
  });
});

describe('CG-11.3 rows and separator', () => {
  eachTheme('CG-11.3 rows are at least minTarget tall and labelled', ui(), (tree, theme) => {
    fireEvent.press(tree.getByTestId('menu'));
    for (const i of [0, 1, 2, 4]) expect(Number(flat(tree.getByTestId(`menu-item-${i}`).props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    // Not expectLabelled/expectTargets here: BottomSheet's own scrim is a pressable the helper counts (see QA-R1); rows are checked one by one.
    for (const i of [0, 1, 2, 4]) expect(String(tree.getByTestId(`menu-item-${i}`).props.accessibilityLabel)).not.toBe('');
    expect(Number(flat(tree.getByLabelText('Close').props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    expectScalable(tree);
  });
  it('CG-11.3 the separator is a line hidden from screen readers: no role, no label', () => {
    render(<Menu trigger={{ label: 'More actions' }} items={items(handlers())} testID="menu" />);
    open();
    const sep = screen.getByTestId('menu-separator-3', { includeHiddenElements: true });
    expect(sep.props.accessibilityElementsHidden).toBe(true);
    expect(sep.props.accessibilityRole).toBeUndefined();
    expect(sep.props.accessibilityLabel).toBeUndefined();
  });
});

describe('CG-11.4 closing, focus and keys', () => {
  afterEach(() => jest.restoreAllMocks());
  const active = () => [0, 1, 2, 4].filter((i) => screen.getByTestId(`menu-item-${i}`).props.tabIndex === 0);
  it('CG-11.4 a phone shows a sheet named by the label with a visible Close that closes it', () => {
    render(<Menu trigger={{ label: 'More actions' }} items={items(handlers())} label="Row actions" testID="menu" />);
    open();
    expect(screen.getByTestId('menu-sheet').props.accessibilityLabel).toBe('Row actions');
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByTestId('menu-item-0')).toBeNull();
  });
  it('CG-11.4 the web shows an anchored list with its own Close, items are menuitems, and Escape closes with focus back on the trigger', () => {
    const spy = jest.spyOn(anchor, 'focusNode');
    web(); open();
    expect(screen.queryByTestId('menu-sheet')).toBeNull();
    expect(screen.getByTestId('menu-item-0').props.accessibilityRole).toBe('menuitem');
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(spy.mock.calls.map((c) => c[1])).toContain('option');
    spy.mockClear();
    fireEvent(screen.getByTestId('menu-list'), 'keyDown', key('Escape'));
    expect(screen.queryByTestId('menu-list')).toBeNull();
    expect(spy.mock.calls.map((c) => c[1])).toEqual(['trigger']);
  });
  it('CG-11.4 an outside press closes it and returns focus to the trigger', () => {
    const spy = jest.spyOn(anchor, 'focusNode');
    web(); open();
    spy.mockClear();
    fireEvent.press(screen.getByTestId('menu-scrim', { includeHiddenElements: true }));
    expect(screen.queryByTestId('menu-list')).toBeNull();
    expect(spy.mock.calls.map((c) => c[1])).toEqual(['trigger']);
  });
  it('CG-11.4 arrows, Home and End move between enabled items only; Enter runs the active one once', () => {
    const h = handlers();
    web(h); open();
    const list = screen.getByTestId('menu-list');
    expect(active()).toEqual([0]);
    fireEvent(list, 'keyDown', key('ArrowDown'));
    expect(active()).toEqual([1]);
    fireEvent(list, 'keyDown', key('ArrowDown'));
    expect(active()).toEqual([4]); // Archive is disabled, the separator is skipped
    fireEvent(list, 'keyDown', key('Home'));
    expect(active()).toEqual([0]);
    fireEvent(list, 'keyDown', key('End'));
    expect(active()).toEqual([4]);
    fireEvent(list, 'keyDown', key('ArrowUp'));
    fireEvent(list, 'keyDown', key('Enter'));
    expect(h.share).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('menu-list')).toBeNull();
  });
  it('CG-11.4 typing a letter jumps to the item that starts with it', () => {
    web(); open();
    fireEvent(screen.getByTestId('menu-list'), 'keyDown', key('d'));
    expect(active()).toEqual([4]);
  });
  it('CG-11.4 a tablet-wide window gets the anchored list', () => {
    const real = Dimensions.get('window');
    Dimensions.set({ window: { ...real, width: anchor.ANCHORED_MIN_WIDTH + 100 } });
    try {
      render(<Menu trigger={{ label: 'More actions' }} items={items(handlers())} testID="menu" />);
      open();
      expect(screen.getByTestId('menu-list')).toBeTruthy();
    } finally { act(() => { Dimensions.set({ window: real }); }); }
  });
});

describe('CG-11.5 danger tone', () => {
  eachTheme('CG-11.5 a danger item is drawn in dangerText, which is 4.5:1 on the surface', ui(), (tree, theme) => {
    fireEvent.press(tree.getByTestId('menu'));
    expect(flat(tree.getByText('Delete').props.style).color).toBe(theme.c.dangerText);
    expect(contrast(theme.c.dangerText, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(flat(tree.getByText('Edit').props.style).color).not.toBe(theme.c.dangerText);
  });
});
