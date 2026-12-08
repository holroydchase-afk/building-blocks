// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-21..BLK-25 VerifyCode: a one-time code (boxes, paste, autofill), a Verify button and a Resend button with a cooldown.
// It owns no sending: it calls `onSubmit(code)` and `onResend()`. The clock is injectable (`now`) so tests pin time.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Button, OtpInput, SPACE, useTheme } from '../native';

export interface VerifyCodeLabels {
  /** The field's name, said before "6 digits". */
  code?: string;
  verify?: string;
  resend?: string;
  /** The words while cooling down; gets the whole seconds left. */
  resendIn?: (seconds: number) => string;
  /** Said once when a cooldown starts; gets the cooldown's whole seconds. */
  cooldownStarted?: (seconds: number) => string;
  /** Said once when the cooldown ends. */
  cooldownEnded?: string;
}

export interface VerifyCodeProps {
  /** How many digits. Default 6. */
  length?: number;
  /** Called with the digits when the last one is entered, and when Verify is pressed with a full code. */
  onSubmit: (code: string) => void;
  /** Called when Resend is pressed after the cooldown. The cooldown starts again. */
  onResend: () => void;
  /** Called with the digits on every edit, so the app can clear its error. */
  onChange?: (code: string) => void;
  /** Seconds before Resend can be pressed. Default 30. Zero, negative or not a number means no wait. */
  resendSeconds?: number;
  /** The clock in milliseconds. Default Date.now. */
  now?: () => number;
  error?: string;
  /** The app is checking the code: Verify and the boxes are off. */
  busy?: boolean;
  labels?: VerifyCodeLabels;
  testID?: string;
}

const MS = 1000;
const WORDS: Required<VerifyCodeLabels> = {
  code: 'Code',
  verify: 'Verify',
  resend: 'Resend code',
  resendIn: (n) => `Resend code in ${n} s`,
  cooldownStarted: (n) => `You can ask for a new code in ${n} ${n === 1 ? 'second' : 'seconds'}`,
  cooldownEnded: 'You can ask for a new code now',
};

/** A tabular digit is about this share of the font size wide; the slot reserves one per digit of the longest count. */
const DIGIT_EM = 0.62;

const wholeSeconds = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.ceil(v) : 0);

export function VerifyCode({ length = 6, onSubmit, onResend, onChange, resendSeconds = 30, now = Date.now, error, busy = false, labels, testID }: VerifyCodeProps) {
  const words = { ...WORDS, ...labels };
  const count = Math.max(1, Math.floor(length) || 1);
  const wait = wholeSeconds(resendSeconds);
  const [code, setCode] = useState('');
  // When the current cooldown ends, on the injected clock. `tick` only makes the screen redraw.
  const [endsAt, setEndsAt] = useState(() => now() + wait * MS);
  const [, setTick] = useState(0);
  const left = Math.max(0, Math.ceil((endsAt - now()) / MS));

  // Redraw once a second while cooling down; say it once at the start and once at the end, never per tick.
  useEffect(() => {
    if (wait <= 0) return undefined;
    AccessibilityInfo.announceForAccessibility(words.cooldownStarted(wait));
    let live = true;
    const id = setInterval(() => {
      if (!live) return;
      setTick((n) => n + 1);
      if (now() >= endsAt) {
        clearInterval(id);
        AccessibilityInfo.announceForAccessibility(words.cooldownEnded);
      }
    }, MS);
    return () => { live = false; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new cooldown (endsAt) is the only trigger; the words are announced as they were then
  }, [endsAt]);

  const change = (next: string) => {
    setCode(next);
    onChange?.(next);
  };
  const resend = () => {
    if (left > 0 || busy) return;
    onResend();
    setEndsAt(now() + wait * MS);
  };
  const full = code.length === count;

  // B1 (SITE-23): while cooling down, the seconds sit in their own tabular-nums Text inside a slot as wide as the longest
  // count, so 10 -> 9 does not pull the words after it in. The words come from `resendIn` and are split around the number;
  // when a custom label has no digits, it is shown whole. The accessible name is still the whole sentence.
  const { c, text: type } = useTheme();
  const { fontScale } = useWindowDimensions();
  const counting = left > 0 ? words.resendIn(left) : null;
  const at = counting === null ? -1 : counting.indexOf(String(left));
  let resendWords: React.ReactNode = undefined;
  if (counting !== null && at !== -1) {
    const font = [type('headline'), styles.center, { color: c.muted }];
    const size = (StyleSheet.flatten(type('headline'))?.fontSize ?? 17) * fontScale;
    const slot = { minWidth: Math.ceil(String(wait).length * size * DIGIT_EM) };
    resendWords = (
      <Text style={font}>
        <Text style={font}>{counting.slice(0, at)}</Text>
        <View style={[styles.slot, slot]}>
          <Text style={[font, styles.digits]}>{String(left)}</Text>
        </View>
        <Text style={font}>{counting.slice(at + String(left).length)}</Text>
      </Text>
    );
  }

  return (
    <View testID={testID} style={styles.form}>
      <OtpInput label={words.code} length={count} value={code} onChange={change} onComplete={onSubmit} error={error} disabled={busy} autoComplete="one-time-code" />
      <Button label={words.verify} onPress={() => { if (full) onSubmit(code); }} disabled={!full || busy} busy={busy} />
      <Button variant="quiet" label={counting ?? words.resend} text={resendWords} onPress={resend} disabled={left > 0 || busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { alignSelf: 'stretch', gap: SPACE.md },
  center: { textAlign: 'center' },
  slot: { alignItems: 'center' },
  digits: { fontVariant: ['tabular-nums'] },
});
