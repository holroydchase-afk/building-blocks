// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useId, useRef, useState, type ReactNode } from 'react';
import { I18nManager, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';
import { FOCUS } from '../tokensExtra';
import { RADIUS, SPACE } from '../tokens';
import type { Icon } from '../IconProvider';
import { SystemIcon, pressedStyle } from '../kit';
import { focusInto } from './_internal/focus';

export type TabItem = { key: string; label: string; icon?: Icon; badge?: number; disabled?: boolean };
export type TabsProps = {
  tabs: readonly TabItem[];
  value: string;
  onChange: (key: string) => void;
  variant?: 'underline' | 'segmented';
  /** Draws the active tab's panel. Only the active tab is ever drawn. */
  renderPanel?: (key: string) => ReactNode;
  testID?: string;
};

const MARK = 2;
const CLEAR = 'transparent';

/** What a badge shows and says: a whole number above 0 ("99+" over 99), otherwise nothing. */
const badgeText = (n: number | undefined): string | null => {
  const k = typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) : 0;
  return k > 0 ? (k > 99 ? '99+' : String(k)) : null;
};

const ring = (color: string) => ({ outlineStyle: 'solid', outlineWidth: FOCUS.width, outlineOffset: -FOCUS.width, outlineColor: color }) as ViewStyle;

type KeyEvent = { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void };

/** In-screen tabs: a strip of tabs that scrolls sideways when it overflows, and an optional panel for the active one.
 *  The active tab is marked by a heavier word plus an underline (or a filled pill), never colour alone. A badge number
 *  is spoken after the name ("Inbox, 3"). On the web the arrow keys, Home and End move and select, and only the active
 *  tab is in the tab order. For the app-level bar use the App tab bar, not this. */
export function Tabs({ tabs, value, onChange, variant = 'underline', renderPanel, testID }: TabsProps) {
  const { c, os, minTarget, extras, text: type } = useTheme();
  const [focused, setFocused] = useState<string | null>(null);
  const baseId = useId();
  const nodes = useRef<Record<string, unknown>>({});
  const web = os === 'web';
  const segmented = variant === 'segmented';
  const active = tabs.find((t) => t.key === value);
  // The one web tab stop: the selected tab when enabled, else the first enabled tab, else none.
  const stopKey = active && !active.disabled ? active.key : tabs.find((t) => !t.disabled)?.key;
  const idOf = (key: string) => `${baseId}-${key}`;
  const sub = (name: string) => (testID ? `${testID}-${name}` : undefined);

  const go = (to: number) => {
    const t = tabs[to];
    if (!t) return;
    onChange(t.key);
    focusInto(nodes.current[t.key]);
  };
  const onKey = (i: number) => (e: KeyEvent) => {
    const k = e.nativeEvent?.key ?? e.key;
    const flip = I18nManager.isRTL ? -1 : 1;
    // Roving skips disabled tabs: step the same way until an enabled one (or back where we started).
    const step = (from: number, dir: number) => {
      for (let n = 1; n <= tabs.length; n += 1) {
        const j = (from + dir * n + tabs.length * n) % tabs.length;
        if (!tabs[j]?.disabled) return j;
      }
      return null;
    };
    const firstOn = tabs.findIndex((t) => !t.disabled);
    const lastOn = tabs.map((t) => !t.disabled).lastIndexOf(true);
    const to = k === 'ArrowRight' ? step(i, flip)
      : k === 'ArrowLeft' ? step(i, -flip)
      : k === 'Home' ? (firstOn < 0 ? null : firstOn) : k === 'End' ? (lastOn < 0 ? null : lastOn) : null;
    if (to === null) return;
    e.preventDefault?.();
    go(to);
  };

  const strip = (
    <ScrollView
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      role="tablist"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={segmented ? styles.segContent : undefined}
      style={segmented ? undefined : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}
    >
      {tabs.map((t, i) => {
        const on = t.key === value;
        const n = badgeText(t.badge);
        const off = !!t.disabled;
        const ink = off ? extras.disabledInk : segmented ? (on ? c.accentInk : c.ink) : (on ? c.ink : c.muted);
        return (
          <Pressable
            key={t.key}
            ref={(node) => { nodes.current[t.key] = node; }}
            nativeID={idOf(t.key)}
            testID={sub(`tab-${t.key}`)}
            accessibilityRole="tab"
            accessibilityLabel={n ? `${t.label}, ${n}` : t.label}
            accessibilityState={off ? { selected: on, disabled: true } : { selected: on }}
            aria-selected={on}
            {...(web ? { tabIndex: t.key === stopKey ? 0 : -1, onKeyDown: onKey(i), onFocus: () => setFocused(t.key), onBlur: () => setFocused((k) => (k === t.key ? null : k)) } : {})}
            disabled={off || undefined}
            onPress={() => { if (!off) onChange(t.key); }}
            android_ripple={{ color: c.line }}
            style={({ pressed }) => [
              styles.tab,
              { minHeight: minTarget, minWidth: minTarget, ...pressedStyle(os, pressed, { disabled: off }) },
              segmented
                ? { backgroundColor: off ? (on ? extras.disabledFill : CLEAR) : on ? c.accent : CLEAR, borderRadius: RADIUS.pill }
                : { borderBottomWidth: MARK, borderBottomColor: on ? c.accent : CLEAR },
              // A11Y-FIX-7: the active segmented tab is filled with the accent, where the usual ring would vanish, so its
              // outline is the accent's own text colour (focusRingOnAccent, 3:1 or more on the accent).
              web && focused === t.key ? ring(segmented && on && !off ? extras.focusRingOnAccent : extras.focusRing) : null,
            ]}
          >
            {t.icon ? <SystemIcon icon={t.icon} color={ink} size={20} /> : null}
            <Text style={[type('body', on), { color: ink }]}>{t.label}</Text>
            {n ? (
              <View style={[styles.badge, { backgroundColor: on && segmented ? c.accentInk : c.accent }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
                <Text style={[type('caption1', true), { color: on && segmented ? c.accent : c.accentInk }]}>{n}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <View>
      {segmented ? <View style={[styles.track, { backgroundColor: c.accentSoft, borderColor: c.tabLine }]}>{strip}</View> : strip}
      {renderPanel && active ? (
        <View testID={sub('panel')} role="tabpanel" accessibilityLabel={active.label} aria-labelledby={idOf(active.key)} style={styles.panel}>
          {renderPanel(active.key)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.sm, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
  badge: { minWidth: SPACE.xl, paddingHorizontal: SPACE.sm, borderRadius: RADIUS.pill, alignItems: 'center' },
  track: { borderWidth: StyleSheet.hairlineWidth, borderRadius: RADIUS.pill, padding: SPACE.xs, overflow: 'hidden' },
  segContent: { gap: SPACE.xs },
  panel: { paddingTop: SPACE.lg },
});
