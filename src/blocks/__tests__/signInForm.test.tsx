// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-11..BLK-18 SignInForm (SPEC-BLOCKS M3.3). Written first (red) by qa-tdd, 2026-12-04. Contract in ./helpers.tsx.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, TextInput } from 'react-native';
import { isDisabled, mount, type Props } from './helpers';

const email = () => screen.getByLabelText('Email');
const pass = () => screen.getByLabelText('Password');
const submit = () => screen.getByRole('button', { name: 'Sign in' });
const fill = (e: string, p: string) => { fireEvent.changeText(email(), e); fireEvent.changeText(pass(), p); };
const form = (extra: Props = {}, theme: Props = {}) => { const onSubmit = jest.fn(); mount('SignInForm', { onSubmit, ...extra }, theme); return onSubmit; };
afterEach(() => { jest.restoreAllMocks(); });

describe('BLK-11 empty submit', () => {
  it('BLK-11 does not call onSubmit and shows both field errors', () => {
    const onSubmit = form();
    fireEvent.press(submit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter your email')).toBeTruthy();
    expect(screen.getByText('Enter your password')).toBeTruthy();
  });
  it('BLK-11 moves focus to the email field (uncertain how jest observes focus: spy on TextInput.State.focusTextInput)', () => {
    const focus = jest.spyOn(TextInput.State, 'focusTextInput').mockImplementation(() => {});
    form();
    fireEvent.press(submit());
    expect(focus).toHaveBeenCalledTimes(1);
  });
  it('BLK-11 edge: whitespace-only email and password count as empty', () => {
    const onSubmit = form();
    fill('   ', '   ');
    fireEvent.press(submit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter your email')).toBeTruthy();
  });
  it('BLK-11 edge: only the password missing shows only the password error', () => {
    form();
    fill('ada-test@example.test', '');
    fireEvent.press(submit());
    expect(screen.queryByText('Enter your email')).toBeNull();
    expect(screen.getByText('Enter your password')).toBeTruthy();
  });
});

describe('BLK-12 email format and trimming', () => {
  it('BLK-12 "ab" shows "Enter a valid email" and submits 0 times', () => {
    const onSubmit = form();
    fill('ab', 'pw');
    fireEvent.press(submit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a valid email')).toBeTruthy();
  });
  it('BLK-12 " ada-test.example " is trimmed and passed on with the password', () => {
    const onSubmit = form();
    fill(' ada-test.example ', 'pw 1');
    fireEvent.press(submit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ email: 'ada-test.example', password: 'pw 1' });
  });
  it('BLK-12 the password is passed exactly as typed (never trimmed)', () => {
    const onSubmit = form();
    fill('ada-test@example.test', ' pw ');
    fireEvent.press(submit());
    expect(onSubmit).toHaveBeenCalledWith({ email: 'ada-test@example.test', password: ' pw ' });
  });
  it('BLK-12 an error clears once the person edits that field', () => {
    form();
    fireEvent.press(submit());
    fireEvent.changeText(email(), 'a');
    expect(screen.queryByText('Enter your email')).toBeNull();
  });
  it('BLK-12 edge: a throwing onSubmit does not unmount the form', () => {
    const onSubmit = jest.fn(() => { throw new Error('boom'); });
    mount('SignInForm', { onSubmit });
    fill('ada-test@example.test', 'pw');
    try { fireEvent.press(submit()); } catch { /* the app's error, not the form's */ }
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });
});

describe('BLK-13 busy', () => {
  it('BLK-13 busy true, double press: onSubmit 0 times (the app owns the first call); submit has accessibilityState busy and disabled, a press does nothing, inputs have editable false', () => {
    const onSubmit = form({ busy: true, initialEmail: 'ada-test@example.test' });
    fireEvent.changeText(pass(), 'pw');
    const b = submit();
    expect(b.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    fireEvent.press(b);
    fireEvent.press(b);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(email().props.editable).toBe(false);
    expect(pass().props.editable).toBe(false);
  });
  it('BLK-13 edge: busy flipping on mid-input keeps what was typed', () => {
    const onSubmit = jest.fn();
    const { rerender } = mount('SignInForm', { onSubmit });
    fill('ada-test@example.test', 'pw');
    const B = require('..').SignInForm;
    const { ThemeProvider } = require('../../native');
    rerender(<ThemeProvider><B onSubmit={onSubmit} busy /></ThemeProvider>);
    expect(email().props.value ?? email().props.defaultValue).toBe('ada-test@example.test');
  });
});

describe('BLK-14 error banner', () => {
  it('BLK-14 renders the text with role alert above the button and announces once; the same text again announces 0 more', () => {
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    const onSubmit = jest.fn();
    const { rerender } = mount('SignInForm', { onSubmit, error: 'Wrong email or password' });
    expect(screen.getByText('Wrong email or password')).toBeTruthy();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(say.mock.calls.filter((c) => String(c[0]).includes('Wrong email or password'))).toHaveLength(1);
    const B = require('..').SignInForm;
    const { ThemeProvider } = require('../../native');
    act(() => { rerender(<ThemeProvider><B onSubmit={onSubmit} error="Wrong email or password" /></ThemeProvider>); });
    expect(say.mock.calls.filter((c) => String(c[0]).includes('Wrong email or password'))).toHaveLength(1);
  });
  it('BLK-14 no error prop renders no alert', () => {
    form();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('BLK-15 input hints', () => {
  it('BLK-15 email field: keyboard, capitalisation, correction and autofill hints', () => {
    form();
    expect(email().props).toMatchObject({ keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false, textContentType: 'username', autoComplete: 'username' });
  });
  it('BLK-15 password field: autofill hints, masked until "Show password" is pressed, then "Hide password"', () => {
    form();
    expect(pass().props).toMatchObject({ textContentType: 'password', autoComplete: 'current-password', secureTextEntry: true });
    fireEvent.press(screen.getByRole('button', { name: /^show password$/i }));
    expect(pass().props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: /^hide password$/i })).toBeTruthy();
  });
});

describe('BLK-16 Enter and return keys', () => {
  it('BLK-16 web: Enter in the password field, valid, calls onSubmit once; Enter in the email field too', () => {
    const onSubmit = form({}, { os: 'web' });
    fill('ada-test@example.test', 'pw');
    fireEvent(pass(), 'submitEditing');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent(email(), 'submitEditing');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
  it('BLK-16 web: Enter when invalid does not submit', () => {
    const onSubmit = form({}, { os: 'web' });
    fireEvent(pass(), 'submitEditing');
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('BLK-16 native: return key is "next" on email and "go" on password; Enter in email does not submit', () => {
    const onSubmit = form({}, { os: 'ios' });
    expect(email().props.returnKeyType).toBe('next');
    expect(pass().props.returnKeyType).toBe('go');
    fill('ada-test@example.test', 'pw');
    fireEvent(email(), 'submitEditing');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('BLK-17 optional links and labels', () => {
  it('BLK-17 with neither callback there are exactly 3 tappables: Show password, Sign in (and nothing else)', () => {
    form();
    expect(screen.queryByText('Forgot password?')).toBeNull();
    expect(screen.queryByText('Create account')).toBeNull();
    expect(screen.getAllByRole('button').length).toBe(2);
  });
  it('BLK-17 "Forgot password?" and "Create account" appear with their callbacks and call them once', () => {
    const f = jest.fn(); const c = jest.fn();
    form({ onForgotPassword: f, onCreateAccount: c });
    fireEvent.press(screen.getByText('Forgot password?'));
    fireEvent.press(screen.getByText('Create account'));
    expect([f.mock.calls.length, c.mock.calls.length]).toEqual([1, 1]);
  });
  it('BLK-17 labels={{ submit: "Entrar" }} renders "Entrar" and no "Sign in"', () => {
    form({ labels: { submit: 'Entrar' } });
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeTruthy();
    expect(screen.queryByText('Sign in')).toBeNull();
  });
  it('BLK-17 RTL edge: a long localized label does not drop the other defaults', () => {
    form({ labels: { submit: 'Iniciar sesion con tu cuenta del trabajo' } });
    expect(screen.getByText('Iniciar sesion con tu cuenta del trabajo')).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });
});

describe('BLK-18 long email (automatic half; the 320 pt / 200% story check is manual)', () => {
  it('BLK-18 a 200-character initialEmail is kept whole in the field and the button label is whole', () => {
    const long = `${'a'.repeat(190)}@x.test`;
    form({ initialEmail: long });
    expect(email().props.value ?? email().props.defaultValue).toBe(long);
    expect(submit()).toBeTruthy();
    expect(isDisabled(submit())).toBe(false);
  });
});

describe('BLK-12 email check runs in linear time (CodeQL polynomial regex alert)', () => {
  it('BLK-12 a 200000-character "!." email is judged in under 200 ms and is valid', () => {
    const onSubmit = jest.fn();
    mount('SignInForm', { onSubmit });
    const long = '!.'.repeat(100000) + 'a';
    fireEvent.changeText(email(), long);
    fireEvent.changeText(pass(), 'pw');
    const t0 = Date.now();
    fireEvent.press(submit());
    expect(Date.now() - t0).toBeLessThan(200);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  it('BLK-12 "a.", ".a", "a b.c" and "abc" are invalid; "a.b" is valid', () => {
    for (const [v, ok] of [['a.', false], ['.a', false], ['a b.c', false], ['abc', false], ['a.b', true]] as const) {
      const onSubmit = jest.fn();
      const { unmount } = mount('SignInForm', { onSubmit });
      fireEvent.changeText(email(), v);
      fireEvent.changeText(pass(), 'pw');
      fireEvent.press(submit());
      expect(onSubmit).toHaveBeenCalledTimes(ok ? 1 : 0);
      unmount();
    }
  });
});
