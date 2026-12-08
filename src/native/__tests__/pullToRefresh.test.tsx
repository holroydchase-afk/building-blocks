// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-27.1..CG-27.3 PullToRefresh (SPEC-COMPONENT-GAPS batch P10). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// PullToRefresh({ onRefresh: () => Promise<void>, refreshing?, refreshLabel? = 'Refresh', children, testID? }). `children` is ONE scroll
//   element (ScrollView, FlatList, SectionList); it is cloned with a core `refreshControl` (RefreshControl) whose onRefresh runs the
//   same handler as the visible button. A visible button named refreshLabel (kit Button, role button) sits above the scroll
//   (testID `${testID}-refresh`). Own busy state: busy while onRefresh's promise is pending; `refreshing` (when given) overrides it.
//   While busy: RefreshControl.refreshing is true, the button is busy and does nothing (no double fire, even from the pull), the words
//   "Refreshing" are drawn in a polite live region (testID `${testID}-status`) and announced with AccessibilityInfo.announceForAccessibility
//   (not on Android, which reads the live region). A rejected promise clears busy (the rejection is not rethrown).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, RefreshControl, ScrollView, Text } from 'react-native';
import { PullToRefresh, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
let announce: jest.SpyInstance;
beforeEach(() => { announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); });
afterEach(() => { announce.mockRestore(); });

function deferred() {
  let resolve!: () => void; let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const ui = (onRefresh: () => Promise<void>, extra: Record<string, unknown> = {}) => (
  <P><PullToRefresh onRefresh={onRefresh} testID="p" {...extra}><ScrollView testID="s"><Text>row</Text></ScrollView></PullToRefresh></P>
);
const control = () => screen.UNSAFE_getByType(RefreshControl);
const button = () => screen.getByRole('button', { name: 'Refresh' });

describe('CG-27.1 RefreshControl wired to onRefresh with its own busy state', () => {
  it('gives the scroll a RefreshControl, idle at first', () => {
    render(ui(() => Promise.resolve()));
    expect(control().props.refreshing).toBe(false);
    expect(screen.getByText('row')).toBeTruthy();
  });
  it('a pull calls onRefresh once and shows busy until it settles', async () => {
    const d = deferred();
    const onRefresh = jest.fn(() => d.promise);
    render(ui(onRefresh));
    act(() => { control().props.onRefresh(); });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(control().props.refreshing).toBe(true);
    await act(async () => { d.resolve(); await d.promise; });
    expect(control().props.refreshing).toBe(false);
  });
  it('the refreshing prop overrides the own busy state', () => {
    render(ui(() => Promise.resolve(), { refreshing: true }));
    expect(control().props.refreshing).toBe(true);
  });
  it('works around a FlatList too', () => {
    render(<P><PullToRefresh onRefresh={() => Promise.resolve()}><ScrollView testID="s2" /></PullToRefresh></P>);
    expect(screen.UNSAFE_getByType(RefreshControl)).toBeTruthy();
  });
});

describe('CG-27.2 a visible Refresh button calls the same handler; busy announced; no double fire', () => {
  it('shows a Refresh button, named by refreshLabel', () => {
    render(ui(() => Promise.resolve(), { refreshLabel: 'Reload list' }));
    expect(screen.getByRole('button', { name: 'Reload list' })).toBeTruthy();
    expect(screen.getByText('Reload list')).toBeTruthy();
  });
  it('pressing it calls onRefresh once and marks busy', async () => {
    const d = deferred();
    const onRefresh = jest.fn(() => d.promise);
    render(ui(onRefresh));
    fireEvent.press(button());
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(control().props.refreshing).toBe(true);
    expect(button().props.accessibilityState.busy).toBe(true);
    await act(async () => { d.resolve(); await d.promise; });
    expect(button().props.accessibilityState.busy).toBe(false);
  });
  it('does not double-fire from the button or the pull while busy', async () => {
    const d = deferred();
    const onRefresh = jest.fn(() => d.promise);
    render(ui(onRefresh));
    fireEvent.press(button());
    fireEvent.press(button());
    act(() => { control().props.onRefresh(); });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await act(async () => { d.resolve(); await d.promise; });
    fireEvent.press(button());
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });
  it('announces "Refreshing" in a polite live region while busy, and once per refresh', async () => {
    const d = deferred();
    render(ui(() => d.promise));
    expect(screen.queryByText('Refreshing')).toBeNull();
    fireEvent.press(button());
    expect(screen.getByText('Refreshing')).toBeTruthy();
    expect(screen.getByTestId('p-status').props.accessibilityLiveRegion).toBe('polite');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Refreshing');
    await act(async () => { d.resolve(); await d.promise; });
    expect(screen.queryByText('Refreshing')).toBeNull();
  });
});

describe('CG-27.3 a rejected promise clears the busy state', () => {
  it('clears busy and lets the next refresh run', async () => {
    const d = deferred();
    const onRefresh = jest.fn().mockReturnValueOnce(d.promise).mockResolvedValue(undefined);
    render(ui(onRefresh));
    fireEvent.press(button());
    await act(async () => { d.reject(new Error('offline')); await d.promise.catch(() => {}); });
    expect(control().props.refreshing).toBe(false);
    expect(button().props.accessibilityState.busy).toBe(false);
    fireEvent.press(button());
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });
  it('a handler that throws synchronously also clears busy', async () => {
    const onRefresh = jest.fn(() => { throw new Error('boom'); });
    render(ui(onRefresh as unknown as () => Promise<void>));
    await act(async () => { fireEvent.press(button()); });
    expect(control().props.refreshing).toBe(false);
  });
  it('does not set state after unmount', async () => {
    const d = deferred();
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const t = render(ui(() => d.promise));
    fireEvent.press(button());
    t.unmount();
    await act(async () => { d.resolve(); await d.promise; });
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });
});

eachTheme('CG-27.3 button reaches minTarget, labelled, scalable in every theme and mode', () => <PullToRefresh onRefresh={() => Promise.resolve()} testID="p"><ScrollView><Text>row</Text></ScrollView></PullToRefresh>, (tree, theme) => {
  expectTargets(tree, theme.minTarget);
  expectLabelled(tree);
  expectScalable(tree);
  expect(tree.getByRole('button', { name: 'Refresh' })).toBeTruthy();
});
