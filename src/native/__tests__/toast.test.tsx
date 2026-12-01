// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-6.1..CG-6.6 Toast (SPEC-COMPONENT-GAPS batch P2). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// ToastProvider({ children, closeLabel? = 'Close' }) renders children plus a layer (testID "toast-layer", absolute, bottom 0, zIndex Z.toast,
//   pointerEvents box-none, paddingBottom = useTabBarSpace() + SPACE.md, inside a bottom SafeAreaView) holding the ONE current toast
//   (testID "toast", backgroundColor extras.inverseSurface, text colour extras.inverseInk, action word extras.inverseAccent).
// useToast() -> { show({ text, tone? = 'info' | 'good' | 'danger', action?: { label, onPress }, durationMs? = 5000 }): string (the id),
//   dismiss(id) }. Outside a provider it throws "useToast needs a ToastProvider".
// Live region: a View holding only the text, accessibilityLiveRegion 'polite' ('assertive' for tone danger); the buttons are outside it.
// Queue: one shows, the rest wait in order; dismiss (of the current or a waiting id), Close, action press or the timer shows the next.
// Timer: durationMs (0 = never) starts when a toast shows; onFocus or onPointerEnter on the toast pauses it, onBlur or onPointerLeave
//   resumes with the time that was left. Close is always there (label and word = closeLabel); the action (if any) is a button whose
//   label and word are action.label; pressing it calls onPress once and dismisses. Targets >= theme.minTarget.
// Unmounting the provider clears every timer and later show or dismiss calls do nothing (no state set after unmount).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { contrast, SPACE, TabBarSpaceContext, ThemeProvider, ToastProvider, useToast, Z } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
type Api = ReturnType<typeof useToast>;
let api: Api;
// eslint-disable-next-line react-hooks/globals
function Probe() { api = useToast(); return null; }
const mount = (props: Record<string, unknown> = {}, wrap: (x: React.ReactElement) => React.ReactElement = (x) => x) =>
  render(<P>{wrap(<ToastProvider {...props}><Probe /></ToastProvider>)}</P>);
const show = (o: Parameters<Api['show']>[0]) => { let id = ''; act(() => { id = api.show(o); }); return id; };
const dismiss = (id: string) => act(() => { api.dismiss(id); });
const tick = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
type N = { parent: N | null; props: Record<string, unknown> };
const regionOf = (text: string) => { let n = screen.getByText(text) as unknown as N | null; while (n) { if (n.props.accessibilityLiveRegion) return n; n = n.parent; } return null; };
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

