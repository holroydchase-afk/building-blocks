// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-24 Rating: a row of marks showing a value out of a few, read-only or tappable.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

/** Sizes a preset might raise, in one place. The touch area is theme.minTarget square or more around each mark. */
const MARK_SIZE = 28;
const MARK_EDGE = 2;
/** Most marks in one row: six 44 pt targets are 264 pt, which fits a 320 pt phone with its page margins. */
const PER_ROW = 6;

/** Splits the marks into the fewest rows of at most PER_ROW, as even as possible, so there is never a lone mark on the last row. */
function inRows(marks: number[]): number[][] {
  const rows = Math.max(1, Math.ceil(marks.length / PER_ROW));
  const base = Math.floor(marks.length / rows);
  const extra = marks.length % rows;
  let at = 0;
  return Array.from({ length: rows }, (_, i) => { const size = base + (i < extra ? 1 : 0); const row = marks.slice(at, at + size); at += size; return row; });
}

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export interface RatingProps {
  /** What is being rated ("Quality"). Drawn and spoken as the name. */
  label: string;
  /** 0 to `max`; rounded and clamped. */
  value: number;
  /** Leave out (or set `readOnly`) to show the value without letting anyone change it. */
  onChange?: (value: number) => void;
  /** Default 5. */
  max?: number;
  readOnly?: boolean;
  /** Pressing the current value (or decrementing from 1) sets 0. Default: a rating cannot be cleared. */
  allowClear?: boolean;
  testID?: string;
}

function Mark({ n, max, filled, selected, onPress, testID }: { n: number; max: number; filled: boolean; selected: boolean; onPress: () => void; testID?: string }) {
  const { minTarget } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  return (
    <Pressable
      testID={testID ? `${testID}-mark-${n}` : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${n} of ${max}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.mark, { minHeight: minTarget, minWidth: minTarget }, ring]}
    >
      <Dot filled={filled} testID={testID ? `${testID}-dot-${n}` : undefined} />
    </Pressable>
  );
}

/** The drawn mark: filled in the accent, or an empty ring. The outline is always there, so it is shape, not only color. */
function Dot({ filled, testID }: { filled: boolean; testID?: string }) {
  const { c } = useTheme();
  return <View testID={testID} style={[styles.dot, { borderColor: c.accent }, filled ? { backgroundColor: c.accent } : null]} />;
}

export function Rating({ label, value, onChange, max = 5, readOnly, allowClear, testID }: RatingProps) {
  const { minTarget } = useTheme();
  const now = Number.isNaN(value) ? 0 : Math.round(Math.min(max, Math.max(0, value)));
  const text = `${now} of ${max}`;
  const marks = Array.from({ length: max }, (_, i) => i + 1);
  const header = (
    <View style={styles.line}>
      <Txt>{label}</Txt>
      <Txt variant="headline">{text}</Txt>
    </View>
  );

  if (readOnly || !onChange) {
    return (
      <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={`${label}, ${text}`} style={styles.root}>
        {header}
        <View {...hidden}>
          {inRows(marks).map((row) => (
            <View key={row[0]} style={styles.row}>
              {row.map((n) => <Dot key={n} filled={n <= now} testID={testID ? `${testID}-dot-${n}` : undefined} />)}
            </View>
          ))}
        </View>
      </View>
    );
  }

  const floor = allowClear ? 0 : 1;
  const set = (next: number) => { if (next !== now) onChange(next); };
  return (
    <View
      testID={testID}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now, text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') set(Math.min(max, Math.max(floor, now + 1)));
        else if (e.nativeEvent.actionName === 'decrement') set(Math.max(floor, now - 1));
      }}
      style={[styles.root, { minHeight: minTarget }]}
    >
      {header}
      <View>
        {inRows(marks).map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((n) => (
              <Mark key={n} n={n} max={max} filled={n <= now} selected={n === now} testID={testID} onPress={() => (n === now ? (allowClear ? onChange(0) : undefined) : onChange(n))} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACE.xs },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.md },
  row: { flexDirection: 'row', alignItems: 'center' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  dot: { width: MARK_SIZE, height: MARK_SIZE, borderRadius: MARK_SIZE / 2, borderWidth: MARK_EDGE, marginHorizontal: SPACE.xs },
});
