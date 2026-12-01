// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-7 Progress: a bar for how far along something is, or an indeterminate bar when that is not known.
import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Txt } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';

/** Sizes a preset might raise, in one place. */
const TRACK_HEIGHT = 8;
const SLIDE_WIDTH = 0.35; // the indeterminate bar's share of the track
const SLIDE_MS = 1300;

export type ProgressTone = 'accent' | 'good' | 'danger';
export interface ProgressProps {
  /** 0 to 1, clamped. Leave out (or NaN) when the amount is not known. */
  value?: number;
  /** What a screen reader says the bar is for. Not drawn. */
  label: string;
  /** Words drawn under the bar and spoken as its value ("3 of 5"). Default: the percent. */
  valueText?: string;
  tone?: ProgressTone;
  testID?: string;
}

export function Progress({ value, label, valueText, tone = 'accent', testID }: ProgressProps) {
  const { c, reduceMotion } = useTheme();
  const now = value === undefined || Number.isNaN(value) ? undefined : Math.round(Math.min(1, Math.max(0, value)) * 100);
  const [slide] = useState(() => new Animated.Value(0));
  const moving = now === undefined && !reduceMotion;
  useEffect(() => {
    if (!moving) return undefined;
    const loop = Animated.loop(Animated.timing(slide, { toValue: 1, duration: SLIDE_MS, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, [moving, slide]);
  const color = { accent: c.accent, good: c.safe, danger: c.danger }[tone];
  const words = valueText ?? (now === undefined ? undefined : `${now}%`);
  const barStyle = now !== undefined
    ? { width: `${now}%` as const, left: 0 }
    : { width: `${SLIDE_WIDTH * 100}%` as const, left: moving ? slide.interpolate({ inputRange: [0, 1], outputRange: [`-${SLIDE_WIDTH * 100}%`, '100%'] }) : 0 };
  const suffix = (s: string) => (testID ? `${testID}-${s}` : undefined);
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, ...(now !== undefined ? { now } : {}), ...(valueText ? { text: valueText } : {}) }}
      style={styles.root}
    >
      <View testID={suffix('track')} style={[styles.track, { backgroundColor: c.fill }]}>
        <Animated.View testID={suffix('bar')} style={[styles.bar, { backgroundColor: color }, barStyle]} />
      </View>
      {words ? <Txt variant="subheadline" tone="muted">{words}</Txt> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACE.xs },
  track: { height: TRACK_HEIGHT, borderRadius: RADIUS.pill, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, bottom: 0, borderRadius: RADIUS.pill },
});
