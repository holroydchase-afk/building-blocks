// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CF-7..CF-12 ButtonGroup: buttons that share one outer edge, with square inner corners and 1 pt dividers. With `value` it is a
// segmented toggle (radiogroup of radios, one selected); without it, attached actions (a group of buttons). The selected item
// is marked by a fill and a heavier word, never colour alone. On the web there is one tab stop and the arrow keys, Home and End
// move between items (the arrows flip in right-to-left).
import React, { useRef, useState } from 'react';
import { I18nManager, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import type { Icon } from '../IconProvider';
import { pressedStyle, SystemIcon, Txt } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';
import { focusInto } from './_internal/focus';

export interface ButtonGroupItem { key: string; label: string; icon?: Icon; disabled?: boolean; onPress?: () => void }
export interface ButtonGroupProps {
  /** The group's accessible name. */
  label: string;
  items: readonly ButtonGroupItem[];
  /** The selected key. Passing it (even when no key matches) makes the group a segmented toggle. */
  value?: string;
  onChange?: (key: string) => void;
  testID?: string;
}

const CLEAR = 'transparent';
const DIVIDER = 1;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;
type KeyEvent = { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void };

export function ButtonGroup({ label, items, value, onChange, testID = 'button-group' }: ButtonGroupProps) {
  const { c, os, minTarget, extras } = useTheme();
  const web = os === 'web';
  const toggle = value !== undefined;
  const [cursor, setCursor] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const nodes = useRef<Record<string, unknown>>({});
  // A new value (from a press, a key or the app) makes the selected item the tab stop again.
  const [seenValue, setSeenValue] = useState(value);
  if (seenValue !== value) { setSeenValue(value); setCursor(null); }

  if (items.length === 0) return null;
  const enabled = (i: number) => !items[i]?.disabled;
  const firstEnabled = items.findIndex((it) => !it.disabled);
  const cursorAt = items.findIndex((it) => it.key === cursor && !it.disabled);
  const selectedAt = toggle ? items.findIndex((it) => it.key === value && !it.disabled) : -1;
  const active = cursorAt >= 0 ? cursorAt : selectedAt >= 0 ? selectedAt : firstEnabled;

  const go = (to: number) => {
    const it = items[to];
    if (!it) return;
    setCursor(it.key);
    if (toggle && it.key !== value) onChange?.(it.key);
    focusInto(nodes.current[it.key]);
  };
  const step = (from: number, dir: 1 | -1): number => {
    for (let n = 1; n <= items.length; n += 1) {
      const i = (from + dir * n + items.length * n) % items.length;
      if (enabled(i)) return i;
    }
    return -1;
  };
  const onKey = (from: number) => (e: KeyEvent) => {
    const k = e.nativeEvent?.key ?? e.key;
    const flip = I18nManager.isRTL ? -1 : 1;
    let to = -1;
    if (k === 'ArrowRight') to = step(from, flip as 1 | -1);
    else if (k === 'ArrowLeft') to = step(from, -flip as 1 | -1);
    else if (k === 'Home') to = firstEnabled;
    else if (k === 'End') to = items.length - 1 - [...items].reverse().findIndex((it) => !it.disabled);
    else return;
    e.preventDefault?.();
    if (to >= 0 && to < items.length && enabled(to)) go(to);
  };

  const last = items.length - 1;
  return (
    <View
      testID={testID}
      accessibilityRole={toggle ? 'radiogroup' : 'group'}
      accessibilityLabel={label}
      style={[styles.group, { borderColor: c.tabLine, borderRadius: RADIUS.medium }]}
    >
      {items.map((it, i) => {
        const on = toggle && it.key === value;
        const ink = on ? c.accentInk : it.disabled ? c.muted : c.ink;
        const corners: ViewStyle = {
          borderTopStartRadius: i === 0 ? RADIUS.medium : 0, borderBottomStartRadius: i === 0 ? RADIUS.medium : 0,
          borderTopEndRadius: i === last ? RADIUS.medium : 0, borderBottomEndRadius: i === last ? RADIUS.medium : 0,
        };
        return (
          <Pressable
            key={it.key}
            ref={(n) => { nodes.current[it.key] = n; }}
            testID={`${testID}-item-${it.key}`}
            accessibilityRole={toggle ? 'radio' : 'button'}
            accessibilityLabel={it.label}
            accessibilityState={{ selected: on, disabled: !!it.disabled }}
            {...(toggle ? { 'aria-checked': on } : null)}
            disabled={it.disabled || undefined}
            {...(web ? { tabIndex: i === active ? 0 : -1, onKeyDown: onKey(i), onFocus: () => { setCursor(it.key); setFocused(it.key); }, onBlur: () => setFocused((k) => (k === it.key ? null : k)) } : null)}
            onPress={() => {
              if (it.disabled) return;
              if (toggle) { setCursor(it.key); if (it.key !== value) onChange?.(it.key); } else it.onPress?.();
            }}
            android_ripple={{ color: c.line }}
            style={({ pressed }) => [
              styles.item, { minHeight: minTarget, minWidth: minTarget }, corners,
              // Phones: the 1 pt divider is this item's start edge. The web draws it as its own line (below) so the ring can own the edge.
              i > 0 && !web ? { borderStartWidth: DIVIDER, borderStartColor: c.tabLine } : null,
              { backgroundColor: on ? c.accent : CLEAR, ...pressedStyle(os, pressed, { disabled: it.disabled }) },
              // The web ring is always FOCUS.width wide (clear when not focused), so focusing never shifts the words.
              web ? { borderWidth: FOCUS.width, borderColor: focused === it.key ? (on ? extras.focusRingOnAccent : extras.focusRing) : CLEAR } : null,
            ]}
          >
            {web && i > 0 ? <View testID={`${testID}-divider-${it.key}`} {...hidden} pointerEvents="none" style={[styles.divider, { backgroundColor: c.tabLine }]} /> : null}
            {it.icon ? <SystemIcon icon={it.icon} color={ink} size={20} /> : null}
            <Txt emphasized={on} style={[styles.word, { color: ink }]}>{it.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'stretch', borderWidth: 1 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.xs, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
  divider: { position: 'absolute', top: 0, bottom: 0, start: 0, width: DIVIDER },
  word: { textAlign: 'center', flexShrink: 1 },
});
