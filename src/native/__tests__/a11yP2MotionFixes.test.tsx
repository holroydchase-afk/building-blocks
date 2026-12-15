// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-13..A11Y-P2-17 (docs/product/A11Y-CODE-FOLLOWUPS.md, P2: motion, autofill and focus). Written first (red) by
// qa-tdd, 2026-12-15. The platform comes from the ThemeProvider `os` prop; phones are checked to stay as they were.
//   A11Y-P2-13 ImageViewer: a zoomed picture can be moved with single presses (WCAG 2.5.7 Dragging Movements), not by
//              dragging only. Pan buttons show only while zoomed, move a quarter of the screen per press and stop at the edge.
//   A11Y-P2-14 OtpInput (web): the default autofill hint is the web token one-time-code; phones keep sms-otp.
//   A11Y-P2-15 SensitiveField (web): kind password defaults to current-password; phones keep password.
//   A11Y-P2-16 InputGroup (web): a focused field with an error still shows a focus indicator that is not the error border.
//   A11Y-P2-12 (Modal fade) and the fade half of A11Y-P2-13 are not bugs here: the repo's motion rule keeps an opacity fade
//   under Reduce Motion (motionFor, MOTION-1, SPEC-SYSTEM-ACCESSIBILITY-2 AX-3), so no test asks for a snap.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { ImageViewer, OtpInput, SensitiveField, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
type Style = Record<string, unknown>;
const flat = (s: unknown): Style =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Style;
const noop = () => {};

