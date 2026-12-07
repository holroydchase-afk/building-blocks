// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-1 PinPad: an on-screen keypad for a short secret. No text input, so no OS keyboard, no paste, no autofill.
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pressedStyle, Txt, useErrorLink, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { focusInto } from './_internal/focus';
import { appendDigit, deleteLast, PIN_GRID, pinKeyAction, pinMoveFocus, pinStatus, sanitizePin } from './_internal/pinMath';

/** Sizes a preset might raise, in one place. A key draws this big; its hit area is never under theme.minTarget. */
const KEY = 56;
const DOT = 24;
const CLEAR = 'transparent';
const EDGE = 1;
const EDGE_ERROR = 2;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export interface PinPadProps {
  /** Names the pad: "`label`, 2 of 4 digits typed". Not drawn. */
  label: string;
  /** How many digits. Default 4. */
  length?: number;
  /** The digits typed so far (controlled). Anything that is not a digit is dropped. */
  value: string;
  onChange: (value: string) => void;
  /** Called once, on the press that fills the pad. Never on render. */
  onComplete?: (value: string) => void;
  /** Words under the dots, announced; the dots take the danger edge. */
  error?: string;
  disabled?: boolean;
  /** Dots stay blank (default). False draws each typed digit in its dot. */
  secure?: boolean;
  /** The word on the Delete key. Default "Delete". */
  deleteLabel?: string;
  testID?: string;
}

interface KeyProps { name: string; word: string; disabled: boolean; onPress: () => void; onKey?: (e: KeyEvent) => void; setRef: (n: unknown) => void; testID?: string }
interface KeyEvent { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }

function PadKey({ name, word, disabled, onPress, onKey, setRef, testID }: KeyProps) {
  const { c, extras, os } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  return (
    <Pressable
      ref={setRef as never}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled }}
      disabled={disabled || undefined}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(os === 'web' ? { onKeyDown: onKey } : null)}
      android_ripple={{ color: c.tabLine }}
      style={({ pressed }) => [
        styles.key,
        { minWidth: KEY, minHeight: KEY, backgroundColor: disabled ? extras.disabledFill : c.fill, borderColor: c.tabLine, borderWidth: EDGE },
        pressedStyle(os, pressed, { disabled }),
        ring,
      ]}
    >
      <Txt variant="title2" style={{ color: disabled ? extras.disabledInk : c.ink }}>{word}</Txt>
    </Pressable>
  );
}

export function PinPad({ label, length = 4, value, onChange, onComplete, error, disabled = false, secure = true, deleteLabel = 'Delete', testID }: PinPadProps) {
  const { c } = useTheme();
  const link = useErrorLink(error);
  const count = Number.isFinite(length) && length >= 1 ? Math.floor(length) : 4;
  const digits = sanitizePin(value, count);
  const nodes = useRef<unknown[]>([]);
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);

  const typeDigit = (d: string) => {
    if (disabled) return;
    const next = appendDigit(digits, d, count);
    if (next === null) return;
    onChange(next);
    if (next.length === count) onComplete?.(next);
  };
  const remove = () => {
    if (disabled) return;
    const next = deleteLast(digits);
    if (next !== null) onChange(next);
  };
  const onKey = (cell: number) => (e: KeyEvent) => {
    const k = e.key ?? e.nativeEvent?.key ?? '';
    const move = pinMoveFocus(cell, k);
    if (move !== null) { e.preventDefault?.(); focusInto(nodes.current[move]); return; }
    const action = pinKeyAction(k);
    if (!action) return;
    e.preventDefault?.();
    if (action.type === 'digit') typeDigit(action.digit); else remove();
  };
  const edge = error ? { borderColor: c.dangerText, borderWidth: EDGE_ERROR } : { borderColor: c.tabLine, borderWidth: EDGE };
  const rows = [0, 1, 2, 3].map((r) => PIN_GRID.slice(r * 3, r * 3 + 3).map((cell, i) => ({ cell, index: r * 3 + i })));

  return (
    <View testID={testID} style={styles.root}>
      <View
        testID={sub('dots')}
        accessible
        accessibilityLabel={pinStatus(label, digits.length, count)}
        accessibilityLiveRegion="polite"
        style={styles.dots}
      >
        {Array.from({ length: count }, (_, i) => {
          const filled = i < digits.length;
          return (
            <View key={i} testID={sub(`dot-${i}`)} {...hidden} style={[styles.dot, { backgroundColor: filled ? c.ink : CLEAR }, edge]}>
              {filled && !secure ? <Txt variant="footnote" style={{ color: c.bg }}>{digits[i]}</Txt> : null}
            </View>
          );
        })}
      </View>
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
      <View style={styles.grid}>
        {rows.map((row, r) => (
          <View key={r} testID={sub(`row-${r}`)} style={styles.row}>
            {row.map(({ cell, index }) => {
              if (cell === null) return <View key={index} testID={sub('blank')} {...hidden} style={styles.blank} />;
              if (cell === 'delete') {
                return <PadKey key={index} testID={sub('delete')} name={deleteLabel} word={deleteLabel} disabled={disabled || digits.length === 0} onPress={remove} onKey={onKey(index)} setRef={(n) => { nodes.current[index] = n; }} />;
              }
              return <PadKey key={index} testID={sub(`key-${cell}`)} name={cell} word={cell} disabled={disabled} onPress={() => typeDigit(cell)} onKey={onKey(index)} setRef={(n) => { nodes.current[index] = n; }} />;
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: SPACE.md },
  dots: { flexDirection: 'row', gap: SPACE.md, alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  grid: { gap: SPACE.md },
  row: { flexDirection: 'row', gap: SPACE.md },
  key: { alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill },
  blank: { minWidth: KEY, minHeight: KEY },
});
