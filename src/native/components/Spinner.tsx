// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-8 Spinner: the bare busy indicator. `Loading` (words with a spinner) stays.
import React, { useEffect } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { Txt } from '../kit';

/** The platform's two indicator sizes; `lg` is the large one drawn bigger. */
const SIZES = { sm: { size: 'small', scale: 1 }, md: { size: 'large', scale: 1 }, lg: { size: 'large', scale: 1.5 } } as const;

const styles = StyleSheet.create({
  block: { flexDirection: 'column', alignItems: 'center', alignSelf: 'center', gap: SPACE.sm },
  inline: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: SPACE.sm },
});

export interface SpinnerProps {
  /** What is busy ("Loading messages"). The accessible name; drawn only with showLabel or Reduce Motion. */
  label: string;
  size?: 'sm' | 'md' | 'lg';
  /** Sits in a line (beside words) instead of centered. */
  inline?: boolean;
  showLabel?: boolean;
  testID?: string;
}

export function Spinner({ label, size = 'md', inline, showLabel, testID }: SpinnerProps) {
  const { c, os, reduceMotion } = useTheme();
  const s = SIZES[size];
  // Android reads the live region itself; the other platforms need the explicit announcement.
  useEffect(() => { if (os !== 'android') AccessibilityInfo.announceForAccessibility(label); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once on mount
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
      style={inline ? styles.inline : styles.block}
    >
      <ActivityIndicator size={s.size} color={c.accent} style={s.scale === 1 ? undefined : { transform: [{ scale: s.scale }] }} />
      {showLabel || reduceMotion ? <Txt tone="muted">{label}</Txt> : null}
    </View>
  );
}
