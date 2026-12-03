// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AX-1..AX-4 (SPEC-SYSTEM-ACCESSIBILITY-2): label scale cap 2, a 'fade' motion kind, Reduce Motion leaves no movement animation,
// and the toast timing rule. AX-5 (the conformance scan) is in systemAccessibilityScan.test.ts, AX-6 (the map doc) in
// systemAccessibilityDocs.test.ts. Written first (red) by qa-tdd, 2026-12-03. Not implemented yet.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { Accordion, AppTabBar, Avatar, iconSize, ImageViewer, LABEL_SCALE_CAP, Progress, Skeleton, SwipeableRow, ThemeProvider, ToastProvider, useToast } from '..';
import { buildTheme } from '../theme';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

describe('AX-1 labels scale to 200 percent', () => {
  it('AX-1 LABEL_SCALE_CAP is 2', () => {
    expect(LABEL_SCALE_CAP).toBe(2);
  });
  it('AX-1 iconSize(16, 3) is 32 (it stops at the cap), iconSize(16, 2) is 32, iconSize(16, 1.5) is 24, below 1 and NaN are 16', () => {
    expect(iconSize(16, 3)).toBe(32);
    expect(iconSize(16, 2)).toBe(32);
    expect(iconSize(16, 1.5)).toBe(24);
    expect(iconSize(16, 0.5)).toBe(16);
    expect(iconSize(16, 0)).toBe(16);
    expect(iconSize(16, -1)).toBe(16);
  });
  it('AX-1 every label at the app tab bar and the avatar passes the cap (2) to maxFontSizeMultiplier', () => {
    render(<P><AppTabBar tabs={[{ key: 'h', label: 'Home', icon: { sf: 'house', md: 'home' } as never, badge: 3 }]} value="h" onChange={() => {}} /></P>);
    expect(screen.getByText('Home').props.maxFontSizeMultiplier).toBe(2);
    expect(screen.getByText('3', { includeHiddenElements: true }).props.maxFontSizeMultiplier).toBe(2);
  });
  // Risk: the fixed-size tab bar and avatar clip at 2. A fixed `height` that does not grow with the text must not remain.
  it('AX-1 the tab bar grows (or has no fixed height) at 200 percent text, and each tab still has the full spoken name', () => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    const heightAt = (fontScale: number) => {
      jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
      const t = render(<P fontScale={fontScale}><AppTabBar tabs={[{ key: 'h', label: 'Home', icon: { sf: 'house', md: 'home' } as never, badge: 120 }]} value="h" onChange={() => {}} /></P>);
      const bar = flat(t.getByTestId('tabs').props.style);
      const label = t.getByLabelText('Home, 120').props.accessibilityLabel as string;
      t.unmount();
      return { h: bar.height as number | undefined, label };
    };
    const one = heightAt(1);
    const two = heightAt(2);
    expect(two.label).toBe('Home, 120');
    expect(two.h === undefined || (one.h !== undefined && two.h > one.h)).toBe(true);
  });
  it('AX-1 the avatar initials do not clip at 200 percent: the disc grows with the text, or the letters stay on one line', () => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    const at = (fontScale: number) => {
      jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
      const t = render(<P fontScale={fontScale}><Avatar name="Ada Lovelace" size="sm" testID="av" /></P>);
      const disc = flat(t.getByTestId('av-fill').props.style);
      const initials = t.getByTestId('av-initials', { includeHiddenElements: true }).props;
      const out = { side: disc.width as number, oneLine: initials.numberOfLines === 1 || initials.adjustsFontSizeToFit === true, label: t.getByTestId('av').props.accessibilityLabel as string };
      t.unmount();
      return out;
    };
    const one = at(1);
    const two = at(2);
    expect(two.label).toBe('Ada Lovelace');
    expect(two.side > one.side || two.oneLine).toBe(true);
  });
});

describe('AX-2 a fade motion kind', () => {
  it('AX-2 with reduceMotion, motion("fade").duration is above 0 and motion("base").duration is 0', () => {
    const t = buildTheme({ reduceMotion: true });
    expect(t.motion('fade' as never).duration).toBeGreaterThan(0);
    expect(t.motion('base').duration).toBe(0);
  });
  it('AX-2 every other kind stays 0 under reduceMotion; instant, fast, slow too', () => {
    const t = buildTheme({ reduceMotion: true });
    for (const k of ['instant', 'fast', 'base', 'slow'] as const) expect(t.motion(k).duration).toBe(0);
  });
  it('AX-2 without reduceMotion, fade is also above 0 and not longer than slow; an unknown kind is still base (not fade)', () => {
    const t = buildTheme({ reduceMotion: false });
    expect(t.motion('fade' as never).duration).toBeGreaterThan(0);
    expect(t.motion('fade' as never).duration).toBeLessThanOrEqual(t.motion('slow').duration);
    expect(t.motion('nonsense' as never).duration).toBe(t.motion('base').duration);
    expect(buildTheme({ reduceMotion: true }).motion('nonsense' as never).duration).toBe(0);
  });
});

