// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-5 StatusAction: the one big round primary action of a screen. Its word and tone say the current state (start or stop).
import React, { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { pressedStyle, Txt } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';
import { statusLook } from './_internal/statusLook';

/** Sizes a preset might raise, in one place. The button draws at least this big and grows with large text. */
const SIZE = 160;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export type StatusActionTone = 'start' | 'stop' | 'neutral';
export interface StatusActionProps {
  /** The word drawn on the button and spoken. Required: start and stop differ by their words, never by colour alone. */
  label: string;
  /** start is the good colour, stop a calm dark (never red), neutral the accent. */
  tone: StatusActionTone;
  onPress: () => void;
  /** Decoration drawn above the label; hidden from screen readers. */
  icon?: ReactNode;
  /** Working: an indicator replaces the icon and presses are ignored. The label and size stay. The parent owns it. */
  busy?: boolean;
  /** Cannot be pressed: the disabled fill and ink. Wins over `busy`. */
  disabled?: boolean;
  testID?: string;
}

export function StatusAction({ label, tone, onPress, icon, busy, disabled, testID }: StatusActionProps) {
  const { c, extras, os } = useTheme();
  const [focused, setFocused] = useState(false);
  const off = !!disabled || !!busy;
  const look = statusLook(tone, c);
  const fill = disabled ? extras.disabledFill : look.fill;
  const ink = disabled ? extras.disabledInk : look.ink;
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const ring = os === 'web' && focused
    ? ({ outlineStyle: 'solid', outlineWidth: FOCUS.width, outlineOffset: FOCUS.offset, outlineColor: extras.focusRing } as unknown as ViewStyle)
    : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      // A11Y-P2-2: react-native-web drops accessibilityState, so on the web busy is said with aria-busy. Phones keep accessibilityState.
      {...(os === 'web' && busy ? { 'aria-busy': true } : null)}
      disabled={off || undefined}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(os === 'web'
        ? { onKeyDown: (e: { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }) => {
            const k = e.key ?? e.nativeEvent?.key;
            if (off || (k !== 'Enter' && k !== ' ')) return;
            e.preventDefault?.();
            onPress();
          } }
        : null)}
      android_ripple={{ color: ink }}
      style={({ pressed }) => [styles.round, { backgroundColor: fill }, pressedStyle(os, pressed, { disabled, busy }), ring]}
    >
      {busy ? (
        <View testID={sub('busy')} {...hidden} style={styles.icon}><ActivityIndicator color={ink} /></View>
      ) : icon ? (
        <View testID={sub('icon')} {...hidden} style={styles.icon}>{icon}</View>
      ) : null}
      <Txt testID={sub('label')} variant="title3" emphasized style={[styles.label, { color: ink }]}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: { minWidth: SIZE, minHeight: SIZE, borderRadius: SIZE / 2, padding: SPACE.lg, alignItems: 'center', justifyContent: 'center', gap: SPACE.sm },
  icon: { alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
