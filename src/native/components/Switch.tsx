// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-3 Switch: a standalone on/off control (toolbars, cards, custom rows). Choice kind="switch" stays the whole-row form.
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch as NativeSwitch, View } from 'react-native';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { switchColors } from '../tokensExtra';
import { pressedStyle, Txt, useWebFocusRing } from '../kit';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

/** Sizes a preset might raise, in one place: the web track and thumb (drawn with plain views, see below). */
const TRACK_WIDTH = 40;
const THUMB = 20;
const TRACK_PAD = 2;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  grow: { flex: 1 },
  spinBox: { alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', alignItems: 'center', width: TRACK_WIDTH, height: THUMB + TRACK_PAD * 2, padding: TRACK_PAD, borderRadius: (THUMB + TRACK_PAD * 2) / 2 },
  thumb: { width: THUMB, height: THUMB, borderRadius: THUMB / 2 },
  trackOn: { justifyContent: 'flex-end' },
  trackOff: { justifyContent: 'flex-start' },
});

type KeyEvent = { key?: string; repeat?: boolean; nativeEvent?: { key?: string; repeat?: boolean }; preventDefault?: () => void };

export interface SwitchProps {
  /** What the switch controls. Visible, and the accessible name. */
  label: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  /** Can't be changed, but stays fully readable (never faded). */
  disabled?: boolean;
  /** Working on it: says busy, ignores presses, keeps its label and shows a spinner in place of the control. */
  busy?: boolean;
  /** Show the word On or Off beside the control. Default true. */
  showWord?: boolean;
  testID?: string;
}

/** A labelled switch. The whole row (label, word and control) is one tap target at least `theme.minTarget` tall. */
export function Switch({ label, value, onValueChange, disabled, busy, showWord = true, testID }: SwitchProps) {
  const { c, dark, os, minTarget } = useTheme();
  const sw = switchColors(c, dark);
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const tone = disabled ? 'muted' : 'ink';
  const inert = !!(disabled || busy);
  const web = os === 'web';
  const sub = (name: string) => (testID ? `${testID}-${name}` : undefined);
  // A11Y-FIX-6: react-native-web presses a Pressable on Space only for the button and menuitem roles, so the switch role
  // needs its own Space key. Enter is left to the Pressable, which already presses on it. Space never scrolls the page,
  // a held key does not toggle again, and disabled or busy ignore it.
  const onKeyDown = (e: KeyEvent) => {
    const k = e.nativeEvent?.key ?? e.key;
    if (k !== ' ' && k !== 'Spacebar') return;
    e.preventDefault?.();
    if (inert || e.nativeEvent?.repeat || e.repeat) return;
    onValueChange(!value);
  };
  // On the web the native Switch renders a checkbox input that stays in the tab order (a second Tab stop), so the track
  // and thumb are drawn with plain views in the same switchColors. iPhone and Android keep the native Switch.
  const control = web ? (
    <View testID={sub('track')} style={[styles.track, value ? styles.trackOn : styles.trackOff, { backgroundColor: value ? sw.on : sw.off }]}>
      <View testID={sub('thumb')} style={[styles.thumb, { backgroundColor: sw.thumb }]} />
    </View>
  ) : <NativeSwitch value={value} disabled={disabled} accessibilityLabel={label} style={{ minHeight: minTarget, minWidth: minTarget }} trackColor={{ true: sw.on, false: sw.off }} thumbColor={sw.thumb} />;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, ...(disabled ? { disabled: true } : null), ...(busy ? { busy: true } : null) }}
      aria-checked={value}
      // A11Y-P2-2: react-native-web drops accessibilityState, so on the web busy is said with aria-busy. Phones keep accessibilityState.
      {...(web && busy ? { 'aria-busy': true } : null)}
      disabled={disabled || undefined}
      onPress={() => { if (!inert) onValueChange(!value); }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(web ? { onKeyDown } : null)}
      style={({ pressed }) => [styles.row, { minHeight: minTarget }, pressedStyle(os, pressed, { disabled, busy }), ring]}
    >
      <View style={styles.grow}><Txt tone={tone}>{label}</Txt></View>
      {showWord ? <Txt variant="headline" tone={tone}>{value ? 'On' : 'Off'}</Txt> : null}
      <View pointerEvents="none" {...hidden} style={busy || web ? [styles.spinBox, { minHeight: minTarget, minWidth: minTarget }] : undefined}>
        {busy ? <ActivityIndicator color={c.ink} /> : control}
      </View>
    </Pressable>
  );
}
