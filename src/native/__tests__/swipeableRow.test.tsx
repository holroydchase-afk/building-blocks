// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-26.1..CG-26.3 Swipeable row (SPEC-COMPONENT-GAPS batch P11; CGX-8). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// SwipeableRow({ children, actions: { label, onPress, tone?: 'danger' }[], moreLabel? = 'More', showMore?, testID? }).
//   Core only: PanResponder + Animated. Parts: `${testID}-row` (the sliding foreground, translateX), `${testID}-content` (inside it:
//   holds the children, accessible, and carries the custom actions so the More button beside it stays its own element),
//   `${testID}-action-${i}` (revealed buttons), `${testID}-more` (the "More" button).
//   Custom actions: `${testID}-content` has accessibilityActions = actions.map(a => ({ name: a.label, label: a.label })) and
//   onAccessibilityAction({nativeEvent:{actionName}}) calls that action's onPress once and closes. Always present, no swipe needed.
//   "More": a Pressable (role button, label moreLabel, accessibilityState.expanded = open), minHeight theme.minTarget, shown when a
//   screen reader is on (AccessibilityInfo.isScreenReaderEnabled, kept up to date by the "screenReaderChanged" event), when os is
//   "web" (keyboard and mouse have no swipe), or when showMore is true (switch access cannot be detected in React Native).
//   Pressing it opens or closes the row so the same revealed buttons appear.
//   Gesture (PanResponder.create): onStartShouldSetPanResponder false (taps reach the children); onMoveShouldSetPanResponder true only
//   for a mostly horizontal move (|dx| > 8 and |dx| > |dy|). Moving left (dx < 0; mirrored in RTL) drags the row, clamped to 0..revealed
//   width (actions.length * 88 or more); on release past half the revealed width the row opens, else it closes.
//   Revealed buttons exist only while open or dragging; each: role button, accessibilityLabel and visible text = label, minHeight
//   theme.minTarget, fill c.accent with text c.accentInk, tone "danger" fill c.danger with text c.onDanger (4.5:1). Pressing one calls
//   its onPress once and closes. Closed: no revealed buttons are in the tree. Open/close animates with Animated.timing (theme.motion
//   duration); with Reduce Motion (theme.reduceMotion) it snaps with setValue and Animated.timing is never called.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Animated, PanResponder, StyleSheet, Text } from 'react-native';
import { contrast, SwipeableRow, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const noop = () => {};
afterEach(() => { jest.restoreAllMocks(); });

const mkActions = () => [{ label: 'Archive', onPress: jest.fn() }, { label: 'Delete', onPress: jest.fn(), tone: 'danger' as const }];

type Cfg = {
  onStartShouldSetPanResponder?: () => boolean;
  onMoveShouldSetPanResponder?: (e: unknown, g: { dx: number; dy: number }) => boolean;
  onPanResponderGrant?: (e: unknown, g: unknown) => void;
  onPanResponderMove?: (e: unknown, g: { dx: number; dy: number }) => void;
  onPanResponderRelease?: (e: unknown, g: { dx: number; dy: number; vx?: number }) => void;
  onPanResponderTerminate?: (e: unknown, g: unknown) => void;
};
function mount(actions = mkActions(), p: Record<string, unknown> = { reduceMotion: true, followSystem: false }, props: Record<string, unknown> = {}) {
  jest.restoreAllMocks();
  const configs: Cfg[] = [];
  const real = PanResponder.create.bind(PanResponder);
  jest.spyOn(PanResponder, 'create').mockImplementation((c) => { configs.push(c as Cfg); return real(c); });
  const tree = render(<P {...p}><SwipeableRow actions={actions} testID="sw" {...props}><Text>Row words</Text></SwipeableRow></P>);
  return { tree, actions, cfg: () => configs[configs.length - 1] as Cfg };
}
const swipeOpen = (cfg: () => Cfg, dx = -200) => act(() => { cfg().onPanResponderMove?.({}, { dx, dy: 0 }); cfg().onPanResponderRelease?.({}, { dx, dy: 0 }); });
const action = (i: number) => screen.getByTestId(`sw-action-${i}`);
const doAction = (name: string) => fireEvent(screen.getByTestId('sw-content'), 'accessibilityAction', { nativeEvent: { actionName: name } });

eachTheme('CG-26.1/26.2/26.3 SwipeableRow: children, custom actions, 44 pt, contrast', () => <SwipeableRow actions={[{ label: 'Archive', onPress: noop }, { label: 'Delete', onPress: noop, tone: 'danger' }]} testID="sw"><Text>Row words</Text></SwipeableRow>, (tree, theme) => {
  expect(tree.getByText('Row words')).toBeTruthy();
  expect(tree.getByTestId('sw-content').props.accessibilityActions).toEqual([{ name: 'Archive', label: 'Archive' }, { name: 'Delete', label: 'Delete' }]);
  expect(tree.queryByTestId('sw-action-0')).toBeNull();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  expect(contrast(theme.c.accentInk, theme.c.accent)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(theme.c.onDanger, theme.c.danger)).toBeGreaterThanOrEqual(4.5);
});

eachTheme('CG-26.2/26.3 SwipeableRow revealed: words, 44 pt, fills, danger text 4.5:1', () => <SwipeableRow actions={[{ label: 'Archive', onPress: noop }, { label: 'Delete', onPress: noop, tone: 'danger' }]} testID="sw" showMore><Text>Row words</Text></SwipeableRow>, (tree, theme) => {
  fireEvent.press(tree.getByTestId('sw-more'));
  const a = tree.getByTestId('sw-action-0'); const d = tree.getByTestId('sw-action-1');
  expect(a.props.accessibilityRole).toBe('button');
  expect(a.props.accessibilityLabel).toBe('Archive');
  expect(tree.getByText('Archive')).toBeTruthy();
  expect(flat(a.props.style).minHeight).toBeGreaterThanOrEqual(theme.minTarget);
  expect(flat(a.props.style).backgroundColor).toBe(theme.c.accent);
  expect(flat(tree.getByText('Archive').props.style).color).toBe(theme.c.accentInk);
  expect(flat(d.props.style).backgroundColor).toBe(theme.c.danger);
  const ink = flat(tree.getByText('Delete').props.style).color as string;
  expect(ink).toBe(theme.c.onDanger);
  expect(contrast(ink, theme.c.danger)).toBeGreaterThanOrEqual(4.5);
  expectLabelled(tree);
  expectTargets(tree, theme.minTarget);
  expectScalable(tree);
});

describe('CG-26.1 every action is reachable without a swipe (CGX-8)', () => {
  it('a screen reader custom action runs that action once and no other', () => {
    const { actions } = mount();
    doAction('Delete');
    expect(actions[1]!.onPress).toHaveBeenCalledTimes(1);
    expect(actions[0]!.onPress).not.toHaveBeenCalled();
    doAction('Archive');
    expect(actions[0]!.onPress).toHaveBeenCalledTimes(1);
  });
  it('an unknown custom action does nothing', () => {
    const { actions } = mount();
    doAction('Nope');
    expect(actions.every((a) => a.onPress.mock.calls.length === 0)).toBe(true);
  });
  it('an action run through a custom action also closes an open row', () => {
    const { cfg } = mount();
    swipeOpen(cfg);
    expect(screen.queryByTestId('sw-action-0')).toBeTruthy();
    doAction('Archive');
    expect(screen.queryByTestId('sw-action-0')).toBeNull();
  });
  it('no accessibilityActions are lost when the actions change', () => {
    const { tree, actions } = mount();
    tree.rerender(<P reduceMotion><SwipeableRow actions={[...actions, { label: 'Pin', onPress: noop }]} testID="sw"><Text>x</Text></SwipeableRow></P>);
    expect(screen.getByTestId('sw-content').props.accessibilityActions).toHaveLength(3);
  });
  it('More is hidden for a sighted user on a phone with no screen reader', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
    mount();
    await act(async () => {});
    expect(screen.queryByTestId('sw-more')).toBeNull();
  });
  it('More shows when a screen reader is on, and follows the screen reader turning on later', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    mount();
    await act(async () => {});
    const more = screen.getByTestId('sw-more');
    expect(more.props.accessibilityRole).toBe('button');
    expect(more.props.accessibilityLabel).toBe('More');
    expect(flat(more.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });
  it('reacts to the screenReaderChanged event', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
    let handler: ((on: boolean) => void) | undefined;
    const remove = jest.fn();
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((name: string, h: (on: boolean) => void) => { if (name === 'screenReaderChanged') handler = h; return { remove }; }) as never);
    const { tree } = mount();
    await act(async () => {});
    expect(screen.queryByTestId('sw-more')).toBeNull();
    act(() => handler?.(true));
    expect(screen.queryByTestId('sw-more')).toBeTruthy();
    tree.unmount();
    expect(remove).toHaveBeenCalled();
  });
  it('More shows on the web (keyboard and mouse have no swipe) and with showMore (switch access)', () => {
    mount(mkActions(), { os: 'web', reduceMotion: true });
    expect(screen.queryByTestId('sw-more')).toBeTruthy();
  });
  it('showMore forces it on a phone', () => {
    mount(mkActions(), { reduceMotion: true }, { showMore: true });
    expect(screen.getByTestId('sw-more')).toBeTruthy();
  });
  it('moreLabel renames it', () => {
    mount(mkActions(), { reduceMotion: true }, { showMore: true, moreLabel: 'Actions' });
    expect(screen.getByTestId('sw-more').props.accessibilityLabel).toBe('Actions');
  });
  it('pressing More opens the row (same buttons) and says expanded; again closes it', () => {
    mount(mkActions(), { reduceMotion: true }, { showMore: true });
    expect(screen.getByTestId('sw-more').props.accessibilityState).toMatchObject({ expanded: false });
    fireEvent.press(screen.getByTestId('sw-more'));
    expect(screen.getByText('Archive')).toBeTruthy();
    expect(screen.getByText('Delete')).toBeTruthy();
    expect(screen.getByTestId('sw-more').props.accessibilityState).toMatchObject({ expanded: true });
    fireEvent.press(screen.getByTestId('sw-more'));
    expect(screen.queryByTestId('sw-action-0')).toBeNull();
  });
});

