// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK test helpers (SPEC-BLOCKS). Written first (red) by qa-tdd, 2026-12-04. Not a test file.
//
// ===== CONTRACT for the engineer (props the spec leaves open; the tests pin these, change a name only with qa-tdd) =====
// SignInForm({ onSubmit({email,password}), busy?, error?, initialEmail?, onForgotPassword?, onCreateAccount?, labels? })
//   labels keys: email, password, submit, forgot, create, showPassword, hidePassword. Defaults: "Email", "Password", "Sign in",
//   "Forgot password?", "Create account", "Show password", "Hide password". Required-field words: "Enter your email", "Enter your password",
//   "Enter a valid email".
// VerifyCode({ length=6, onSubmit(code), onResend(), onChange?(code), resendSeconds=30, now?: () => number (ms), error?, busy?, labels? })
//   uncontrolled digits (the block owns them). Buttons "Verify" and "Resend code" ("Resend code in N s" while cooling down).
// UserMenu({ name, email, items: MenuItem[], onSignOut, labels?, defaultOpen? }) wraps kit Menu; "Sign out" is the last item, tone danger.
// SettingsList({ sections: { title, rows }[], footerAction? }) rows: { kind:'link'|'toggle'|'value', label, onPress | value+onValueChange | value, disabled? }
//   footerAction: { label, onPress? , confirm?: { title, body, cancel, confirm }, onConfirm? }
/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen, type RenderResult } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '../../native';

export type Props = Record<string, any>;
export const BLOCK_NAMES = ['SignInForm', 'VerifyCode', 'UserMenu', 'SettingsList'] as const;
export type BlockName = (typeof BLOCK_NAMES)[number];
/** Loaded at call time so a missing src/blocks makes each test fail on its own ("Cannot find module"), not the whole suite at once. */
export const block = (n: BlockName): React.ComponentType<Props> => (require('..') as Record<string, React.ComponentType<Props>>)[n]!;

const P = ThemeProvider as unknown as React.ComponentType<Props>;
export const mount = (n: BlockName, props: Props, theme: Props = {}): RenderResult => {
  const B = block(n);
  return render(<P {...theme}><B {...props} /></P>);
};
export const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, any>;
export const isDisabled = (n: { props: Props }): boolean => n.props.disabled === true || n.props.accessibilityState?.disabled === true || n.props['aria-disabled'] === true;
export const otp = () => screen.root.findAll((n) => typeof n.type === 'string' && n.props.autoComplete === 'one-time-code')[0]!;

/** Sample props that show each block with something in it, used by the 40-set matrix. */
export const SAMPLE: Record<BlockName, Props> = {
  SignInForm: { onSubmit: () => {}, error: 'Wrong email or password', onForgotPassword: () => {}, onCreateAccount: () => {}, initialEmail: 'ada-test@example.test' },
  VerifyCode: { onSubmit: () => {}, onResend: () => {}, error: 'That code is not right', now: () => 0 },
  UserMenu: { name: 'Ada Test', email: 'ada-test@example.test', items: [{ label: 'Profile', onPress: () => {} }], onSignOut: () => {}, defaultOpen: true },
  SettingsList: {
    sections: [{ title: 'General', rows: [{ kind: 'link', label: 'Account', onPress: () => {} }, { kind: 'toggle', label: 'Alerts', value: true, onValueChange: () => {} }, { kind: 'value', label: 'Language', value: 'English' }] }],
    footerAction: { label: 'Sign out', onPress: () => {} },
  },
};
