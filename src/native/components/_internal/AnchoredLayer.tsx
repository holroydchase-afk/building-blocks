// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The anchored panel behind Select, Menu and Popover on the web and on tablets: a transparent Modal with an outside-press scrim and a
// raised panel placed next to the trigger (flipping above when there is no room below). The panel always has its own visible
// Close button. Not exported from the package.
import React, { useState, type ReactNode } from 'react';
import { I18nManager, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button } from '../../kit';
import { useTheme } from '../../theme';
import { RADIUS, SPACE } from '../../tokens';
import { positionLayer, type Placement, type Rect } from './anchor';
import type { KeyEventLike } from './useListNav';

/** Used until the panel reports its real height, and the narrowest the panel is drawn. */
const GUESS_HEIGHT = 320;
const MIN_WIDTH = 220;
const FALLBACK: Rect = { x: 0, y: 0, width: 0, height: 0 };

export function AnchoredLayer({ id, anchor, width, role, name, prefer, onClose, onKeyDown, closeLabel, children }: {
  /** testIDs: `${id}-scrim` and `${id}-list`. */
  id: string;
  /** Where the trigger is; null until it has been measured. */
  anchor: Rect | null;
  /** The panel's width; the anchor's own width when omitted (never under MIN_WIDTH). */
  width?: number;
  role: 'listbox' | 'menu' | 'dialog';
  /** The panel's accessible name (a dialog needs one). */
  name?: string;
  /** Which side of the anchor to try first. */
  prefer?: Placement;
  onClose: () => void;
  onKeyDown: (e: KeyEventLike) => void;
  closeLabel: string;
  children?: ReactNode;
}) {
  const { c, elevation } = useTheme();
  const win = useWindowDimensions();
  const [height, setHeight] = useState(GUESS_HEIGHT);
  const a = anchor ?? FALLBACK;
  const w = Math.max(MIN_WIDTH, width ?? a.width);
  const pos = positionLayer(a, { width: w, height }, win, { rtl: I18nManager.isRTL, prefer });
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      {/* A press outside closes it. Hidden from screen readers: the panel's own Close button is the one. */}
      <Pressable testID={`${id}-scrim`} accessible={false} focusable={false} importantForAccessibility="no" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View
        testID={`${id}-list`}
        {...({ role } as object)}
        accessibilityLabel={name}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        {...({ onKeyDown } as object)}
        style={[styles.panel, elevation(3), { backgroundColor: c.surface, borderColor: c.line, left: pos.left, top: pos.top, width: w, maxHeight: pos.maxHeight }]}
      >
        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        <Button label={closeLabel} variant="quiet" onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderRadius: RADIUS.medium, paddingVertical: SPACE.xs, overflow: 'hidden' },
  body: { flexGrow: 0 },
});