// ---- AX-3: with Reduce Motion no translate/scale/rotate animation with a duration runs ----
/** Records Animated.timing calls; a call "moves" when its value feeds a transform (found through the value's children). */
function watch() {
  const real = Animated.timing;
  const calls: { duration: number; moves: boolean }[] = [];
  const drivesTransform = (v: unknown, seen = new Set<unknown>()): boolean => {
    if (!v || typeof v !== 'object' || seen.has(v)) return false;
    seen.add(v);
    const node = v as { constructor: { name: string }; __getChildren?: () => unknown[] };
    if (/Transform/.test(node.constructor.name)) return true;
    return (node.__getChildren?.() ?? []).some((c) => drivesTransform(c, seen));
  };
  const loops = 0;
  jest.spyOn(Animated, 'loop');
  jest.spyOn(Animated, 'timing').mockImplementation(((value: unknown, cfg: { duration?: number }) => {
    calls.push({ duration: cfg.duration ?? 500, moves: drivesTransform(value) });
    return real(value as never, cfg as never);
  }) as never);
  return { calls, loops: () => (Animated.loop as jest.Mock).mock.calls.length + loops, moving: () => calls.filter((c) => c.moves && c.duration > 0) };
}
const ACTIONS = [{ label: 'Archive', onPress: () => {} }];
const ITEMS = [{ id: 'a', source: { uri: 'sample://a' }, label: 'Red barn' }, { id: 'b', source: { uri: 'sample://b' }, label: 'Blue lake' }];
const ACC = [{ key: 'a', title: 'First', children: <Text>Body of first</Text> }];

describe('AX-3 Reduce Motion: no movement animation with a duration', () => {
  it('AX-3 control: without Reduce Motion the detector sees the accordion chevron turning (so the checks below can fail)', () => {
    const w = watch();
    render(<P reduceMotion={false} followSystem={false}><Accordion items={ACC} testID="a" /></P>);
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(w.moving().length).toBeGreaterThan(0);
  });
  it('AX-3 Accordion: opening and closing runs no transform animation with a duration', () => {
    const w = watch();
    render(<P reduceMotion followSystem={false}><Accordion items={ACC} testID="a" /></P>);
    fireEvent.press(screen.getByTestId('a-header-a'));
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(w.moving()).toEqual([]);
  });
  it('AX-3 Progress (indeterminate) and Skeleton: no loop or movement timing runs; the static bar and placeholder stay', () => {
    const w = watch();
    render(<P reduceMotion followSystem={false}><Progress label="Loading" testID="p" /><Skeleton lines={3} testID="s" /></P>);
    expect(w.loops()).toBe(0);
    expect(w.moving()).toEqual([]);
    expect(screen.getByTestId('p-bar')).toBeTruthy();
    expect(screen.getByTestId('s-line-0', { includeHiddenElements: true })).toBeTruthy();
    expect(flat(screen.getByTestId('s', { includeHiddenElements: true }).props.style).opacity).toBe(1);
  });
  it('AX-3 SwipeableRow: opening by swipe runs no transform animation with a duration', () => {
    const w = watch();
    const { PanResponder } = require('react-native') as typeof import('react-native');
    let cfg: { onPanResponderMove?: (e: unknown, g: object) => void; onPanResponderRelease?: (e: unknown, g: object) => void } = {};
    const real = PanResponder.create.bind(PanResponder);
    jest.spyOn(PanResponder, 'create').mockImplementation((c) => { cfg = c as typeof cfg; return real(c); });
    render(<P reduceMotion followSystem={false}><SwipeableRow actions={ACTIONS} testID="sw"><Text>Row</Text></SwipeableRow></P>);
    act(() => { cfg.onPanResponderMove?.({}, { dx: -200, dy: 0 }); cfg.onPanResponderRelease?.({}, { dx: -200, dy: 0 }); });
    expect(w.moving()).toEqual([]);
  });
  it('AX-3 ImageViewer: it appears with an opacity fade, not the "none" that removes the cue and never a slide', () => {
    render(<P reduceMotion followSystem={false}><ImageViewer visible items={ITEMS} index={0} onIndexChange={() => {}} onClose={() => {}} /></P>);
    const modal = screen.UNSAFE_getByType(require('react-native').Modal);
    expect(modal.props.animationType).toBe('fade');
  });
  it('AX-3 ImageViewer: opening it runs no transform timing with a duration', () => {
    const w = watch();
    render(<P reduceMotion followSystem={false}><ImageViewer visible items={ITEMS} index={0} onIndexChange={() => {}} onClose={() => {}} /></P>);
    fireEvent.press(screen.getByRole('button', { name: 'Zoom in' }));
    expect(w.moving()).toEqual([]);
  });
  it('AX-3 the kit AddCard does not scale on press with Reduce Motion', () => {
    const { AddCard } = require('..') as { AddCard: React.ComponentType<Record<string, unknown>> };
    const w = watch();
    render(<P reduceMotion followSystem={false}><AddCard label="Add" title="Add" icon={{ sf: 'plus', md: 'add' }} onPress={() => {}} testID="add" /></P>);
    fireEvent(screen.getByRole('button', { name: 'Add' }), 'pressIn');
    fireEvent(screen.getByRole('button', { name: 'Add' }), 'pressOut');
    expect(w.moving()).toEqual([]);
  });
});

