// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TW-1..TW-7: typing.ts web behaviour (coverage gap, was 61%): while a field is focused on the web, each viewport resize
// scrolls the focused element into view; the listener is removed when focus ends; native never listens.
import { act, renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { SHOW_AGAIN_MS, useTyping, useTypingField } from '../typing';

type L = () => void;
const setOS = (os: string) => { Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os }); };
const osDescriptor = Object.getOwnPropertyDescriptor(Platform, 'OS');
const g = globalThis as unknown as { window?: unknown; document?: unknown };
const saved = { window: g.window, document: g.document };

function fakeTarget() {
  const ls = new Set<L>();
  return { ls, addEventListener: jest.fn((_t: string, f: L) => { ls.add(f); }), removeEventListener: jest.fn((_t: string, f: L) => { ls.delete(f); }) };
}
function setup(withVisualViewport: boolean) {
  const vv = fakeTarget();
  const win = fakeTarget();
  const scrollIntoView = jest.fn();
  g.window = withVisualViewport ? { ...win, visualViewport: vv } : win;
  g.document = { activeElement: { scrollIntoView } };
  return { vv, win, scrollIntoView };
}
const fire = (t: { ls: Set<L> }) => t.ls.forEach((f) => f());
const blurNow = (r: { current: { onBlur: () => void } }) => { act(() => r.current.onBlur()); act(() => { jest.advanceTimersByTime(SHOW_AGAIN_MS); }); };

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); if (osDescriptor) Object.defineProperty(Platform, 'OS', osDescriptor); g.window = saved.window; g.document = saved.document; });

describe('typing on the web', () => {
  it('TW-1 focus adds one resize listener on visualViewport (and window); resize scrolls the active element into view', () => {
    setOS('web');
    const { vv, win, scrollIntoView } = setup(true);
    const { result } = renderHook(() => useTypingField());
    act(() => result.current.onFocus());
    expect(vv.ls.size).toBe(1);
    expect(win.ls.size).toBe(1);
    fire(vv);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    blurNow(result);
  });
  it('TW-2 a second focused field does not add a second listener', () => {
    setOS('web');
    const { vv } = setup(true);
    const a = renderHook(() => useTypingField());
    const b = renderHook(() => useTypingField());
    act(() => a.result.current.onFocus());
    act(() => b.result.current.onFocus());
    expect(vv.addEventListener).toHaveBeenCalledTimes(1);
    blurNow(a.result); blurNow(b.result);
    expect(vv.ls.size).toBe(0);
  });
  it('TW-3 after the last blur (SHOW_AGAIN_MS later) the listeners are removed and resize does nothing', () => {
    setOS('web');
    const { vv, win, scrollIntoView } = setup(true);
    const { result } = renderHook(() => useTypingField());
    act(() => result.current.onFocus());
    blurNow(result);
    expect(vv.ls.size).toBe(0);
    expect(win.ls.size).toBe(0);
    scrollIntoView.mockClear();
    fire(vv); fire(win);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
  it('TW-4 without visualViewport the window itself is the only target', () => {
    setOS('web');
    const { win, scrollIntoView } = setup(false);
    const { result } = renderHook(() => useTypingField());
    act(() => result.current.onFocus());
    expect(win.ls.size).toBe(1);
    expect(win.addEventListener).toHaveBeenCalledTimes(1);
    fire(win);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    blurNow(result);
    expect(win.ls.size).toBe(0);
  });
  it('TW-5 a document with no active element or no scrollIntoView never throws on resize', () => {
    setOS('web');
    const { vv } = setup(true);
    const { result } = renderHook(() => useTypingField());
    act(() => result.current.onFocus());
    g.document = { activeElement: null };
    expect(() => fire(vv)).not.toThrow();
    g.document = { activeElement: {} };
    expect(() => fire(vv)).not.toThrow();
    g.document = undefined;
    expect(() => fire(vv)).not.toThrow();
    blurNow(result);
  });
  it('TW-6 unmounting a focused field frees the bar at once and removes the listener', () => {
    setOS('web');
    const { vv } = setup(true);
    const typing = renderHook(() => useTyping());
    const f = renderHook(() => useTypingField());
    act(() => f.result.current.onFocus());
    expect(typing.result.current).toBe(true);
    f.unmount();
    expect(typing.result.current).toBe(false);
    expect(vv.ls.size).toBe(0);
  });
});

describe('typing cleanup', () => {
  it('TW-8 unmounting during the blur delay cancels the pending release timer', () => {
    setOS('ios');
    const typing = renderHook(() => useTyping());
    const f = renderHook(() => useTypingField());
    act(() => f.result.current.onFocus());
    act(() => f.result.current.onBlur());
    const spy = jest.spyOn(globalThis, 'clearTimeout');
    f.unmount();
    expect(spy).toHaveBeenCalled();
    expect(typing.result.current).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
    spy.mockRestore();
  });
});

describe('typing on a phone', () => {
  it('TW-7 never touches window listeners; a refocus during the blur delay cancels the pending release', () => {
    setOS('ios');
    const { vv, win } = setup(true);
    const typing = renderHook(() => useTyping());
    const { result } = renderHook(() => useTypingField());
    act(() => result.current.onFocus());
    expect(typing.result.current).toBe(true);
    act(() => result.current.onBlur());
    act(() => result.current.onFocus());
    act(() => { jest.advanceTimersByTime(SHOW_AGAIN_MS * 2); });
    expect(typing.result.current).toBe(true);
    blurNow(result);
    expect(typing.result.current).toBe(false);
    expect(vv.addEventListener).not.toHaveBeenCalled();
    expect(win.addEventListener).not.toHaveBeenCalled();
  });
});
