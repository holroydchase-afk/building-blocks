// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-7 SensitiveField (docs/product/SPEC-PRIVACY-LAYER.md piece 5). Written first (red) by qa-tdd, 2026-12-08.
//
// ===== CONTRACT for the engineer =====
// SensitiveField(Field props & { kind: 'password' | 'code' | 'private' }) in src/native/components/SensitiveField.tsx, exported from
//   src/native/index.ts. Renders Field (reuse it; no new input styling) so label, error alert, 44 pt target and scaling come for free.
//   password: secureTextEntry true, autoCorrect false, spellCheck false, autoCapitalize 'none', autoComplete 'password' or 'new-password',
//             textContentType 'password' or 'newPassword'. Password-manager autofill stays ON.
//   code:     autoCorrect false, spellCheck false, autoCapitalize 'none', autoComplete 'one-time-code' (or 'sms-otp'),
//             textContentType 'oneTimeCode'. Autofill stays ON.
//   private:  a non-credential. autoComplete 'off', importantForAutofill 'no', autoCorrect false, spellCheck false (ASSUMED: the spec
//             says "autocorrect, spellcheck and logging off" for the component, so private keeps them off too). Not secureTextEntry.
//   Callers cannot weaken it: caller props that turn autoCorrect or spellCheck back on are overridden (ASSUMED, flagged QA-R1).
//   Never calls console.* and never puts the value in console output or any accessibility prop.
// MASVS cited: MASVS-STORAGE-2 / MASVS-PRIVACY-1 (keyboard caches and logs must not learn the value).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { SensitiveField, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
// Built at run time so no secret-shaped literal sits in the repo.
const SECRET = ['hunter', '2', 'correct-horse'].join('-');
const CODE = ['48', '2913'].join('');
type Kind = 'password' | 'code' | 'private';
const mount = (kind: Kind, extra: Record<string, unknown> = {}) => render(<P><SensitiveField kind={kind} label="Thing" value="" onChangeText={() => {}} {...extra} /></P>);
const input = () => screen.getByLabelText('Thing');
afterEach(() => { jest.restoreAllMocks(); });

describe('PRV-7 SensitiveField exists and is exported from /native', () => {
  it('is a component', () => { expect(typeof SensitiveField).toBe('function'); });
});

describe.each(['password', 'code'] as Kind[])('PRV-7 kind %s: keyboard learns nothing', (kind) => {
  it('turns off autocorrect, spellcheck and auto-capitalise', () => {
    mount(kind);
    expect(input().props.autoCorrect).toBe(false);
    expect(input().props.spellCheck).toBe(false);
    expect(input().props.autoCapitalize).toBe('none');
  });
  it('keeps password-manager / OTP autofill on (never off, never importantForAutofill no)', () => {
    mount(kind);
    expect(input().props.autoComplete).not.toBe('off');
    expect(input().props.autoComplete).toBeTruthy();
    expect(input().props.importantForAutofill).not.toBe('no');
    expect(input().props.importantForAutofill).not.toBe('noExcludeDescendants');
    expect(input().props.textContentType).toBeTruthy();
    expect(input().props.textContentType).not.toBe('none');
  });
  it('overrides a caller that turns autocorrect or spellcheck back on', () => {
    mount(kind, { autoCorrect: true, spellCheck: true, autoCapitalize: 'sentences' });
    expect(input().props.autoCorrect).toBe(false);
    expect(input().props.spellCheck).toBe(false);
    expect(input().props.autoCapitalize).toBe('none');
  });
});

describe('PRV-7 kind password', () => {
  it('masks the text and uses a password autofill hint', () => {
    mount('password');
    expect(input().props.secureTextEntry).toBe(true);
    expect(['password', 'new-password']).toContain(input().props.autoComplete);
    expect(['password', 'newPassword']).toContain(input().props.textContentType);
  });
  it('lets the caller pick new-password for a sign-up form', () => {
    mount('password', { autoComplete: 'new-password', textContentType: 'newPassword' });
    expect(input().props.autoComplete).toBe('new-password');
    expect(input().props.textContentType).toBe('newPassword');
  });
});

