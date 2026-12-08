// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-27 PullToRefresh: pull a scroll down to refresh, plus a visible Refresh button for people who cannot pull.
import React, { cloneElement, useEffect, useRef, useState, type ReactElement } from 'react';
import { AccessibilityInfo, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Txt } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingHorizontal: SPACE.md, paddingVertical: SPACE.xs },
});

export interface PullToRefreshProps {
  /** Does the refresh. The busy state lasts until the promise settles; a rejection just ends it (show your own error). */
  onRefresh: () => Promise<void>;
  /** Overrides the built-in busy state, for a refresh your screen runs itself. */
  refreshing?: boolean;
  /** One scroll (ScrollView, FlatList or SectionList). It gets the RefreshControl. */
  children: ReactElement<{ refreshControl?: ReactElement }>;
  /** The button's words and name. Default "Refresh". */
  refreshLabel?: string;
  testID?: string;
}

export function PullToRefresh({ onRefresh, refreshing, children, refreshLabel = 'Refresh', testID }: PullToRefreshProps) {
  const { c, os } = useTheme();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const shown = refreshing ?? busy;
  // Android reads the live region itself; the other platforms need the explicit announcement.
  useEffect(() => { if (shown && os !== 'android') AccessibilityInfo.announceForAccessibility('Refreshing'); }, [shown, os]);

  const run = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try { await onRefresh(); } catch { /* the caller shows its own error; busy must still end */ } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const suffix = (s: string) => (testID ? `${testID}-${s}` : undefined);
  return (
    <View testID={testID} style={styles.root}>
      <View style={styles.bar}>
        <Button label={refreshLabel} variant="secondary" onPress={() => { void run(); }} busy={shown} testID={suffix('refresh')} />
        <View testID={suffix('status')} accessibilityLiveRegion="polite">
          {shown ? <Txt tone="muted">Refreshing</Txt> : null}
        </View>
      </View>
      {cloneElement(children, { refreshControl: <RefreshControl refreshing={shown} onRefresh={() => { void run(); }} tintColor={c.accent} colors={[c.accent]} /> })}
    </View>
  );
}
