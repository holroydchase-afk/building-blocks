// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-2 RangeBar: a read-only estimate inside a low to high span. A track with a tick at each end, a dot at the best estimate and words.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { orderRange, rangePosition, rangeSpoken } from './_internal/rangeMath';

/** Sizes a preset might raise, in one place. The dot is bigger than a tick so the estimate is a shape of its own. */
const TRACK = 4;
const TICK_W = 2;
const TICK_H = 14;
const DOT = 18;
const DOT_EDGE = 3; // a ring: it stands out from the track whatever the theme, where a solid dot cannot be 3:1 on the track and on the page
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;
const round = (n: number) => Math.round(n) || 0;

export interface RangeBarProps {
  /** Names the bar for a screen reader ("Energy, between 40 and 90, best estimate 61"). Not drawn. */
  label: string;
  /** One end of the span. The two ends are put in order, so low and high may come either way round. */
  low: number;
  high: number;
  /** The best estimate. Leave it out (or NaN) when there is none: no dot is drawn. */
  value?: number;
  /** Words under each end. Default: the number. */
  lowLabel?: string;
  highLabel?: string;
  /** Words drawn and spoken for the best estimate. Default: the rounded number. */
  valueText?: string;
  testID?: string;
}

export function RangeBar({ label, low, high, value, lowLabel, highLabel, valueText, testID }: RangeBarProps) {
  const { c } = useTheme();
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const ends = orderRange(low, high);
  const swapped = low > high;
  const pct = rangePosition(low, high, value);
  const hasValue = typeof value === 'number' && Number.isFinite(value);
  const leftWords = ends ? ((swapped ? highLabel : lowLabel) ?? String(ends.low)) : undefined;
  const rightWords = ends ? ((swapped ? lowLabel : highLabel) ?? String(ends.high)) : undefined;
  const estimate = hasValue ? (valueText ?? String(round(value))) : undefined;
  const accessibilityValue = {
    ...(ends ? { min: round(ends.low), max: round(ends.high) } : null),
    ...(hasValue ? { now: round(value) } : null),
  };
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={rangeSpoken({ label, low, high, lowLabel, highLabel, value, valueText })}
      accessibilityValue={accessibilityValue}
      style={styles.root}
    >
      {estimate !== undefined ? <Txt testID={sub('estimate')} variant="headline" style={styles.center}>{estimate}</Txt> : null}
      <View {...hidden} style={styles.rail}>
        <View testID={sub('track')} style={[styles.track, { backgroundColor: c.tabLine }]} />
        {ends ? <View testID={sub('tick-low')} style={[styles.tick, styles.tickLow, { backgroundColor: c.ink }]} /> : null}
        {ends ? <View testID={sub('tick-high')} style={[styles.tick, styles.tickHigh, { backgroundColor: c.ink }]} /> : null}
        {ends && pct !== null ? <View testID={sub('dot')} style={[styles.dot, { left: `${pct}%`, backgroundColor: c.bg, borderColor: c.ink }]} /> : null}
      </View>
      {ends ? (
        <View {...hidden} style={styles.labels}>
          <Txt testID={sub('label-low')} variant="subheadline" tone="muted" style={styles.end}>{leftWords}</Txt>
          <Txt testID={sub('label-high')} variant="subheadline" tone="muted" style={[styles.end, styles.right]}>{rightWords}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: SPACE.xs },
  center: { textAlign: 'center' },
  // Inset by half a dot so a dot at either end is not cut off. The dot and ticks are placed over the track.
  rail: { minHeight: DOT, marginHorizontal: DOT / 2, justifyContent: 'center' },
  track: { height: TRACK, borderRadius: RADIUS.pill },
  tick: { position: 'absolute', top: (DOT - TICK_H) / 2, width: TICK_W, height: TICK_H },
  tickLow: { left: 0 },
  tickHigh: { right: 0 },
  dot: { position: 'absolute', top: 0, width: DOT, height: DOT, marginLeft: -DOT / 2, borderRadius: RADIUS.pill, borderWidth: DOT_EDGE },
  labels: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACE.md },
  end: { flexShrink: 1 },
  right: { textAlign: 'right' },
});
