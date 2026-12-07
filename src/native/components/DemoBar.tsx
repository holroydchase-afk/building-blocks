// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// DemoBar: a slim "this is a demo" bar for the top of a public demo. Collapsed it is one row: an optional way back, a badge, a short
// note and Details. Details opens a drawer that pushes the page down and holds whatever the app puts in it (the standard copy, a reset
// button, a way back). A sibling of Banner; the app owns every word.
import React, { useEffect, useId, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { pressedStyle, SystemIcon, Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

export interface DemoBarProps {
  /** The way back, shown only with `onBack` ("Portfolio" is drawn "← Portfolio"). */
  backLabel?: string;
  onBack?: () => void;
  /** The badge word, real capitals. */
  badge?: string;
  /** Shown from 600 wide. */
  note?: string;
  /** Shown from 430 wide when the full note will not fit; below that no note is shown. */
  shortNote?: string;
  detailsLabel?: string;
  /** The toggle's spoken name. */
  detailsA11yLabel?: string;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** A headline at the top of the drawer, for example after a reset. */
  restoredMessage?: string;
  /** The drawer's content. */
  children?: React.ReactNode;
  testID?: string;
}

export function DemoBar({
  backLabel, onBack, badge = 'DEMO', note, shortNote, detailsLabel = 'Details', detailsA11yLabel = 'Demo details',
  expanded: given, defaultExpanded = false, onExpandedChange, restoredMessage, children, testID = 'demo-bar',
}: DemoBarProps) {
  const { c, os, minTarget } = useTheme();
  // The bar's own width: on a laptop it sits in a phone-wide column, not the whole window.
  const [width, setWidth] = useState(useWindowDimensions().width);
  const [own, setOwn] = useState(defaultExpanded);
  const expanded = given ?? own;
  const set = (next: boolean) => { if (given === undefined) setOwn(next); onExpandedChange?.(next); };
  const drawerId = `${useId().replace(/:/g, '')}-details`;
  const toggleRef = useRef<React.ComponentRef<typeof Pressable>>(null);
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);

  // Esc closes the drawer and puts focus back on Details (WAI-ARIA disclosure).
  useEffect(() => {
    if (Platform.OS !== 'web' || !expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      set(false);
      (toggleRef.current as unknown as { focus?: () => void } | null)?.focus?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `set` only reads props that are in the dependency list
  }, [expanded, given, onExpandedChange]);

  const shown = width >= 600 ? (note ?? shortNote) : width >= 430 ? (shortNote ?? null) : null;
  return (
    <View testID={testID} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} role="region" aria-label="Demo"
      // The divider is an inset shadow so the bar keeps its one-target height.
      style={{ backgroundColor: c.surface, boxShadow: `inset 0 -1px 0 ${c.line}` } as object}>
      <View testID={`${testID}-row`} style={[styles.row, { minHeight: minTarget, maxHeight: minTarget }]}>
        {onBack ? (
          <Pressable role="link" aria-label={backLabel} onPress={onBack}
            style={({ pressed }) => [styles.back, { minHeight: minTarget, borderRightColor: c.line }, pressedStyle(os, pressed)]}>
            <Txt>← {backLabel}</Txt>
          </Pressable>
        ) : null}
        <Pressable ref={toggleRef} role="button" aria-label={detailsA11yLabel} aria-expanded={expanded} aria-controls={drawerId}
          accessibilityState={{ expanded }} onPress={() => set(!expanded)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={({ pressed }) => [styles.toggle, { minHeight: minTarget }, pressedStyle(os, pressed), ring]}>
          <View style={[styles.badge, { borderColor: c.ink }]}>
            <Txt variant="headline" style={styles.badgeText}>{badge}</Txt>
          </View>
          {shown ? <Txt tone="muted" numberOfLines={1} style={styles.note}>{shown}</Txt> : null}
          <View style={styles.details}>
            <Txt>{detailsLabel}</Txt>
            <View aria-hidden style={expanded ? styles.open : undefined}>
              <SystemIcon icon={{ sf: 'chevron.down', md: 'expand_more' }} color={c.ink} size={16} />
            </View>
          </View>
        </Pressable>
      </View>
      {expanded ? (
        <View nativeID={drawerId} testID={`${testID}-drawer`} style={[styles.drawer, { borderTopColor: c.line }]}>
          {restoredMessage ? <Txt variant="headline">{restoredMessage}</Txt> : null}
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  back: { justifyContent: 'center', paddingHorizontal: SPACE.md, borderRightWidth: StyleSheet.hairlineWidth },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingLeft: SPACE.sm, paddingRight: SPACE.md },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: SPACE.sm },
  badgeText: { letterSpacing: 0.8 },
  note: { flexShrink: 1 },
  details: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  open: { transform: [{ rotate: '180deg' }] },
  drawer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md, gap: SPACE.sm, maxWidth: 640 },
});
