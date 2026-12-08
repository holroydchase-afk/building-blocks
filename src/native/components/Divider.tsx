// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-9 Divider: a 1 pt hairline in the line color, optionally with a word centered in it ("or").
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { Txt } from '../kit';

const RULE = 1;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

const styles = StyleSheet.create({
  labelled: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  grow: { flex: 1 },
});

export interface DividerProps {
  /** Indent from the start side by SPACE.md (flips in right-to-left). */
  inset?: boolean;
  /** A word centered between two lines. Text, not a control. */
  label?: string;
  orientation?: 'horizontal' | 'vertical';
  testID?: string;
}

/** A thin separator. Plain dividers are decoration and hidden from screen readers; a label is read as text. */
export function Divider({ inset, label, orientation = 'horizontal', testID }: DividerProps) {
  const { c } = useTheme();
  const vertical = orientation === 'vertical';
  const line = vertical ? { width: RULE, alignSelf: 'stretch' as const, backgroundColor: c.line } : { height: RULE, backgroundColor: c.line };
  // 8 pt above and below, so rows never touch the rule (a vertical rule sits beside things, so it gets none).
  const gap = vertical ? null : { marginTop: SPACE.sm, marginBottom: SPACE.sm };
  const start = inset ? { marginStart: SPACE.md } : null;
  if (label && !vertical) {
    return (
      <View testID={testID} style={[styles.labelled, gap, start]}>
        <View {...hidden} style={[line, styles.grow]} />
        <Txt tone="muted">{label}</Txt>
        <View {...hidden} style={[line, styles.grow]} />
      </View>
    );
  }
  return <View testID={testID} {...hidden} style={[line, gap, start]} />;
}
