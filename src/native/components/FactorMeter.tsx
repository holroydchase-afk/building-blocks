// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-4 FactorMeter: a labelled list of scored bars on one shared scale, each with its number and an optional note. Read-only.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from '../kit';
import { useTheme } from '../theme';
import { contrast, RADIUS, SPACE } from '../tokens';
import { factorFill, factorMax, factorShown, factorSpoken } from './_internal/factorMath';

/** Sizes a preset might raise, in one place. */
const TRACK = 8;

export interface FactorMeterFactor {
  key: string;
  label: string;
  /** Out of the row's (or the list's) max. Clamped for the bar and the number; missing or NaN draws "No score". */
  score?: number;
  /** Overrides the list `max` for this row. */
  max?: number;
  /** A line of words under the bar, muted and wrapped; spoken after the score. */
  note?: string;
}
export interface FactorMeterProps {
  /** Names the list and is drawn above it. */
  label: string;
  factors: FactorMeterFactor[];
  /** The top of the shared scale. Default 100; a value that is not above 0 falls back to 100. */
  max?: number;
  testID?: string;
}

export function FactorMeter({ label, factors, max, testID }: FactorMeterProps) {
  const { c } = useTheme();
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  // The bar must stand out from its track (3:1) in every theme, and the track from the page. Ink does where it can; where a
  // theme's ink is too close to the track, the accent, then the page colour (always 3:1 on the track), takes over.
  const fill = [c.ink, c.accent, c.bg].find((x) => contrast(x, c.tabLine) >= 3) ?? c.bg;
  return (
    <View testID={testID} role="list" accessibilityLabel={label} style={styles.root}>
      <Txt variant="headline">{label}</Txt>
      {factors.map((f) => {
        const top = factorMax(f.max, max);
        const shown = factorShown(f.score, top);
        const pct = factorFill(f.score, top);
        const note = typeof f.note === 'string' && f.note ? f.note : undefined;
        return (
          <View key={f.key} testID={sub(`item-${f.key}`)} role="listitem">
            <View
              testID={sub(`row-${f.key}`)}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={factorSpoken(f.label, f.score, top, note)}
              accessibilityValue={shown === null ? { min: 0, max: top } : { min: 0, max: top, now: shown, text: `${shown} of ${top}` }}
              style={styles.row}
            >
              <View testID={sub(`head-${f.key}`)} style={styles.head}>
                <Txt testID={sub(`label-${f.key}`)} style={styles.grow}>{f.label}</Txt>
                <Txt testID={sub(`score-${f.key}`)} emphasized>{shown === null ? 'No score' : String(shown)}</Txt>
              </View>
              <View testID={sub(`track-${f.key}`)} style={[styles.track, { backgroundColor: c.tabLine }]}>
                <View testID={sub(`bar-${f.key}`)} style={[styles.bar, { width: `${pct ?? 0}%`, backgroundColor: fill }]} />
              </View>
              {note ? <Txt testID={sub(`note-${f.key}`)} variant="subheadline" style={{ color: c.muted }}>{note}</Txt> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: SPACE.md },
  row: { gap: SPACE.xs },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACE.md },
  grow: { flexShrink: 1 },
  track: { height: TRACK, borderRadius: RADIUS.pill, overflow: 'hidden' },
  bar: { height: TRACK, borderRadius: RADIUS.pill },
});
