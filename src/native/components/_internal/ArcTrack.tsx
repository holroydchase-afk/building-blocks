// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The ring behind a busy arc (Spinner, Loading). The web draws an ActivityIndicator's track as the arc colour at 20 percent, which can
// never reach 3:1 against the page, so the track is our own element in the stronger edge colour. Decorative; not exported from the package.
// A11Y-AXE-50/51: on the web the ActivityIndicator is itself an unnamed role="progressbar". The Spinner around it is already the named
// progressbar, and Loading's words are its visible text, so on the web the arc is hidden with its ring. Phones keep the indicator as is.
import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;
const RING = 3;
const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });

/** `side` is the indicator's drawn width and height in points. The arc is the child, drawn over the ring. */
export function ArcTrack({ side, scale = 1, testID, children }: { side: number; scale?: number; testID?: string; children: ReactNode }) {
  const { c, os } = useTheme();
  const box = side * scale;
  return (
    <View style={[styles.box, { width: box, height: box }]}>
      <View testID={testID} {...hidden} pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderWidth: RING, borderRadius: box / 2, borderColor: c.tabLine }]} />
      {os === 'web' ? <View {...hidden} style={styles.box}>{children}</View> : children}
    </View>
  );
}
