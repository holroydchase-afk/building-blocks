// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-11..BLK-18 SignInForm: email and password with the checks, hints and words a sign-in screen needs. It owns no auth: it
// validates, trims the email and hands { email, password } to `onSubmit`. The app decides what happens next.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, TextInput, View } from 'react-native';
import { Banner, Button, Field, Link, PasswordField, SPACE, useTheme } from '../native';

export interface SignInFormLabels {
  email?: string;
  password?: string;
  submit?: string;
  forgot?: string;
  create?: string;
  /** The word on the password toggle while the text is hidden. The spoken name is this word plus the password label. */
  showPassword?: string;
  /** The word on the password toggle while the text is shown. */
  hidePassword?: string;
  emailRequired?: string;
  emailInvalid?: string;
  passwordRequired?: string;
  /** The small word above the error message in the banner. Default "Couldn't sign in". */
  errorTitle?: string;
}

export interface SignInFormProps {
  /** Called with the trimmed email and the password exactly as typed, only when both are filled in and the email looks valid. */
  onSubmit: (credentials: { email: string; password: string }) => void;
  /** The app is working: the button shows a spinner and says busy, and the fields cannot be edited. */
  busy?: boolean;
  /** A message from the app ("Wrong email or password"). Shown in a banner above the button and announced once per new text. */
  error?: string;
  initialEmail?: string;
  /** Shows a "Forgot password?" link. */
  onForgotPassword?: () => void;
  /** Shows a secondary "Create account" button. */
  onCreateAccount?: () => void;
  labels?: SignInFormLabels;
  testID?: string;
}

const WORDS: Required<SignInFormLabels> = {
  email: 'Email',
  password: 'Password',
  submit: 'Sign in',
  forgot: 'Forgot password?',
  create: 'Create account',
  showPassword: 'Show',
  hidePassword: 'Hide',
  emailRequired: 'Enter your email',
  emailInvalid: 'Enter a valid email',
  passwordRequired: 'Enter your password',
  errorTitle: "Couldn't sign in",
};

/** Something, a dot, something, and no spaces: a hint that catches "ab", not a promise the address exists. */
// Linear time on purpose (CodeQL): no whitespace, and a dot with at least one character on each side.
const looksLikeEmail = (v: string): boolean => !/\s/.test(v) && v.indexOf('.', 1) > 0 && v.lastIndexOf('.') < v.length - 1 && v.indexOf('.', 1) <= v.length - 2;

/** A phone's TextInput ref can focus itself; the type does not say so. */
const focus = (input: TextInput | null) => (input as { focus?: () => void } | null)?.focus?.();

export function SignInForm({ onSubmit, busy = false, error, initialEmail = '', onForgotPassword, onCreateAccount, labels, testID }: SignInFormProps) {
  const { os } = useTheme();
  const words = { ...WORDS, ...labels };
  const web = os === 'web';
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  // One announcement per new message; the same text again says nothing.
  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error);
  }, [error]);

  const submit = () => {
    if (busy) return;
    const trimmed = email.trim();
    const nextEmail = !trimmed ? words.emailRequired : !looksLikeEmail(trimmed) ? words.emailInvalid : undefined;
    const nextPassword = !password.trim() ? words.passwordRequired : undefined;
    setEmailError(nextEmail);
    setPasswordError(nextPassword);
    if (nextEmail || nextPassword) {
      if (nextEmail) TextInput.State.focusTextInput((emailRef.current ?? undefined) as never);
      else focus(passwordRef.current);
      return;
    }
    onSubmit({ email: trimmed, password });
  };

  // `ref` is an ordinary prop in React 19; Field passes it on to its TextInput.
  const emailRefProp = { ref: emailRef } as object;
  const passwordRefProp = { ref: passwordRef } as object;

  return (
    <View testID={testID} style={styles.form}>
      <Field
        {...emailRefProp}
        label={words.email}
        edge
        value={email}
        onChangeText={(t) => { setEmail(t); setEmailError(undefined); }}
        error={emailError}
        disabled={busy}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        autoComplete="username"
        returnKeyType={web ? 'go' : 'next'}
        onSubmitEditing={() => { if (web) submit(); else focus(passwordRef.current); }}
      />
      <PasswordField
        {...passwordRefProp}
        label={words.password}
        edge
        showLabel={words.showPassword}
        hideLabel={words.hidePassword}
        value={password}
        onChangeText={(t) => { setPassword(t); setPasswordError(undefined); }}
        error={passwordError}
        disabled={busy}
        textContentType="password"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {onForgotPassword ? <Link onPress={onForgotPassword}>{words.forgot}</Link> : null}
      {error ? <Banner tone="danger" toneLabel={words.errorTitle} text={error} /> : null}
      <Button label={words.submit} onPress={submit} busy={busy} disabled={busy} />
      {onCreateAccount ? <Button variant="secondary" label={words.create} onPress={onCreateAccount} disabled={busy} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { alignSelf: 'stretch', gap: SPACE.md },
});