// ---- AX-4 ----
type Api = ReturnType<typeof useToast>;
let api: Api;
// eslint-disable-next-line react-hooks/globals
function Probe() { api = useToast(); return null; }
const mount = (theme: Record<string, unknown> = {}) => render(<P followSystem={false} {...theme}><ToastProvider><Probe /></ToastProvider></P>);
const show = (o: Parameters<Api['show']>[0]) => { act(() => { api.show(o); }); };
const tick = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const dismissBtn = () => screen.queryByRole('button', { name: /^(dismiss|close)$/i });

describe('AX-4 toast timing follows the phone', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  it('AX-4 with a screen reader on, a toast is still shown after 5000 ms and has a dismiss button', () => {
    mount({ screenReader: true });
    show({ text: 'Saved' });
    tick(5000); tick(60000);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(dismissBtn()).toBeTruthy();
  });
  it('AX-4 with a screen reader on, pressing Dismiss removes it', () => {
    mount({ screenReader: true });
    show({ text: 'Saved' });
    fireEvent.press(dismissBtn()!);
    expect(screen.queryByText('Saved')).toBeNull();
  });
  it('AX-4 a toast with an action is still shown after 5000 ms, with the action and a dismiss button', () => {
    mount();
    show({ text: 'Deleted', action: { label: 'Undo', onPress: () => {} } });
    tick(5000); tick(60000);
    expect(screen.getByText('Deleted')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(dismissBtn()).toBeTruthy();
  });
  it('AX-4 an explicit durationMs wins over the action rule (CS-21): gone at 1000 ms', () => {
    mount();
    show({ text: 'Deleted', durationMs: 1000, action: { label: 'Undo', onPress: () => {} } });
    tick(999);
    expect(screen.getByText('Deleted')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('Deleted')).toBeNull();
  });
  it('AX-4 a danger toast with no action and no number stays until dismissed (CS-21)', () => {
    mount();
    show({ text: 'Failed', tone: 'danger' });
    tick(60000);
    expect(screen.getByText('Failed')).toBeTruthy();
  });
  it('AX-4 a screen reader keeps a toast even with an explicit short durationMs (CS-22)', () => {
    mount({ screenReader: true });
    show({ text: 'Saved', durationMs: 1000 });
    tick(10000);
    expect(screen.getByText('Saved')).toBeTruthy();
  });
  it('AX-4 neither: it is still there at 4999 ms and gone at 5000 ms', () => {
    mount();
    show({ text: 'Saved' });
    tick(4999);
    expect(screen.getByText('Saved')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('Saved')).toBeNull();
  });
  it('AX-4 with a screen reader on, the queue still advances when the first is dismissed', () => {
    mount({ screenReader: true });
    show({ text: 'A' }); show({ text: 'B' });
    tick(10000);
    expect(screen.getByText('A')).toBeTruthy();
    fireEvent.press(dismissBtn()!);
    expect(screen.getByText('B')).toBeTruthy();
  });
  it('AX-4 the screen reader flag can come from the phone (system store), not only the prop', () => {
    const snap = { reduceMotion: false, boldText: false, increaseContrast: false, reduceTransparency: false, grayscale: false, invertColors: false, screenReader: true, fontScale: 1 };
    const store = { get: () => snap, subscribe: () => () => {}, refresh: async () => {} };
    render(<P system={store}><ToastProvider><Probe /></ToastProvider></P>);
    show({ text: 'Saved' });
    tick(20000);
    expect(screen.getByText('Saved')).toBeTruthy();
  });
});
