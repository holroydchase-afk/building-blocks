// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-30..TK-34 RangeSlider: pick a low and a high number in a range, with two handles (drag, tap, swipe with a screen reader, or the keys).
import React, { useEffect, useState } from 'react';
import { I18nManager, PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';

const TRACK_HEIGHT = 6;
const THUMB_SIZE = 28;
const PAGE_STEPS = 10;

export interface RangeSliderProps {
  /** Drawn above the slider and spoken as its name ("<label>, lowest" and "<label>, highest"). */
  label: string;
  low: number;
  high: number;
  onChange: (low: number, high: number) => void;
  min: number;
  max: number;
  /** Default 1. Values snap to the grid counted from `min`. */
  step?: number;
  /** The least distance between the handles. Default: one step. */
  minGap?: number;
  /** A value in words ("$40K"): drawn and spoken. Default: the number. */
  format?: (value: number) => string;
  disabled?: boolean;
  testID?: string;
}

type Which = 'low' | 'high';
interface KeyEvent { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }

/** Round away float noise from a step like 0.1 (0.30000000000000004 becomes 0.3). */
const clean = (n: number) => Number(n.toPrecision(12));

export function RangeSlider({ label, low, high, onChange, min, max, step = 1, minGap, format, disabled, testID }: RangeSliderProps) {
  const { c, extras, os, minTarget } = useTheme();
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState<Which | null>(null);
  const ring = useWebFocusRing(focused !== null);
  const rtl = I18nManager.isRTL;
  const valid = max > min;
  const off = !!disabled || !valid;
  const st = step > 0 && Number.isFinite(step) ? step : 1;
  const gap = minGap !== undefined && minGap >= 0 && Number.isFinite(minGap) ? minGap : st;
  const span = max - min;
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const a = valid ? clamp(low) : min;
  const b = valid ? clamp(high) : min;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const show = format ?? String;
  const room = Math.max(0, width - THUMB_SIZE);
  const fracOf = (n: number) => (span > 0 ? (n - min) / span : 0);

  // The latest props for the gesture, which is created once.
  const [live] = useState(() => ({ lo, hi, onChange, off, room, rtl, min, max, st, gap, startX: 0, grabbed: 'low' as Which, sent: null as string | null }));
  useEffect(() => { Object.assign(live, { lo, hi, onChange, off, room, rtl, min, max, st, gap }); });
  // A new value from the parent starts a fresh move; until then the pair just sent is not sent twice.
  useEffect(() => { Object.assign(live, { sent: null }); }, [live, lo, hi]);

  /** Move one handle to `target` (snapped, limited by the other handle and minGap). `dir` stops a limit from pulling it backwards. */
  const move = (which: Which, target: number, dir = 0, snap = true) => {
    const l = live;
    if (l.off) return;
    const grid = snap ? clean(l.min + Math.round((target - l.min) / l.st) * l.st) : target;
    const t = Math.min(l.max, Math.max(l.min, grid));
    const cur = which === 'low' ? l.lo : l.hi;
    let v: number;
    if (which === 'low') {
      const limit = clean(l.hi - l.gap);
      if (limit < l.min) return;
      v = clean(Math.min(t, limit));
    } else {
      const limit = clean(l.lo + l.gap);
      if (limit > l.max) return;
      v = clean(Math.max(t, limit));
    }
    if (v === cur || (dir !== 0 && (v - cur) * dir < 0)) return;
    const pair: [number, number] = which === 'low' ? [v, l.hi] : [l.lo, v];
    const key = `${pair[0]}|${pair[1]}`;
    if (key === l.sent) return;
    Object.assign(l, { sent: key });
    l.onChange(pair[0], pair[1]);
  };
  const fromX = (x: number, which: Which) => {
    const l = live;
    if (!(l.room > 0) || !(l.max > l.min)) return;
    const raw = Math.min(1, Math.max(0, (x - THUMB_SIZE / 2) / l.room));
    move(which, l.min + (l.rtl ? 1 - raw : raw) * (l.max - l.min));
  };
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !live.off,
    onMoveShouldSetPanResponder: () => !live.off,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const l = live;
      if (l.off) return;
      l.startX = e.nativeEvent.locationX;
      const raw = l.room > 0 ? Math.min(1, Math.max(0, (l.startX - THUMB_SIZE / 2) / l.room)) : 0;
      const value = l.min + (l.rtl ? 1 - raw : raw) * (l.max - l.min);
      const dl = Math.abs(value - l.lo);
      const dh = Math.abs(value - l.hi);
      l.grabbed = l.lo === l.hi ? (value < l.lo ? 'low' : 'high') : dl <= dh ? 'low' : 'high';
      fromX(l.startX, l.grabbed);
    },
    onPanResponderMove: (_e, g) => fromX(live.startX + g.dx, live.grabbed),
  }));

  const by = (which: Which, n: number) => move(which, (which === 'low' ? live.lo : live.hi) + n, Math.sign(n));
  const keyDown = (which: Which) => (e: KeyEvent) => {
    if (off) return;
    const k = e.key ?? e.nativeEvent?.key;
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    const cur = which === 'low' ? lo : hi;
    let n: number | null = null;
    let dir = 0;
    if (k === forward || k === 'ArrowUp') { n = cur + st; dir = 1; }
    else if (k === back || k === 'ArrowDown') { n = cur - st; dir = -1; }
    else if (k === 'PageUp') { n = cur + st * PAGE_STEPS; dir = 1; }
    else if (k === 'PageDown') { n = cur - st * PAGE_STEPS; dir = -1; }
    else if (k === 'Home') { n = which === 'low' ? min : lo + gap; dir = -1; }
    else if (k === 'End') { n = which === 'low' ? hi - gap : max; dir = 1; }
    if (n === null) return;
    e.preventDefault?.();
    move(which, n, dir, k !== 'Home' && k !== 'End');
  };

  const ink = off ? extras.disabledInk : c.accent;
  const sub = (s: string) => (testID ? `${testID}-${s}` : undefined);
  const left = (n: number) => (rtl ? 1 - fracOf(n) : fracOf(n)) * room;
  const [fl, fh] = rtl ? [fracOf(hi), fracOf(lo)] : [fracOf(lo), fracOf(hi)];
  const fillStyle = { left: THUMB_SIZE / 2 + fl * room, width: (fh - fl) * room };
  const handleBox = Math.max(minTarget, THUMB_SIZE);

  const handle = (which: Which) => {
    const value = which === 'low' ? lo : hi;
    const text = show(value);
    const name = `${label}, ${which === 'low' ? 'lowest' : 'highest'}`;
    const webProps = os === 'web'
      ? { role: 'slider' as const, tabIndex: (off ? -1 : 0) as 0 | -1, 'aria-label': name, 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': value, 'aria-valuetext': text, 'aria-disabled': off, onKeyDown: keyDown(which), onFocus: () => setFocused(which), onBlur: () => setFocused(null) }
      : null;
    return (
      <View
        testID={sub(which)}
        accessible
        pointerEvents="none"
        accessibilityRole="adjustable"
        accessibilityLabel={name}
        accessibilityValue={{ min, max, now: value, text }}
        accessibilityState={{ disabled: off }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => { const act = e.nativeEvent.actionName; if (act === 'increment') by(which, st); else if (act === 'decrement') by(which, -st); }}
        {...webProps}
        style={[styles.handle, { width: handleBox, minHeight: minTarget, left: left(value) + THUMB_SIZE / 2 - handleBox / 2 }, focused === which ? ring : null]}
      >
        <View testID={sub(`${which}-thumb`)} style={[styles.thumb, { backgroundColor: ink, borderColor: c.bg }]} />
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.words}>
        <Txt variant="headline" style={[styles.label, off ? { color: c.muted } : null]}>{label}</Txt>
        <Txt variant="body" style={off ? { color: c.muted } : undefined}>{`${show(lo)} to ${show(hi)}`}</Txt>
      </View>
      <View
        testID={testID}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        style={[styles.area, { minHeight: minTarget }]}
      >
        <View testID={sub('track')} pointerEvents="none" style={[styles.track, { backgroundColor: off ? extras.disabledFill : extras.track }]} />
        <View testID={sub('fill')} pointerEvents="none" style={[styles.track, styles.fill, fillStyle, { backgroundColor: ink }]} />
        {handle('low')}
        {handle('high')}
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
  handle: { position: 'absolute', alignItems: 'center', justifyContent: 'center', top: 0 },
  thumb: { width: THUMB_SIZE, height: THUMB_SIZE, borderRadius: RADIUS.pill, borderWidth: 2 },
});
