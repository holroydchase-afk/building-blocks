// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-17.1..CG-17.5 App tab bar (SPEC-COMPONENT-GAPS batch P7). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// AppTabBar({ tabs: { key, label, icon: Icon, badge?: number }[], value, onChange(key), iconOnly? = false, children?, testID? = 'tabs' })
//   Renders `children` (the screens) and, over their bottom edge, a floating bar. Children sit inside TabBarSpaceContext.Provider
//   whose value is the bar's height (style height of the bar view) plus SPACE.lg twice (the gap under it and the breathing room),
//   or 0 while the bar is hidden. Anything nested (a Screen) reads it through useTabBarSpace().
//   Bar: testID, accessibilityRole "tablist", backgroundColor c.surface, height >= theme.minTarget, inside a SafeAreaView
//   (react-native-safe-area-context) with edges including "bottom". It is not drawn at all while useTyping() is true.
//   Tab: Pressable testID `${testID}-${key}`, role "tab", accessibilityState { selected: key === value }, label = `${label}` or
//   `${label}, ${badge}` when badge > 0 (the full count, never "99+"), minHeight and minWidth >= theme.minTarget; onPress -> onChange(key).
//   Visible word (Txt, maxFontSizeMultiplier = LABEL_SCALE_CAP) under the icon unless iconOnly. Selected: icon and word c.accent on a pill
//   (backgroundColor extras.selectedFill); others c.muted on no fill. The count is drawn in `${testID}-${key}-badge` (text "99+" above 99),
//   hidden from screen readers (the tab's label carries it); no badge element for 0, undefined, negative or NaN.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppTabBar, contrast, Field, LABEL_SCALE_CAP, SHOW_AGAIN_MS, SPACE, TabBarSpaceContext, ThemeProvider, useTabBarSpace, useTyping } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const ALL = { includeHiddenElements: true } as const; // the badge is hidden from screen readers on purpose: the tab's name carries it
const ICON = { sf: 'house', md: 'home' };
const TABS = [
  { key: 'home', label: 'Home', icon: ICON },
  { key: 'inbox', label: 'Inbox', icon: ICON, badge: 3 },
  { key: 'me', label: 'Me', icon: ICON },
];
let space = -1;
function Probe() { const v = useTabBarSpace(); useEffect(() => { space = v; }); return <Text>probe</Text>; }
const bar = (props: Record<string, unknown> = {}) => <AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t" {...props}><Probe /></AppTabBar>;

eachTheme('CG-17.1/17.3/17.4 the bar in every theme: tablist, named tabs, words, targets, selected vs unselected 4.5:1', () => bar(), (tree, theme) => {
  expect(tree.getByTestId('t').props.accessibilityRole).toBe('tablist');
  expect(tree.getAllByRole('tab')).toHaveLength(3);
  expect(tree.getByText('Home')).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  const surface = flat(tree.getByTestId('t').props.style).backgroundColor as string;
  expect(surface).toBe(theme.c.surface);
  const on = flat(tree.getByText('Home').props.style).color as string;
  const off = flat(tree.getByText('Me').props.style).color as string;
  expect(on).toBe(theme.c.accent);
  expect(off).toBe(theme.c.muted);
  expect(contrast(off, surface)).toBeGreaterThanOrEqual(4.5);
  const pill = flat(tree.getByTestId('t-home').props.style).backgroundColor as string;
  expect(pill).toBe(theme.extras.selectedFill);
  expect(contrast(on, pill)).toBeGreaterThanOrEqual(4.5);
  expect(flat(tree.getByTestId('t-me').props.style).backgroundColor).not.toBe(theme.extras.selectedFill);
});