describe('CG-26.2 swipe reveals actions with words; press calls once and closes', () => {
  it('the pan responder never grabs a plain tap, and takes only a mostly horizontal move', () => {
    const { cfg } = mount();
    expect(cfg().onStartShouldSetPanResponder?.()).toBe(false);
    expect(cfg().onMoveShouldSetPanResponder?.({}, { dx: -20, dy: 2 })).toBe(true);
    expect(cfg().onMoveShouldSetPanResponder?.({}, { dx: -4, dy: 0 })).toBe(false);
    expect(cfg().onMoveShouldSetPanResponder?.({}, { dx: -20, dy: 30 })).toBe(false);
  });
  it('a long swipe left reveals both actions with their words', () => {
    const { cfg } = mount();
    swipeOpen(cfg);
    expect(screen.getByText('Archive')).toBeTruthy();
    expect(screen.getByText('Delete')).toBeTruthy();
    expect(action(0).props.accessibilityLabel).toBe('Archive');
  });
  it('a short swipe snaps back closed', () => {
    const { cfg } = mount();
    swipeOpen(cfg, -20);
    expect(screen.queryByTestId('sw-action-0')).toBeNull();
  });
  it('a swipe to the right does not open', () => {
    const { cfg } = mount();
    swipeOpen(cfg, 200);
    expect(screen.queryByTestId('sw-action-0')).toBeNull();
  });
  it('right-to-left mirrors: swiping right opens', () => {
    const { I18nManager } = require('react-native') as typeof import('react-native');
    (I18nManager as { isRTL: boolean }).isRTL = true;
    try { const { cfg } = mount(); swipeOpen(cfg, 200); expect(screen.queryByTestId('sw-action-0')).toBeTruthy(); }
    finally { (I18nManager as { isRTL: boolean }).isRTL = false; }
  });
  it('pressing a revealed button calls its onPress exactly once and closes the row', () => {
    const { cfg, actions } = mount();
    swipeOpen(cfg);
    fireEvent.press(action(1));
    expect(actions[1]!.onPress).toHaveBeenCalledTimes(1);
    expect(actions[0]!.onPress).not.toHaveBeenCalled();
    expect(screen.queryByTestId('sw-action-1')).toBeNull();
  });
  it('a terminated gesture settles instead of leaving the row half open', () => {
    const { cfg } = mount();
    act(() => { cfg().onPanResponderMove?.({}, { dx: -30, dy: 0 }); cfg().onPanResponderTerminate?.({}, { dx: -30, dy: 0 }); });
    expect(screen.queryByTestId('sw-action-0')).toBeNull();
  });
  it('an empty actions list renders only the children and never opens', () => {
    const { cfg } = mount([]);
    swipeOpen(cfg);
    expect(screen.getByText('Row words')).toBeTruthy();
    expect(screen.queryByTestId('sw-action-0')).toBeNull();
    expect(screen.getByTestId('sw-content').props.accessibilityActions).toEqual([]);
  });
  it('the row follows the finger: translateX is the drag distance, never past the revealed width, never to the right', () => {
    const { cfg } = mount();
    act(() => { cfg().onPanResponderMove?.({}, { dx: -50, dy: 0 }); });
    const x = (_n: number) => flat(screen.getByTestId('sw-row').props.style).transform as unknown as { translateX: number }[];
    expect(x(0)[0]!.translateX).toBe(-50);
    act(() => { cfg().onPanResponderMove?.({}, { dx: 40, dy: 0 }); });
    expect(x(0)[0]!.translateX).toBe(0);
    act(() => { cfg().onPanResponderMove?.({}, { dx: -9999, dy: 0 }); });
    expect(x(0)[0]!.translateX).toBeGreaterThan(-9999);
  });
});

describe('CG-26.3 motion: Reduce Motion snaps with no animation', () => {
  it('with Reduce Motion, opening and closing never call Animated.timing', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const { cfg } = mount(mkActions(), { reduceMotion: true });
    swipeOpen(cfg);
    fireEvent.press(action(0));
    expect(timing).not.toHaveBeenCalled();
  });
  it('without Reduce Motion, a release animates with Animated.timing', () => {
    const { cfg } = mount(mkActions(), {});
    const timing = jest.spyOn(Animated, 'timing');
    swipeOpen(cfg);
    expect(timing).toHaveBeenCalled();
  });
});

describe('No new dependency: the row uses only core gestures', () => {
  it('SwipeableRow does not import gesture-handler or reanimated', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../components/SwipeableRow.tsx'), 'utf8') as string;
    expect(src).not.toMatch(/react-native-gesture-handler|react-native-reanimated/);
    expect(src).toMatch(/PanResponder/);
    expect(src).toMatch(/Animated/);
  });
});
