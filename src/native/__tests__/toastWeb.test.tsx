// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-22 QA-R6 post-build (qa-tdd, 2026-12-04): the fix in 3b7ef47 stops trusting the screen-reader signal on the web
// (react-native-web always reports one on). These pin what that leaves: on the web a plain toast leaves on its own even
// with screenReader true, focus and hover still pause it (the WCAG 2.2.1 path the fix relies on), and the other "stays"
// rules (durationMs 0, danger, an action) are unchanged. The native hold (CS-22) is in systemAccessibility2.test.tsx.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform } from 'react-native';
import { ThemeProvider, ToastProvider, useToast } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Api = ReturnType<typeof useToast>;
let api: Api;
// eslint-disable-next-line react-hooks/globals
function Probe() { api = useToast(); return null; }
const mount = (theme: Record<string, unknown> = {}) => render(<P followSystem={false} {...theme}><ToastProvider><Probe /></ToastProvider></P>);
const show = (o: Parameters<Api['show']>[0]) => { act(() => { api.show(o); }); };
const tick = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });

const realOS = Platform.OS;
beforeEach(() => {
  jest.useFakeTimers();
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'web' });
});
afterEach(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => realOS });
  jest.useRealTimers();
});

describe('SITE-22 QA-R6 post: Toast timing on the web, where the screen-reader signal is not trusted', () => {
  it('SITE-22 QA-R6 web, screen reader reported on: a plain toast is there at 4999 ms and gone at 5000 ms', () => {
    mount({ screenReader: true });
    show({ text: 'Saved' });
    tick(4999);
    expect(screen.getByText('Saved')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('Saved')).toBeNull();
  });
  it('SITE-22 QA-R6 web, screen reader reported on: an explicit durationMs 1000 leaves at 1000 ms', () => {
    mount({ screenReader: true });
    show({ text: 'Saved', durationMs: 1000 });
    tick(999);
    expect(screen.getByText('Saved')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('Saved')).toBeNull();
  });
  it('SITE-22 QA-R6 web: focus on the toast pauses it for a minute, blur resumes with the time that was left', () => {
    mount({ screenReader: true });
    show({ text: 'Saved' });
    tick(2000);
    fireEvent(screen.getByTestId('toast'), 'focus');
    tick(60000);
    expect(screen.getByText('Saved')).toBeTruthy();
    fireEvent(screen.getByTestId('toast'), 'blur');
    tick(2999);
    expect(screen.getByText('Saved')).toBeTruthy();
    tick(1);
    expect(screen.queryByText('Saved')).toBeNull();
  });
  it('SITE-22 QA-R6 web: durationMs 0, a danger tone and an action still stay until dismissed', () => {
    mount({ screenReader: true });
    show({ text: 'Zero', durationMs: 0 });
    tick(60000);
    expect(screen.getByText('Zero')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /^(dismiss|close)$/i }));
    show({ text: 'Failed', tone: 'danger' });
    tick(60000);
    expect(screen.getByText('Failed')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /^(dismiss|close)$/i }));
    show({ text: 'Deleted', action: { label: 'Undo', onPress: () => {} } });
    tick(60000);
    expect(screen.getByText('Deleted')).toBeTruthy();
  });
  it('SITE-22 QA-R6 web, screen reader off: the queue advances on its own (second toast shows after the first leaves)', () => {
    mount();
    show({ text: 'A' }); show({ text: 'B' });
    tick(5000);
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByText('B')).toBeTruthy();
    tick(5000);
    expect(screen.queryByText('B')).toBeNull();
  });
});