describe('CG-17.1 each tab has a name, a selected state and a visible word', () => {
  it('the tab is named by its label and only the value is selected', () => {
    render(<P>{bar({ value: 'inbox' })}</P>);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.props.accessibilityState?.selected)).toEqual([false, true, false]);
    expect(screen.getByLabelText('Home')).toBeTruthy();
    expect(screen.getByLabelText('Me')).toBeTruthy();
  });
  it('words are drawn under the icons by default and stop growing at LABEL_SCALE_CAP', () => {
    render(<P>{bar()}</P>);
    for (const w of ['Home', 'Inbox', 'Me']) {
      expect(screen.getByText(w).props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
      expect(screen.getByText(w).props.allowFontScaling).not.toBe(false);
    }
  });
  it('the selected tab is not shown by colour alone: it also has the pill, an unselected one does not', () => {
    render(<P>{bar({ value: 'me' })}</P>);
    expect(flat(screen.getByTestId('t-me').props.style).backgroundColor).not.toBe(flat(screen.getByTestId('t-home').props.style).backgroundColor);
  });
  it('pressing a tab calls onChange with its key', () => {
    const onChange = jest.fn();
    render(<P>{bar({ onChange })}</P>);
    fireEvent.press(screen.getByLabelText('Me'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('me');
  });
  it('a badge count is drawn, spoken in the tab name, and is not a second stop', () => {
    render(<P>{bar()}</P>);
    expect(screen.getByLabelText('Inbox, 3')).toBeTruthy();
    expect(screen.queryByLabelText('Inbox')).toBeNull();
    const badge = screen.getByTestId('t-inbox-badge', ALL);
    expect(screen.getByText('3', ALL)).toBeTruthy();
    expect(badge.props.accessibilityElementsHidden).toBe(true);
    expect(badge.props.importantForAccessibility).toBe('no-hide-descendants');
  });
  it.each([[undefined], [0], [-2], [Number.NaN]])('badge %s draws no badge and keeps the plain name', (badge) => {
    render(<P>{bar({ tabs: [{ key: 'a', label: 'Alpha', icon: ICON, badge }] })}</P>);
    expect(screen.queryByTestId('t-a-badge')).toBeNull();
    expect(screen.getByLabelText('Alpha')).toBeTruthy();
  });
  it('a count above 99 is drawn as 99+ but spoken in full', () => {
    render(<P>{bar({ tabs: [{ key: 'a', label: 'Alpha', icon: ICON, badge: 120 }] })}</P>);
    expect(screen.getByText('99+', ALL)).toBeTruthy();
    expect(screen.getByLabelText('Alpha, 120')).toBeTruthy();
  });
  it('iconOnly draws no words but keeps every spoken name, role and selected state', () => {
    render(<P>{bar({ iconOnly: true, value: 'me' })}</P>);
    expect(screen.queryByText('Home')).toBeNull();
    expect(screen.queryByText('Me')).toBeNull();
    expect(screen.getByLabelText('Me').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByLabelText('Inbox, 3')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
  it('iconOnly tabs still meet the target size', () => {
    const tree = render(<P>{bar({ iconOnly: true })}</P>);
    expectTargets(tree, 44);
    expectLabelled(tree);
  });
});

describe('CG-17.3 height through TabBarSpaceContext', () => {
  it('children read the bar height plus two SPACE.lg', () => {
    render(<P>{bar()}</P>);
    const h = flat(screen.getByTestId('t').props.style).height as number;
    expect(h).toBeGreaterThanOrEqual(44);
    expect(space).toBe(h + SPACE.lg * 2);
  });
  it('renders its children', () => {
    render(<P>{bar()}</P>);
    expect(screen.getByText('probe')).toBeTruthy();
  });
  it('works without children', () => {
    render(<P><AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t" /></P>);
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
  it('a screen outside the bar still sees the default 0', () => {
    render(<P><TabBarSpaceContext.Provider value={0}><Probe /></TabBarSpaceContext.Provider></P>);
    expect(space).toBe(0);
  });
});

describe('CG-17.4 steps aside while a text field is focused', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const withField = () => render(<P><AppTabBar tabs={TABS} value="home" onChange={() => {}} testID="t"><Probe /><Field label="Name" value="" onChangeText={() => {}} /></AppTabBar></P>);
  it('hides on focus, gives the space back, and returns after SHOW_AGAIN_MS on blur', () => {
    withField();
    expect(screen.getByTestId('t')).toBeTruthy();
    const input = screen.getByLabelText('Name');
    act(() => { fireEvent(input, 'focus'); });
    expect(screen.queryByTestId('t')).toBeNull();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(space).toBe(0);
    act(() => { fireEvent(input, 'blur'); });
    expect(screen.queryByTestId('t')).toBeNull();
    act(() => { jest.advanceTimersByTime(SHOW_AGAIN_MS); });
    expect(screen.getByTestId('t')).toBeTruthy();
    expect(space).toBeGreaterThan(0);
  });
  it('unmounting while typing leaves no stuck state for the next bar', () => {
    const view = withField();
    act(() => { fireEvent(screen.getByLabelText('Name'), 'focus'); });
    view.unmount();
    expect(renderHook(() => useTyping()).result.current).toBe(false);
  });
});

describe('CG-17.5 safe area and text cap', () => {
  it('the bar sits in a SafeAreaView that respects the bottom edge', () => {
    render(<P>{bar()}</P>);
    const safe = screen.UNSAFE_getAllByType(SafeAreaView).filter((n) => (n.props.edges as string[] | undefined)?.includes('bottom'));
    expect(safe.length).toBeGreaterThan(0);
  });
  it('the bar is floating at the bottom edge, above the screens', () => {
    render(<P>{bar()}</P>);
    let n = screen.getByTestId('t') as unknown as { parent: unknown; props: Record<string, unknown> } | null;
    let found = false;
    while (n) { const s = flat(n.props.style); if (s.position === 'absolute' && s.bottom !== undefined) found = true; n = n.parent as typeof n; }
    expect(found).toBe(true);
  });
  it('the badge digits also stop at LABEL_SCALE_CAP', () => {
    render(<P>{bar()}</P>);
    expect(screen.getByText('3', ALL).props.maxFontSizeMultiplier).toBe(LABEL_SCALE_CAP);
  });
});
