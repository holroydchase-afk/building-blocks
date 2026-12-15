// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-23 Stepper: where you are in a few steps. Markers with the step names under them; finished steps can be tapped to go back.
import React, { useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

/** Sizes in one place. */
const MARK = 32;
const RING_CURRENT = 3;
const RING_UPCOMING = 2;
/** Below this many points per step the names collapse to the current one. */
const NARROW_PER_STEP = 80;
const CHECK = '✓';

export interface StepperProps {
  steps: string[];
  /** 0-based index of the current step. Out of range counts as the first or last step. */
  current: number;
  /** Makes finished steps buttons. Called with the step's index. */
  onStepPress?: (index: number) => void;
  testID?: string;
}

type State = 'complete' | 'current' | 'upcoming';

export function Stepper({ steps, current, onStepPress, testID }: StepperProps) {
  const { c, extras, minTarget, os } = useTheme();
  const { width } = useWindowDimensions();
  const n = steps.length;
  const now = Math.min(Math.max(0, Math.trunc(current) || 0), Math.max(0, n - 1));
  const narrow = n > 0 && width / n < NARROW_PER_STEP;
  const suffix = (s: string, i: number) => (testID ? `${testID}-${s}-${i}` : undefined);
  return (
    <View testID={testID} role="list" accessibilityRole="list" style={styles.row}>
      {steps.map((name, i) => {
        const state: State = i < now ? 'complete' : i === now ? 'current' : 'upcoming';
        const spoken = `Step ${i + 1} of ${n}, ${name}, ${state}`;
        const look = {
          complete: { backgroundColor: c.accent, borderColor: c.accent, borderWidth: RING_UPCOMING, color: c.accentInk },
          current: { backgroundColor: c.accent, borderColor: c.ink, borderWidth: RING_CURRENT, color: c.accentInk },
          upcoming: { backgroundColor: 'transparent', borderColor: extras.edge, borderWidth: RING_UPCOMING, color: c.muted },
        }[state];
        const body = (
          <>
            <View testID={suffix('mark', i)} style={[styles.mark, { backgroundColor: look.backgroundColor, borderColor: look.borderColor, borderWidth: look.borderWidth }]}>
              <Txt variant="subheadline" emphasized style={{ color: look.color }}>{state === 'complete' ? CHECK : String(i + 1)}</Txt>
            </View>
            {!narrow || state === 'current' ? (
              <Txt variant="footnote" tone={state === 'upcoming' ? 'muted' : 'ink'} emphasized={state === 'current'} style={styles.name}>{name}</Txt>
            ) : null}
          </>
        );
        const box = [styles.step, { minHeight: minTarget, minWidth: minTarget }];
        if (state === 'complete' && onStepPress) {
          const button = <StepButton key={name + i} testID={suffix('step', i)} label={spoken} onPress={() => onStepPress(i)} style={box}>{body}</StepButton>;
          // A11Y-P2-4: on the web a list may own only list items, so the button sits inside one that takes its place in the row.
          // Phones keep the button directly in the row.
          return os === 'web' ? <View key={name + i} testID={suffix('item', i)} role="listitem" style={styles.cell}>{button}</View> : button;
        }
        return (
          <View key={name + i} testID={suffix('step', i)} accessible accessibilityLabel={spoken} role="listitem" style={box}>{body}</View>
        );
      })}
    </View>
  );
}

/** A finished step as a button. On the web it draws the shared focus ring: a FOCUS.width edge, clear at rest so focusing never shifts the words. */
function StepButton({ testID, label, onPress, style, children }: { testID?: string; label: string; onPress: () => void; style: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[style, ring]}>{children}</Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  step: { flex: 1, alignItems: 'center', gap: SPACE.xs, paddingVertical: SPACE.xs },
  cell: { flex: 1 },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center' },
});
