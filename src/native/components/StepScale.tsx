// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-3 StepScale: an ordered ladder of numbered, described levels where one is picked (or just shown, when read-only).
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pressedStyle, Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { focusInto } from './_internal/focus';
import { selectedIndex, stepName, stepNavTarget, tabStop } from './_internal/stepMath';

/** Sizes a preset might raise, in one place. */
const BADGE = 32;
const EDGE = 1;
const CLEAR = 'transparent';
const EDGE_ON = 2;
const CHECK = '✓';
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export interface StepScaleStep { key: string; label: string; description?: string }
export interface StepScaleProps {
  /** Names the group; also drawn above the rows. */
  label: string;
  /** In order. The number drawn and spoken is the position, 1-based. */
  steps: StepScaleStep[];
  /** The key of the selected step. Unknown or missing selects nothing. */
  value?: string;
  /** Called with the key of a step that is pressed (or reached by arrow keys). Not called for the selected one. */
  onChange?: (key: string) => void;
  /** Shows the scale without letting it change: normal contrast, not pressable, the selected row still announced. */
  readOnly?: boolean;
  /** Cannot be changed and looks dimmed. Wins over `readOnly`. */
  disabled?: boolean;
  testID?: string;
}

interface KeyEvent { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }
interface RowProps {
  step: StepScaleStep; n: number; selected: boolean; mode: 'live' | 'readOnly' | 'disabled'; tab: 0 | -1;
  pick: () => void; onKey?: (e: KeyEvent) => void; setRef: (node: unknown) => void; testID?: string; sub: (s: string) => string | undefined;
}

function Row({ step, n, selected, mode, tab, pick, onKey, setRef, sub }: RowProps) {
  const { c, extras, minTarget, os } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const off = mode === 'disabled';
  const ink = off ? extras.disabledInk : c.ink;
  const muted = off ? extras.disabledInk : c.muted;
  const look = {
    minHeight: minTarget,
    borderColor: selected ? c.accent : c.tabLine,
    borderWidth: selected ? EDGE_ON : EDGE,
    backgroundColor: off ? extras.disabledFill : selected ? c.accentSoft : CLEAR,
  };
  const body = (
    <>
      <View testID={sub(`badge-${step.key}`)} {...hidden} style={[styles.badge, { backgroundColor: selected ? c.accent : CLEAR, borderColor: selected ? c.accent : c.tabLine }]}>
        <Txt variant="subheadline" emphasized style={{ color: off ? extras.disabledInk : selected ? c.accentInk : c.ink }}>{String(n)}</Txt>
      </View>
      <View style={styles.words}>
        <Txt testID={sub(`label-${step.key}`)} variant="headline" style={[{ color: ink }, selected ? styles.bold : null]}>{step.label}</Txt>
        {step.description ? <Txt testID={sub(`desc-${step.key}`)} variant="subheadline" style={{ color: muted }}>{step.description}</Txt> : null}
      </View>
      {selected ? <View testID={sub(`check-${step.key}`)} {...hidden}><Txt variant="headline" style={{ color: ink }}>{CHECK}</Txt></View> : null}
    </>
  );
  const name = stepName(n, step.label, step.description);
  if (mode === 'readOnly') {
    return (
      <View testID={sub(`row-${step.key}`)} accessible accessibilityLabel={name} accessibilityState={{ selected }} style={[styles.row, look]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      ref={setRef as never}
      testID={sub(`row-${step.key}`)}
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: selected, disabled: off }}
      aria-checked={selected}
      disabled={off || undefined}
      onPress={pick}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(os === 'web' ? { tabIndex: tab, onKeyDown: off ? undefined : onKey } : null)}
      android_ripple={{ color: c.tabLine }}
      style={({ pressed }) => [styles.row, look, pressedStyle(os, pressed, { disabled: off }), focused ? ring : null]}
    >
      {body}
    </Pressable>
  );
}

export function StepScale({ label, steps, value, onChange, readOnly = false, disabled = false, testID }: StepScaleProps) {
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const nodes = useRef<unknown[]>([]);
  const current = selectedIndex(steps, value);
  const stop = tabStop(steps, value);
  const mode = disabled ? 'disabled' : readOnly ? 'readOnly' : 'live';
  const choose = (i: number) => {
    const key = steps[i]?.key;
    if (key !== undefined && key !== value) onChange?.(key);
  };
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.root}>
      <Txt variant="headline">{label}</Txt>
      {steps.map((step, i) => (
        <Row
          key={step.key}
          step={step}
          n={i + 1}
          selected={i === current}
          mode={mode}
          tab={i === stop ? 0 : -1}
          testID={testID}
          sub={sub}
          pick={() => choose(i)}
          setRef={(node) => { nodes.current[i] = node; }}
          onKey={(e) => {
            const target = stepNavTarget(e.key ?? e.nativeEvent?.key ?? '', i, steps.length);
            if (target === null) return;
            e.preventDefault?.();
            choose(target);
            focusInto(nodes.current[target]);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: SPACE.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingVertical: SPACE.sm, paddingHorizontal: SPACE.md, borderRadius: RADIUS.medium },
  badge: { width: BADGE, height: BADGE, borderRadius: RADIUS.pill, borderWidth: EDGE, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: SPACE.xs },
  bold: { fontWeight: '700' },
});