// ---------- A11Y-P2-13 ImageViewer pan without dragging ----------
const ITEMS = [
  { id: 'a', source: { uri: 'sample://a' }, label: 'Red barn' },
  { id: 'b', source: { uri: 'sample://b' }, label: 'Blue lake' },
];
const PAN = ['Pan left', 'Pan right', 'Pan up', 'Pan down'] as const;
const viewer = (props: Record<string, unknown> = {}, theme: Record<string, unknown> = {}) => render(
  <P {...theme}><ImageViewer visible items={ITEMS} index={0} onIndexChange={noop} onClose={noop} {...props} /></P>,
);
const shift = () => {
  const t = (flat(screen.getByTestId('viewer-stage').props.style).transform as Record<string, number>[] | undefined) ?? [];
  return { x: t.find((p) => 'translateX' in p)?.translateX ?? 0, y: t.find((p) => 'translateY' in p)?.translateY ?? 0 };
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const isOff = (name: string) => screen.getByRole('button', { name }).props.accessibilityState?.disabled === true;

describe('A11Y-P2-13 ImageViewer: a zoomed picture moves with single presses, not only by dragging (WCAG 2.5.7)', () => {
  it('A11Y-P2-13 not zoomed: no pan buttons', () => {
    viewer();
    for (const w of PAN) expect(screen.queryByRole('button', { name: w })).toBeNull();
  });
  it('A11Y-P2-13 zoomed: four labelled pan buttons, each at least minTarget, on every platform', () => {
    for (const os of ['ios', 'android', 'web'] as const) {
      const t = viewer({}, { os });
      press('Zoom in');
      for (const w of PAN) {
        const b = screen.getByRole('button', { name: w });
        const s = flat(b.props.style);
        expect(Number(s.minHeight)).toBeGreaterThanOrEqual(44);
        expect(Number(s.minWidth)).toBeGreaterThanOrEqual(44);
        expect(screen.getByText(w)).toBeTruthy();
      }
      t.unmount();
    }
  });
  it('A11Y-P2-13 Pan left shows more of the left side (the picture moves right), Pan right the other way', () => {
    viewer();
    press('Zoom in');
    press('Pan left');
    expect(shift().x).toBeGreaterThan(0);
    press('Pan right');
    press('Pan right');
    expect(shift().x).toBeLessThan(0);
    expect(shift().y).toBe(0);
  });
  it('A11Y-P2-13 Pan up and Pan down move the picture vertically only', () => {
    viewer();
    press('Zoom in');
    press('Pan up');
    expect(shift().y).toBeGreaterThan(0);
    press('Pan down');
    press('Pan down');
    expect(shift().y).toBeLessThan(0);
    expect(shift().x).toBe(0);
  });
  it('A11Y-P2-13 at the edge the pan button is disabled, still readable, and pressing it changes nothing', () => {
    viewer();
    press('Zoom in');
    for (let i = 0; i < 20 && !isOff('Pan left'); i++) press('Pan left');
    expect(isOff('Pan left')).toBe(true);
    expect(flat(screen.getByText('Pan left').props.style).opacity ?? 1).toBe(1);
    const at = shift();
    press('Pan left');
    expect(shift()).toEqual(at);
    expect(isOff('Pan right')).toBe(false);
  });
  it('A11Y-P2-13 Zoom out removes the pan buttons and centres the picture again', () => {
    viewer();
    press('Zoom in');
    press('Pan left');
    press('Zoom out');
    for (const w of PAN) expect(screen.queryByRole('button', { name: w })).toBeNull();
    expect(shift()).toEqual({ x: 0, y: 0 });
  });
  it('A11Y-P2-13 the pan words can be translated', () => {
    viewer({ panLeftLabel: 'Links', panRightLabel: 'Rechts', panUpLabel: 'Hoch', panDownLabel: 'Runter' });
    press('Zoom in');
    for (const w of ['Links', 'Rechts', 'Hoch', 'Runter']) expect(screen.getByRole('button', { name: w })).toBeTruthy();
    for (const w of PAN) expect(screen.queryByRole('button', { name: w })).toBeNull();
  });
});

// ---------- A11Y-P2-14 OtpInput autofill hint ----------
describe('A11Y-P2-14 OtpInput: the web gets the one-time-code autofill token; phones keep theirs', () => {
  const otp = (os: string, extra: Record<string, unknown> = {}) =>
    render(<P os={os}><OtpInput label="Code" value="" onChange={noop} testID="otp" {...extra} /></P>);
  it('A11Y-P2-14 web: default autoComplete is one-time-code (sms-otp is not an HTML token)', () => {
    otp('web');
    expect(screen.getByTestId('otp').props.autoComplete).toBe('one-time-code');
  });
  it.each(['ios', 'android'])('A11Y-P2-14 %s: default stays sms-otp with textContentType oneTimeCode', (os) => {
    otp(os);
    expect(screen.getByTestId('otp').props.autoComplete).toBe('sms-otp');
    expect(screen.getByTestId('otp').props.textContentType).toBe('oneTimeCode');
  });
  it('A11Y-P2-14 web: a hint the caller passes is kept', () => {
    otp('web', { autoComplete: 'off' });
    expect(screen.getByTestId('otp').props.autoComplete).toBe('off');
  });
});

// ---------- A11Y-P2-15 SensitiveField autofill hint ----------
describe('A11Y-P2-15 SensitiveField: kind password gets current-password on the web; phones keep theirs', () => {
  const field = (os: string, kind: 'password' | 'code' | 'private', extra: Record<string, unknown> = {}) =>
    render(<P os={os}><SensitiveField kind={kind} label="Thing" value="" onChangeText={noop} {...extra} /></P>);
  const input = () => screen.getByLabelText('Thing');
  it('A11Y-P2-15 web, password: autoComplete is current-password (password is not an HTML token)', () => {
    field('web', 'password');
    expect(input().props.autoComplete).toBe('current-password');
  });
  it('A11Y-P2-15 web, password: a caller new-password is kept, and a caller off still falls back to current-password', () => {
    const a = field('web', 'password', { autoComplete: 'new-password' });
    expect(input().props.autoComplete).toBe('new-password');
    a.unmount();
    field('web', 'password', { autoComplete: 'off' });
    expect(input().props.autoComplete).toBe('current-password');
  });
  it.each(['ios', 'android'])('A11Y-P2-15 %s, password: stays password with textContentType password', (os) => {
    field(os, 'password');
    expect(input().props.autoComplete).toBe('password');
    expect(input().props.textContentType).toBe('password');
  });
  it('A11Y-P2-15 web, code and private: already valid web tokens (one-time-code, off), unchanged', () => {
    const a = field('web', 'code');
    expect(input().props.autoComplete).toBe('one-time-code');
    a.unmount();
    field('web', 'private');
    expect(input().props.autoComplete).toBe('off');
  });
});
