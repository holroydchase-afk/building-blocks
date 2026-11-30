// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-5 (SPEC-BB-THEME, BB-A). Written first (red) by qa-tdd, 2026-11-30: Field strongLine, useWebFocusRing and
// noWebOutline, exported from '/native' and behaving as in the app they were first built in.
import { render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as native from '..';
import { Field, paletteFor, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const FieldX = Field as unknown as React.ComponentType<Record<string, unknown>>;
const N = native as unknown as {
  useWebFocusRing: (focused: boolean) => Record<string, unknown> | null;
  noWebOutline: () => Record<string, unknown>;
};
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
const wrap = (os: string, extra: Record<string, unknown> = {}) =>
  ({ children }: { children?: React.ReactNode }) => <P os={os} {...extra}>{children}</P>;

describe('BBT-5 Field strongLine', () => {
  it('BBT-5 an underlined field with strongLine draws its rule in tabLine, in light and dark', () => {
    for (const dark of [false, true]) {
      const { unmount } = render(<P dark={dark}><FieldX label="Title" underline strongLine /></P>);
      const s = flat(screen.getByLabelText('Title').props.style);
      expect(s.borderBottomColor).toBe(paletteFor('ios', dark).tabLine);
      expect(s.borderBottomWidth).toBeGreaterThan(0);
      unmount();
    }
  });
  it('BBT-5 strongLine is the field\'s own prop: it is never passed on to the text input', () => {
    render(<P><FieldX label="Title" underline strongLine /></P>);
    expect(screen.getByLabelText('Title').props).not.toHaveProperty('strongLine');
  });
  it('BBT-5 strongLine without underline changes nothing about the box', () => {
    render(<P><FieldX label="Plain" /></P>);
    const before = flat(screen.getByLabelText('Plain').props.style);
    render(<P><FieldX label="Strong" strongLine /></P>);
    const after = flat(screen.getByLabelText('Strong').props.style);
    expect(after).toEqual(before);
    expect(screen.getByLabelText('Strong').props).not.toHaveProperty('strongLine');
  });
});

describe('BBT-5 useWebFocusRing', () => {
  it('BBT-5 is exported from /native as a function', () => {
    expect(typeof N.useWebFocusRing).toBe('function');
  });
  it('BBT-5 on the web: a 2 pt accent edge when focused, a clear edge of the same width at rest', () => {
    const c = paletteFor('web', false);
    const on = renderHook(() => N.useWebFocusRing(true), { wrapper: wrap('web') }).result.current;
    const off = renderHook(() => N.useWebFocusRing(false), { wrapper: wrap('web') }).result.current;
    expect(on).toEqual({ borderWidth: 2, borderColor: c.accent });
    expect(off).toEqual({ borderWidth: 2, borderColor: 'transparent' });
  });
  it('BBT-5 the ring follows the dark and high-contrast accent', () => {
    const d = renderHook(() => N.useWebFocusRing(true), { wrapper: wrap('web', { dark: true, highContrast: true }) }).result.current;
    expect(d?.borderColor).toBe(paletteFor('web', true, 'paper', true).accent);
  });
  it('BBT-5 on iPhone and Android it is empty, focused or not', () => {
    for (const os of ['ios', 'android']) {
      expect(renderHook(() => N.useWebFocusRing(true), { wrapper: wrap(os) }).result.current).toBeNull();
      expect(renderHook(() => N.useWebFocusRing(false), { wrapper: wrap(os) }).result.current).toBeNull();
    }
  });
});

describe('BBT-5 noWebOutline', () => {
  const real = Platform.OS;
  afterEach(() => { (Platform as { OS: string }).OS = real; });
  it('BBT-5 is exported from /native as a function', () => {
    expect(typeof N.noWebOutline).toBe('function');
  });
  it('BBT-5 on the web the browser outline is turned off', () => {
    (Platform as { OS: string }).OS = 'web';
    expect(N.noWebOutline()).toEqual({ outlineStyle: 'none' });
  });
  it('BBT-5 on iPhone and Android it is an empty style', () => {
    for (const os of ['ios', 'android']) {
      (Platform as { OS: string }).OS = os;
      expect(N.noWebOutline()).toEqual({});
    }
  });
});
