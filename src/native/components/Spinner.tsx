// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-8 Spinner: the bare busy indicator. `Loading` (words with a spinner) stays.
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { Txt } from '../kit';
import { announce } from './_internal/announce';
import { ArcTrack } from './_internal/ArcTrack';

/** The platform's two indicator sizes; `lg` is the large one drawn bigger. */
const SIZES = { sm: { size: 'small', scale: 1, side: 20 }, md: { size: 'large', scale: 1, side: 36 }, lg: { size: 'large', scale: 1.5, side: 36 } } as const;

const styles = StyleSheet.create({
  // The 16 pt below keeps the next row from touching the spinner.
  block: { flexDirection: 'column', alignItems: 'center', alignSelf: 'center', gap: SPACE.sm, marginBottom: SPACE.lg },
  inline: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: SPACE.sm, marginBottom: SPACE.lg },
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
  // Android reads the live region itself. iPhone needs the explicit announcement; on the web the region below mounts already
  // filled, so the label goes to the shared page region instead (announce).
  useEffect(() => { if (os !== 'android') announce(label, os); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once on mount
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      // QA-R11: react-native-web drops accessibilityState, so on the web busy is said with aria-busy (a Spinner is busy while
      // it is shown). Phones keep accessibilityState.
      {...(os === 'web' ? { 'aria-busy': true } : null)}
      accessibilityLiveRegion="polite"
      style={inline ? styles.inline : styles.block}
    >
      <ArcTrack side={s.side} scale={s.scale} testID={testID ? `${testID}-track` : undefined}>
        <ActivityIndicator size={s.size} color={c.accent} style={s.scale === 1 ? undefined : { transform: [{ scale: s.scale }] }} />
      </ArcTrack>
      {showLabel || reduceMotion ? <Txt tone="muted">{label}</Txt> : null}
    </View>
  );
}