describe('PRV-7 kind code', () => {
  it('uses the one-time-code hints and is not forced secure', () => {
    mount('code');
    expect(['one-time-code', 'sms-otp']).toContain(input().props.autoComplete);
    expect(input().props.textContentType).toBe('oneTimeCode');
  });
});

describe('PRV-7 kind private (non-credential): autofill off', () => {
  it('turns autofill off and keeps the keyboard quiet', () => {
    mount('private');
    expect(input().props.autoComplete).toBe('off');
    expect(input().props.importantForAutofill).toBe('no');
    expect(input().props.autoCorrect).toBe(false);
    expect(input().props.spellCheck).toBe(false);
    expect(input().props.secureTextEntry).not.toBe(true);
  });
});

describe('PRV-7 no unknown or missing kind weakens the field', () => {
  it('an unexpected kind at run time still fails closed (autocorrect and spellcheck off)', () => {
    render(<P><SensitiveField kind={'bogus' as unknown as Kind} label="Thing" value="" onChangeText={() => {}} /></P>);
    expect(input().props.autoCorrect).toBe(false);
    expect(input().props.spellCheck).toBe(false);
  });
});

describe.each(['password', 'code', 'private'] as Kind[])('PRV-7 kind %s: Field behaviour is kept', (kind) => {
  it('passes value and onChangeText through', () => {
    const onChangeText = jest.fn();
    render(<P><SensitiveField kind={kind} label="Thing" value="abc" onChangeText={onChangeText} /></P>);
    expect(input().props.value).toBe('abc');
    fireEvent.changeText(input(), 'abcd');
    expect(onChangeText).toHaveBeenCalledWith('abcd');
  });
  it('shows the error as an alert and marks the input invalid; no error means no alert', () => {
    const { rerender } = render(<P><SensitiveField kind={kind} label="Thing" value="" onChangeText={() => {}} /></P>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input().props['aria-invalid']).toBe(false);
    rerender(<P><SensitiveField kind={kind} label="Thing" error="Too short" value="" onChangeText={() => {}} /></P>);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Too short')).toBeTruthy();
    expect(input().props['aria-invalid']).toBe(true);
  });
  it('is at least 44 pt tall', () => {
    mount(kind);
    expect(flat(input().props.style).minHeight ?? 0).toBeGreaterThanOrEqual(44);
  });
  it('does not put the value in any accessibility prop', () => {
    render(<P><SensitiveField kind={kind} label="Thing" value={SECRET} onChangeText={() => {}} /></P>);
    const p = input().props;
    for (const k of ['accessibilityLabel', 'accessibilityHint', 'accessibilityValue', 'aria-label', 'aria-valuetext', 'testID', 'nativeID']) {
      expect(JSON.stringify(p[k] ?? '')).not.toContain(SECRET);
    }
  });
});

describe.each(['password', 'code', 'private'] as Kind[])('PRV-7 kind %s: the value never reaches the console', (kind) => {
  it('while typing, and while an error is showing', () => {
    const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    const Harness = () => {
      const [v, setV] = React.useState('');
      return <P><SensitiveField kind={kind} label="Thing" value={v} onChangeText={setV} error={v.length > 3 ? 'Not accepted' : undefined} /></P>;
    };
    render(<Harness />);
    for (const t of [CODE.slice(0, 2), CODE, SECRET]) fireEvent.changeText(input(), t);
    fireEvent(input(), 'focus');
    fireEvent(input(), 'blur');
    expect(screen.getByText('Not accepted')).toBeTruthy();
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls.map((c) => c.map(String))));
    expect(logged).not.toContain(SECRET);
    expect(logged).not.toContain(CODE);
  });
});

eachTheme('PRV-7 SensitiveField password: label, error, scaling and 44 pt targets in every theme and mode', () => <SensitiveField kind="password" label="Password" error="Too short" value="" onChangeText={() => {}} />, (tree) => {
  expect(tree.getByText('Password')).toBeTruthy();
  expect(tree.getByRole('alert')).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, 44);
});
