// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-20 OTP input: ONE real text input (autofill and paste work) drawn as `length` boxes, one digit each.
import React, { useEffect, useRef, useState } from 'react';
import { I18nManager, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { noWebOutline, Txt, useErrorLink } from '../kit';
import { useTheme } from '../theme';
import { SPACE, RADIUS } from '../tokens';
import { useTypingField } from '../typing';

/** Sizes a preset might raise, in one place. Boxes are theme.minTarget tall and share the width, up to this much each. */
const BOX_MAX_WIDTH = 56;
const CLEAR = 'transparent';
const EDGE = 1;
const EDGE_ACTIVE = 2;

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;
const digitsOf = (t: string, length: number) => t.replace(/\D/g, '').slice(0, length);

export interface OtpInputProps {
  /** Drawn above the boxes and spoken as the field's name, followed by "n digits". */
  label: string;
  /** How many digits. Default 6. */
  length?: number;
  /** The digits entered so far (controlled). */
  value: string;
  onChange: (value: string) => void;
  /** Called once when the code reaches `length`; again after an edit that leaves full length and a refill. */
  onComplete?: (value: string) => void;
  /** Words under the boxes, announced; the boxes take the danger edge. */
  error?: string;
  /** Cannot be edited; the boxes take the disabled fill. */
  disabled?: boolean;
  /** Said after the label ("Code, 6 digits"). Default `${length} digits`. */
  digitsText?: string;
  /** The autofill hint. Default "sms-otp" on phones and "one-time-code" on the web (the HTML token); the VerifyCode block passes "one-time-code". */
  autoComplete?: TextInputProps['autoComplete'];
  testID?: string;
}

/** A one-time code. The boxes are decoration for the eye; a screen reader sees one field. */
export function OtpInput({ label, length = 6, value, onChange, onComplete, error, digitsText, disabled = false, autoComplete, testID }: OtpInputProps) {
  const link = useErrorLink(error);
  const { c, minTarget, extras, os } = useTheme();
  // A11Y-P2-14: sms-otp is not an HTML autocomplete token, so the web gets one-time-code unless the caller chose a hint.
  const hint = autoComplete ?? (os === 'web' ? 'one-time-code' : 'sms-otp');
  const typing = useTypingField();
  const [focused, setFocused] = useState(false);
  const count = Math.max(1, Math.floor(length));
  const digits = digitsOf(value, count);
  const active = Math.min(digits.length, count - 1);
  const wasFull = useRef(digits.length === count);
  useEffect(() => { wasFull.current = digits.length === count; }, [digits.length, count]);
  const change = (t: string) => {
    const next = digitsOf(t, count);
    const full = next.length === count;
    if (next !== value) onChange(next);
    if (full && !wasFull.current) onComplete?.(next);
    wasFull.current = full;
  };
  return (
    <View style={styles.field}>
      <Txt variant="headline">{label}</Txt>
      <View style={styles.wrap}>
        <TextInput
          testID={testID}
          accessibilityLabel={`${label}, ${digitsText ?? `${count} digits`}`}
          {...link.input}
          {...(disabled ? { editable: false, accessibilityState: { disabled: true } } : null)}
          value={digits}
          onChangeText={change}
          keyboardType="number-pad"
          inputMode="numeric"
          textContentType="oneTimeCode"
          autoComplete={hint}
          autoCorrect={false}
          caretHidden
          onFocus={() => { typing.onFocus(); setFocused(true); }}
          onBlur={() => { typing.onBlur(); setFocused(false); }}
          style={[styles.input, { color: CLEAR, backgroundColor: CLEAR, borderRadius: RADIUS.medium }, noWebOutline()]}
        />
        <View style={[styles.boxes, I18nManager.isRTL ? styles.reversed : null]} pointerEvents="none">
          {Array.from({ length: count }, (_, i) => {
            const ring = error ? { borderColor: c.dangerText, borderWidth: EDGE_ACTIVE }
              : focused && i === active ? { borderColor: c.accent, borderWidth: EDGE_ACTIVE } : { borderColor: c.tabLine, borderWidth: EDGE };
            return (
              <View key={i} testID={testID ? `${testID}-box-${i}` : undefined} {...hidden} style={[styles.box, { minHeight: minTarget, borderRadius: RADIUS.medium, backgroundColor: disabled ? extras.disabledFill : CLEAR }, ring]}>
                {digits[i] ? <Txt variant="title2" tone={disabled ? 'muted' : 'ink'}>{digits[i]}</Txt> : null}
              </View>
            );
          })}
        </View>
      </View>
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { alignSelf: 'stretch', gap: SPACE.xs },
  wrap: { alignSelf: 'stretch' },
  // A code reads left to right in every language; in a right-to-left layout the row flips, so flip it back.
  boxes: { flexDirection: 'row', gap: SPACE.xs },
  reversed: { flexDirection: 'row-reverse' },
  box: { flex: 1, maxWidth: BOX_MAX_WIDTH, alignItems: 'center', justifyContent: 'center' },
  // Behind the boxes (which let touches through), full size, text invisible: every tap and paste lands in the one real input.
  input: { ...StyleSheet.absoluteFill },
});
