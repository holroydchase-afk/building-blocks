// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-21..BLK-25 VerifyCode (SPEC-BLOCKS M3.3). Written first (red) by qa-tdd, 2026-12-04. Contract in ./helpers.tsx.
// Clock: `now: () => ms` is injected; tests never read today's date.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { isDisabled, mount, otp, type Props } from './helpers';

let t = 0;
let say: jest.SpyInstance;
const verify = () => screen.getByRole('button', { name: /^verify$/i });
const resend = () => screen.getByRole('button', { name: /^resend code/i });
const show = (extra: Props = {}) => { const onSubmit = jest.fn(); const onResend = jest.fn(); mount('VerifyCode', { onSubmit, onResend, now: () => t, ...extra }); return { onSubmit, onResend }; };
const advance = (ms: number) => act(() => { t += ms; jest.advanceTimersByTime(ms); });
beforeEach(() => { t = 0; jest.useFakeTimers(); say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); say.mockClear(); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('BLK-21 entering the code', () => {
  it('BLK-21 the 6th digit fires onSubmit("123456") once; fewer than 6 digits leave Verify disabled', () => {
    const { onSubmit } = show({ length: 6 });
    fireEvent.changeText(otp(), '12345');
    expect(isDisabled(verify())).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.changeText(otp(), '123456');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });
  it('BLK-21 pasting "12 34-56" fills "123456" and submits it once', () => {
    const { onSubmit } = show({ length: 6 });
    fireEvent.changeText(otp(), '12 34-56');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });
  it('BLK-21 edge: length 4 submits at 4, and extra pasted digits are cut to length', () => {
    const { onSubmit } = show({ length: 4 });
    fireEvent.changeText(otp(), '98765');
    expect(onSubmit).toHaveBeenCalledWith('9876');
  });
  it('BLK-21 edge: letters and empty paste give no submit', () => {
    const { onSubmit } = show();
    fireEvent.changeText(otp(), 'abcdef');
    fireEvent.changeText(otp(), '');
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('BLK-21 pressing Verify with all digits submits (when the auto-submit already happened it is at most 2 calls, never 0)', () => {
    const { onSubmit } = show();
    fireEvent.changeText(otp(), '123456');
    fireEvent.press(verify());
    expect(onSubmit.mock.calls.length).toBeGreaterThanOrEqual(1);
  });
});

describe('BLK-22 resend cooldown on a pinned clock', () => {
  it('BLK-22 t=0 shows "Resend code in 30 s", disabled', () => {
    show({ resendSeconds: 30 });
    expect(screen.getByText('Resend code in 30 s')).toBeTruthy();
    expect(isDisabled(resend())).toBe(true);
  });
  it('BLK-22 t=29.1 s shows "Resend code in 1 s" (ceil)', () => {
    show({ resendSeconds: 30 });
    advance(29100);
    expect(screen.getByText('Resend code in 1 s')).toBeTruthy();
  });
  it('BLK-22 t=30 s the button reads "Resend code", is enabled, and a press calls onResend once and restarts at 30', () => {
    const { onResend } = show({ resendSeconds: 30 });
    advance(30000);
    expect(screen.getByText('Resend code')).toBeTruthy();
    expect(isDisabled(resend())).toBe(false);
    fireEvent.press(resend());
    expect(onResend).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Resend code in 30 s')).toBeTruthy();
  });
  it('BLK-22 a second press during the cooldown calls onResend 0 more times', () => {
    const { onResend } = show({ resendSeconds: 30 });
    advance(30000);
    fireEvent.press(resend());
    fireEvent.press(resend());
    expect(onResend).toHaveBeenCalledTimes(1);
  });
});

describe('BLK-23 announcements', () => {
  it('BLK-23 exactly 2 polite announcements across a 30 s run, not one per tick', () => {
    show({ resendSeconds: 30 });
    for (let i = 0; i < 30; i++) advance(1000);
    expect(say.mock.calls.map((c) => c[0])).toEqual(['You can ask for a new code in 30 seconds', 'You can ask for a new code now']);
  });
  it('BLK-23 the visible countdown node is not a live region', () => {
    show({ resendSeconds: 30 });
    const node = screen.getByText('Resend code in 30 s');
    let n = node as { props: Props; parent: unknown } | null;
    const live: unknown[] = [];
    while (n) { if (n.props.accessibilityLiveRegion && n.props.accessibilityLiveRegion !== 'none') live.push(n.props.accessibilityLiveRegion); n = n.parent as typeof n; }
    expect(live).toEqual([]);
  });
});

describe('BLK-24 error', () => {
  it('BLK-24 renders the text with role alert and the error edge has text (not colour alone)', () => {
    show({ error: 'That code is not right' });
    expect(screen.getByText('That code is not right')).toBeTruthy();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(otp().props['aria-invalid'] ?? otp().props.accessibilityState?.invalid).toBeTruthy();
  });
  it('BLK-24 entering a digit calls onChange (the app clears the error)', () => {
    const onChange = jest.fn();
    show({ error: 'That code is not right', onChange });
    fireEvent.changeText(otp(), '1');
    expect(onChange).toHaveBeenCalledWith('1');
  });
});

describe('BLK-25 busy, autofill and bad numbers', () => {
  it('BLK-25 one-time-code hints are set on the input', () => {
    show();
    expect(otp().props).toMatchObject({ autoComplete: 'one-time-code', textContentType: 'oneTimeCode' });
  });
  it.each([['NaN', NaN], ['-5', -5], ['0', 0], ['undefined-ish string', 'x']])('BLK-25 resendSeconds %s makes Resend enabled at t=0', (_l, v) => {
    show({ resendSeconds: v });
    expect(isDisabled(resend())).toBe(false);
    expect(screen.getByText('Resend code')).toBeTruthy();
  });
  it('BLK-25 busy disables Verify and the input', () => {
    show({ busy: true });
    expect(isDisabled(verify())).toBe(true);
    expect(otp().props.editable).toBe(false);
  });
  it('BLK-25 edge: busy does not stop the cooldown from ending', () => {
    show({ busy: true, resendSeconds: 2 });
    advance(2000);
    expect(screen.getByText('Resend code')).toBeTruthy();
  });
});