function Shower({ onPress }: { onPress?: () => void }) {
  const t = useToast();
  useEffect(() => { t.show({ text: 'Saved', action: { label: 'Undo', onPress: onPress ?? (() => {}) } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

eachTheme('CG-6.1/6.4/6.5 a toast in every theme: live region, labelled targets, ink on fill 4.5:1', () => <ToastProvider><Shower /></ToastProvider>, (tree, theme) => {
  expect(tree.getByText('Saved')).toBeTruthy();
  expect(regionOf('Saved')?.props.accessibilityLiveRegion).toBe('polite');
  expect(tree.getByLabelText('Close')).toBeTruthy();
  expect(tree.getByLabelText('Undo')).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  const fill = flat(tree.getByTestId('toast').props.style).backgroundColor as string;
  expect(fill).toBe(theme.extras.inverseSurface);
  expect(flat(tree.getByText('Saved').props.style).color).toBe(theme.extras.inverseInk);
  expect(contrast(theme.extras.inverseInk, fill)).toBeGreaterThanOrEqual(4.5);
  expect(flat(tree.getByText('Undo').props.style).color).toBe(theme.extras.inverseAccent);
  expect(contrast(theme.extras.inverseAccent, fill)).toBeGreaterThanOrEqual(4.5);
  expect(flat(tree.getByText('Close').props.style).color).toBe(theme.extras.inverseInk);
});

describe('CG-6.1 show renders the text in a live region', () => {
  it('nothing shows before show', () => {
    mount();
    expect(screen.queryByTestId('toast')).toBeNull();
  });
  it('renders the provider children', () => {
    render(<P><ToastProvider><Probe /></ToastProvider></P>);
    expect(api).toBeTruthy();
  });
  it('polite by default, for info and good', () => {
    mount();
    show({ text: 'Saved' });
    expect(regionOf('Saved')?.props.accessibilityLiveRegion).toBe('polite');
    dismiss('x');
  });
  it.each([['info'], ['good']] as const)('tone %s is polite', (tone) => {
    mount();
    show({ text: 'Hello', tone });
    expect(regionOf('Hello')?.props.accessibilityLiveRegion).toBe('polite');
  });
  it('tone danger is assertive', () => {
    mount();
    show({ text: 'Failed', tone: 'danger' });
    expect(regionOf('Failed')?.props.accessibilityLiveRegion).toBe('assertive');
  });
  it('the live region holds only the words, so the buttons are not read with it', () => {
    mount();
    show({ text: 'Saved', action: { label: 'Undo', onPress: () => {} } });
    const region = regionOf('Saved') as unknown as { findAll: (f: (n: { props: Record<string, unknown> }) => boolean) => unknown[] };
    expect(region.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });
  it('show returns distinct ids', () => {
    mount();
    const a = show({ text: 'A' }); const b = show({ text: 'B' });
    expect(a).toBeTruthy();
    expect(a).not.toBe(b);
  });
  it('useToast outside a provider throws a clear error', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<P><Probe /></P>)).toThrow('useToast needs a ToastProvider');
  });
});

describe('CG-6.2 queue: one at a time, in order', () => {
  it('a second show waits for the first', () => {
    mount();
    show({ text: 'First' }); show({ text: 'Second' });
    expect(screen.getByText('First')).toBeTruthy();
    expect(screen.queryByText('Second')).toBeNull();
  });
  it('dismissing the current one shows the next, in order', () => {
    mount();
    const a = show({ text: 'A' }); const b = show({ text: 'B' }); show({ text: 'C' });
    dismiss(a);
    expect(screen.getByText('B')).toBeTruthy();
    expect(screen.queryByText('A')).toBeNull();
    dismiss(b);
    expect(screen.getByText('C')).toBeTruthy();
  });
  it('the timeout shows the next, which then gets its own full duration', () => {
    mount();
    show({ text: 'A', durationMs: 1000 }); show({ text: 'B', durationMs: 3000 });
    tick(1000);
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByText('B')).toBeTruthy();
    tick(2999);
    expect(screen.getByText('B')).toBeTruthy();
    tick(1);
    expect(screen.queryByTestId('toast')).toBeNull();
  });
  it('dismissing a waiting id removes it from the queue', () => {
    mount();
    show({ text: 'A' }); const b = show({ text: 'B' }); show({ text: 'C' });
    dismiss(b);
    dismiss('unknown-id');
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.queryByText('B')).toBeNull();
  });
  it('dismissing an id that is not there changes nothing', () => {
    mount();
    show({ text: 'A' });
    dismiss('nope');
    expect(screen.getByText('A')).toBeTruthy();
  });
  it('after the last one is gone the layer shows no toast and a new show works again', () => {
    mount();
    const a = show({ text: 'A' });
    dismiss(a);
    expect(screen.queryByTestId('toast')).toBeNull();
    show({ text: 'Again' });
    expect(screen.getByText('Again')).toBeTruthy();
  });
});

describe('CG-6.3 auto-dismiss, pause, durationMs 0', () => {
  it('goes after 5 s by default, not before', () => {
    mount();
    show({ text: 'A' });
    tick(4999);
    expect(screen.getByText('A')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('A')).toBeNull();
  });
  it('honours durationMs', () => {
    mount();
    show({ text: 'A', durationMs: 1200 });
    tick(1199);
    expect(screen.getByText('A')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('A')).toBeNull();
  });
  it('durationMs 0 never auto-dismisses, but still has Close', () => {
    mount();
    show({ text: 'Stays', durationMs: 0 });
    tick(60 * 60 * 1000);
    expect(screen.getByText('Stays')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('Stays')).toBeNull();
  });
  it('focus pauses and blur resumes with the time that was left', () => {
    mount();
    show({ text: 'A', durationMs: 5000 });
    tick(3000);
    fireEvent(screen.getByTestId('toast'), 'focus');
    tick(60_000);
    expect(screen.getByText('A')).toBeTruthy();
    fireEvent(screen.getByTestId('toast'), 'blur');
    tick(1999);
    expect(screen.getByText('A')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('A')).toBeNull();
  });
  it('hover (pointer enter and leave) pauses and resumes the same way', () => {
    mount();
    show({ text: 'A', durationMs: 5000 });
    tick(1000);
    fireEvent(screen.getByTestId('toast'), 'pointerEnter');
    tick(60_000);
    expect(screen.getByText('A')).toBeTruthy();
    fireEvent(screen.getByTestId('toast'), 'pointerLeave');
    tick(3999);
    expect(screen.getByText('A')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('A')).toBeNull();
  });
  it('a toast with a negative or non-finite duration behaves like the default', () => {
    mount();
    show({ text: 'A', durationMs: Number.NaN });
    tick(4999);
    expect(screen.getByText('A')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('A')).toBeNull();
  });
});

describe('CG-6.4 Close and the action', () => {
  it('Close has a label, a visible word and calls dismiss', () => {
    mount();
    show({ text: 'A' });
    const close = screen.getByLabelText('Close');
    expect(close.props.accessibilityRole).toBe('button');
    expect(screen.getByText('Close')).toBeTruthy();
    fireEvent.press(close);
    expect(screen.queryByText('A')).toBeNull();
  });
  it('closeLabel is a prop', () => {
    mount({ closeLabel: 'Dismiss' });
    show({ text: 'A' });
    expect(screen.getByLabelText('Dismiss')).toBeTruthy();
    expect(screen.getByText('Dismiss')).toBeTruthy();
    expect(screen.queryByLabelText('Close')).toBeNull();
  });
  it('without an action there is only Close', () => {
    mount();
    show({ text: 'A' });
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
  it('the action has its label and word, calls onPress once and dismisses', () => {
    const onPress = jest.fn();
    mount();
    show({ text: 'A', action: { label: 'Undo', onPress } });
    expect(screen.getByLabelText('Undo').props.accessibilityRole).toBe('button');
    expect(screen.getByText('Undo')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Undo'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('A')).toBeNull();
  });
  it('pressing the action shows the next queued toast', () => {
    mount();
    show({ text: 'A', action: { label: 'Undo', onPress: () => {} } }); show({ text: 'B' });
    fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.getByText('B')).toBeTruthy();
  });
  it('targets are at least minTarget at 200 percent text too', () => {
    const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
    jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 2 });
    const r = mount();
    show({ text: 'A long message that has to wrap at the largest text size without clipping its buttons', action: { label: 'Undo', onPress: () => {} } });
    expectTargets(r, 44);
  });
});

describe('CG-6.5 sits above the tab bar space and the safe area', () => {
  it('the layer is absolute at the bottom, above everything (Z.toast), and lets touches through', () => {
    mount();
    show({ text: 'A' });
    const s = flat(screen.getByTestId('toast-layer').props.style);
    expect(s.position).toBe('absolute');
    expect(s.bottom).toBe(0);
    expect(s.zIndex).toBe(Z.toast);
    expect(screen.getByTestId('toast-layer').props.pointerEvents).toBe('box-none');
  });
  it('with no tab bar it leaves SPACE.md under the toast', () => {
    mount();
    show({ text: 'A' });
    expect(flat(screen.getByTestId('toast-layer').props.style).paddingBottom).toBe(SPACE.md);
  });
  it('leaves the tab bar space plus SPACE.md', () => {
    mount({}, (x) => <TabBarSpaceContext.Provider value={96}>{x}</TabBarSpaceContext.Provider>);
    show({ text: 'A' });
    expect(flat(screen.getByTestId('toast-layer').props.style).paddingBottom).toBe(96 + SPACE.md);
  });
});

describe('CG-6.6 unmount clears timers; nothing is set after unmount', () => {
  it('no timers remain after the provider unmounts, with one showing and one waiting', () => {
    const r = mount();
    show({ text: 'A' }); show({ text: 'B' });
    expect(jest.getTimerCount()).toBeGreaterThan(0);
    r.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
  it('show and dismiss after unmount do nothing and warn about nothing', () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = mount();
    const id = show({ text: 'A' });
    r.unmount();
    expect(() => { api.show({ text: 'Late' }); api.dismiss(id); }).not.toThrow();
    tick(10_000);
    expect(jest.getTimerCount()).toBe(0);
    expect(err).not.toHaveBeenCalled();
  });
  it('a paused toast also leaves no timer behind on unmount', () => {
    const r = mount();
    show({ text: 'A' });
    fireEvent(screen.getByTestId('toast'), 'focus');
    r.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});

// UX-R1 (P1, ux-reviewer 2026-12-01): iPhone's VoiceOver ignores accessibilityLiveRegion, so a toast would be silent there.
// On iOS only (Android and web read the live region) the words are also announced, once per toast.
describe('UX-R1 iPhone announces each toast once', () => {
  const { AccessibilityInfo, Platform } = require('react-native') as typeof import('react-native');
  it('announces the text of each toast when it shows, including a queued one when its turn comes', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}).mockClear();
    mount();
    const a = show({ text: 'First' }); show({ text: 'Second' });
    expect(say.mock.calls).toEqual([['First']]);
    dismiss(a);
    expect(say.mock.calls).toEqual([['First'], ['Second']]);
  });
  it.each([['android'], ['web']] as const)('does not double up on %s, where the live region is read', (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}).mockClear();
    mount();
    show({ text: 'Saved' });
    expect(say).not.toHaveBeenCalled();
  });
});
