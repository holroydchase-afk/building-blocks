// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-12 Slider: pick a number in a range by dragging, tapping, swiping up or down with a screen reader, or the arrow keys.
import React, { useEffect, useState } from 'react';
import { I18nManager, PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';

/** Sizes a preset might raise, in one place. The touch area itself is theme.minTarget tall and the full width. */
const TRACK_HEIGHT = 6;
const THUMB_SIZE = 28;
const PAGE_STEPS = 10;

export interface SliderProps {
  /** Drawn above the slider and spoken as its name. */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Default 1. */
  step?: number;
  /** The value in words ("40 percent"): drawn at the right and spoken. Default: the number. */
  valueText?: (value: number) => string;
  disabled?: boolean;
  testID?: string;
}

interface KeyEvent { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }

/** Round away float noise from a step like 0.1 (0.30000000000000004 becomes 0.3). */
const clean = (n: number) => Number(n.toPrecision(12));

export function Slider({ label, value, onChange, min, max, step = 1, valueText, disabled, testID }: SliderProps) {
  const { c, extras, os, minTarget } = useTheme();
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const rtl = I18nManager.isRTL;
  const span = max - min;
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const now = clamp(value);
  const frac = span > 0 ? (now - min) / span : 0;
  const text = valueText ? valueText(now) : String(now);
  const room = Math.max(0, width - THUMB_SIZE);

  // The latest props for the gesture, which is created once.
  const [live] = useState(() => ({ now, onChange, disabled, room, rtl, min, max, step, startX: 0 }));
  useEffect(() => { Object.assign(live, { now, onChange, disabled, room, rtl, min, max, step }); });

  const set = (next: number) => {
    const l = live;
    const snapped = clean(Math.min(l.max, Math.max(l.min, next)));
    if (snapped !== l.now) l.onChange(snapped);
  };
  const fromX = (x: number) => {
    const l = live;
    if (!(l.room > 0) || !(l.max > l.min)) return;
    const raw = Math.min(1, Math.max(0, (x - THUMB_SIZE / 2) / l.room));
    const f = l.rtl ? 1 - raw : raw;
    const steps = Math.round((f * (l.max - l.min)) / l.step);
    set(l.min + steps * l.step);
  };
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !live.disabled,
    onMoveShouldSetPanResponder: () => !live.disabled,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { live.startX = e.nativeEvent.locationX; fromX(live.startX); },
    onPanResponderMove: (_e, g) => fromX(live.startX + g.dx),
  }));

  const by = (n: number) => { if (!disabled) set(now + n); };
  const keyDown = (e: KeyEvent) => {
    if (disabled) return;
    const k = e.key ?? e.nativeEvent?.key;
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    const to = k === forward || k === 'ArrowUp' ? now + step : k === back || k === 'ArrowDown' ? now - step
      : k === 'PageUp' ? now + step * PAGE_STEPS : k === 'PageDown' ? now - step * PAGE_STEPS : k === 'Home' ? min : k === 'End' ? max : null;
    if (to === null) return;
    e.preventDefault?.();
    set(to);
  };

  const fillColor = disabled ? extras.disabledInk : c.accent;
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const thumbLeft = (rtl ? 1 - frac : frac) * room;
  const fillStyle = rtl ? { right: THUMB_SIZE / 2 } : { left: THUMB_SIZE / 2 };
  const webProps = os === 'web'
    ? { role: 'slider' as const, tabIndex: (disabled ? -1 : 0) as 0 | -1, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': now, 'aria-valuetext': text, 'aria-disabled': !!disabled, onKeyDown: keyDown, onFocus: () => setFocused(true), onBlur: () => setFocused(false) }
    : null;
  return (
    <View style={styles.root}>
      <View style={styles.words}>
        <Txt variant="headline" style={styles.label}>{label}</Txt>
        <Txt variant="body">{text}</Txt>
      </View>
      <View
        testID={testID}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now, text }}
        accessibilityState={{ disabled: !!disabled }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => { const a = e.nativeEvent.actionName; if (a === 'increment') by(step); else if (a === 'decrement') by(-step); }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        {...webProps}
        {...pan.panHandlers}
        style={[styles.area, { minHeight: minTarget }, ring]}
      >
        <View testID={sub('track')} pointerEvents="none" style={[styles.track, { backgroundColor: extras.track }]} />
        <View testID={sub('fill')} pointerEvents="none" style={[styles.track, styles.fill, fillStyle, { width: frac * room, backgroundColor: fillColor }]} />
        <View testID={sub('thumb')} pointerEvents="none" style={[styles.thumb, { left: thumbLeft, backgroundColor: fillColor, borderColor: c.bg }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACE.xs },
  words: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: SPACE.md },
  label: { flexShrink: 1 },
  area: { justifyContent: 'center' },
  track: { position: 'absolute', left: 0, right: 0, height: TRACK_HEIGHT, borderRadius: RADIUS.pill },
  fill: { right: undefined },
  thumb: { position: 'absolute', width: THUMB_SIZE, height: THUMB_SIZE, borderRadius: RADIUS.pill, borderWidth: 2 },
});
