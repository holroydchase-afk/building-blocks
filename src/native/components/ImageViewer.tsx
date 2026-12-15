// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-18 Image viewer: a full-screen look at one picture of several, with Previous and Next, zoom, and Close. Every gesture
// (swipe, pinch, double tap, drag down, and dragging a zoomed picture) has a visible button beside it. Built on react-native's own Modal for now.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { LABEL_SCALE_CAP, paletteFor, pinchZoom, RADIUS, sheetShouldClose, SPACE } from '../tokens';

/** Sizes a preset might raise, in one place. */
const ZOOM_SCALE = 2.5;
const SWIPE_DISTANCE = 50; // a sideways drag this far changes the picture
const TAP_SLOP = 10; // a touch that moves less than this is a tap
const DOUBLE_TAP_MS = 300;
const PINCH_IN = 1.25; // what a Zoom in press stands for (the smallest spread pinchZoom accepts)
const PINCH_OUT = 0.8;
/** A pan button moves a zoomed picture this share of the screen per press (A11Y-P2-13, WCAG 2.5.7). */
const PAN_STEP = 0.25;

export interface ImageViewerItem {
  id: string;
  source: ImageSourcePropType;
  /** What a screen reader says the picture shows. Required. */
  label: string;
}
export interface ImageViewerProps {
  visible: boolean;
  items: ImageViewerItem[];
  /** The picture shown. Out of range is clamped. */
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  closeLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  zoomInLabel?: string;
  zoomOutLabel?: string;
  /** The pan buttons shown while zoomed, a single-press alternative to dragging. "Pan left" shows more of the left side. */
  panLeftLabel?: string;
  panRightLabel?: string;
  panUpLabel?: string;
  panDownLabel?: string;
  /** The counter words; default "2 of 5". */
  counterText?: (position: number, total: number) => string;
  testID?: string;
}

const dist = (e: GestureResponderEvent): number => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};

interface Live { at: number; total: number; zoomed: boolean; x: number; y: number; onIndexChange: (i: number) => void; onClose: () => void; width: number; height: number }
interface Words { close: string; previous: string; next: string; zoomIn: string; zoomOut: string; panLeft: string; panRight: string; panUp: string; panDown: string }

type Palette = ReturnType<typeof paletteFor>;
function Button({ id, label, onPress, disabled, p, testID }: { id: string; label: string; onPress: () => void; disabled?: boolean; p: Palette; testID: string }) {
  const { minTarget, text } = useTheme();
  return (
    <Pressable
      testID={`${testID}-${id}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={() => { if (!disabled) onPress(); }}
      style={[styles.button, { minHeight: minTarget, minWidth: minTarget, backgroundColor: p.surface, borderColor: disabled ? p.line : p.muted }]}
    >
      <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[text('body', true), { color: disabled ? p.muted : p.ink }]}>{label}</Text>
    </Pressable>
  );
}

type Look = { at: number; zoomed: boolean; x: number; y: number };
/** How far a zoomed picture can move from the centre before its edge would leave the screen. */
const reachOf = (width: number, height: number) => ({ x: ((ZOOM_SCALE - 1) / 2) * width, y: ((ZOOM_SCALE - 1) / 2) * height });
interface Gesture { pinchStart: number; pinchLast: number; moved: boolean; lastTap: number }
function viewerPan(g: Gesture, l: Live, setView: (v: Look) => void) {
  const reach = (n: number, extent: number) => Math.max(-extent, Math.min(extent, n));
  const moveTo = (dx: number, dy: number) => {
    const max = reachOf(l.width, l.height);
    setView({ at: l.at, zoomed: true, x: reach(l.x + dx, max.x), y: reach(l.y + dy, max.y) });
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { g.pinchStart = dist(e); g.pinchLast = g.pinchStart; g.moved = false; },
    onPanResponderMove: (e, s) => {
      const d = dist(e);
      if (d > 0) { if (!g.pinchStart) g.pinchStart = d; g.pinchLast = d; g.moved = true; return; }
      if (Math.abs(s.dx) > TAP_SLOP || Math.abs(s.dy) > TAP_SLOP) g.moved = true;
    },
    onPanResponderRelease: (e, s) => {
      if (g.pinchStart > 0 && g.pinchLast > 0) {
        const next = pinchZoom(g.pinchLast / g.pinchStart, l.zoomed);
        setView({ at: l.at, zoomed: next, x: next ? l.x : 0, y: next ? l.y : 0 });
        return;
      }
      if (!g.moved) {
        const now = e.touchHistory.mostRecentTimeStamp;
        if (g.lastTap && now - g.lastTap <= DOUBLE_TAP_MS) { g.lastTap = 0; setView({ at: l.at, zoomed: !l.zoomed, x: 0, y: 0 }); } else g.lastTap = now;
        return;
      }
      if (l.zoomed) { moveTo(s.dx, s.dy); return; }
      if (Math.abs(s.dx) >= SWIPE_DISTANCE && Math.abs(s.dx) > Math.abs(s.dy)) {
        const to = l.at + (s.dx < 0 ? 1 : -1);
        if (to >= 0 && to < l.total) l.onIndexChange(to);
      } else if (sheetShouldClose(s.dy, s.vy)) l.onClose();
    },
  });
}

function Body({ items, at, onIndexChange, onClose, words, counterText, testID }: {
  items: ImageViewerItem[]; at: number; onIndexChange: (i: number) => void; onClose: () => void; words: Words;
  counterText: (n: number, total: number) => string; testID: string;
}) {
  const { os, theme, highContrast, text } = useTheme();
  const win = useWindowDimensions();
  const p = paletteFor(os, true, theme, highContrast); // always the dark palette: a picture is looked at on a dark scrim
  const item = items[at] as ImageViewerItem;
  const total = items.length;
  const counter = counterText(at + 1, total);

  // Zoom and pan belong to one picture: changing `at` starts afresh.
  const [view, setView] = useState<Look>({ at, zoomed: false, x: 0, y: 0 });
  const fresh = view.at === at;
  const zoomed = fresh && view.zoomed;
  const offset = fresh ? view : { x: 0, y: 0 };
  const setZoom = (z: boolean) => setView({ at, zoomed: z, x: 0, y: 0 });
  // A11Y-P2-13: while zoomed, labelled buttons move the picture a step at a time, so no drag is needed. A button whose
  // direction is already at the edge is disabled (still readable), like Previous and Next at the ends.
  const max = reachOf(win.width, win.height);
  const panBy = (dx: number, dy: number) => setView({
    at, zoomed: true,
    x: Math.max(-max.x, Math.min(max.x, offset.x + dx * PAN_STEP * win.width)),
    y: Math.max(-max.y, Math.min(max.y, offset.y + dy * PAN_STEP * win.height)),
  });

  // VoiceOver ignores live regions: on iPhone a change of picture is also announced.
  const shown = useRef(at);
  useEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`${item.label}, ${counter}`);
  }, [at, item.label, counter]);

  // The gesture's own bookkeeping (pinch distances, last tap) outlives re-renders; the responder is rebuilt when what it reads changes.
  const [gesture] = useState(() => ({ pinchStart: 0, pinchLast: 0, moved: false, lastTap: 0 }));
  const pan = useMemo(
    () => viewerPan(gesture, { at, total, zoomed, x: offset.x, y: offset.y, onIndexChange, onClose, width: win.width, height: win.height }, setView),
    [gesture, at, total, zoomed, offset.x, offset.y, onIndexChange, onClose, win.width, win.height],
  );

  return (
    <View testID={testID} role="dialog" aria-modal accessibilityViewIsModal accessibilityLabel={item.label} style={[styles.root, { backgroundColor: p.bg }]}>
      <SafeAreaView style={styles.fill}>
        <View style={styles.top}>
          <Text testID={`${testID}-counter`} style={[text('headline'), { color: p.ink }]}>{counter}</Text>
          <Button p={p} testID={testID} id="close" label={words.close} onPress={onClose} />
        </View>
        <View testID={`${testID}-pan`} style={styles.fill} {...pan.panHandlers}>
          <View testID={`${testID}-stage`} style={[styles.fill, { transform: [{ translateX: offset.x }, { translateY: offset.y }, { scale: zoomed ? ZOOM_SCALE : 1 }] }]}>
            <Image testID={`${testID}-image`} accessibilityIgnoresInvertColors accessible accessibilityRole="image" accessibilityLabel={item.label} source={item.source} resizeMode="contain" style={styles.fill} />
          </View>
        </View>
        <View style={styles.bottom}>
          <Button p={p} testID={testID} id="previous" label={words.previous} disabled={at <= 0} onPress={() => onIndexChange(at - 1)} />
          <Button p={p} testID={testID} id="zoom-out" label={words.zoomOut} disabled={!zoomed} onPress={() => setZoom(pinchZoom(PINCH_OUT, zoomed))} />
          <Button p={p} testID={testID} id="zoom-in" label={words.zoomIn} disabled={zoomed} onPress={() => setZoom(pinchZoom(PINCH_IN, zoomed))} />
          <Button p={p} testID={testID} id="next" label={words.next} disabled={at >= total - 1} onPress={() => onIndexChange(at + 1)} />
        </View>
        {zoomed ? (
          <View style={styles.pan}>
            <Button p={p} testID={testID} id="pan-left" label={words.panLeft} disabled={offset.x >= max.x} onPress={() => panBy(1, 0)} />
            <Button p={p} testID={testID} id="pan-up" label={words.panUp} disabled={offset.y >= max.y} onPress={() => panBy(0, 1)} />
            <Button p={p} testID={testID} id="pan-down" label={words.panDown} disabled={offset.y <= -max.y} onPress={() => panBy(0, -1)} />
            <Button p={p} testID={testID} id="pan-right" label={words.panRight} disabled={offset.x <= -max.x} onPress={() => panBy(-1, 0)} />
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

export function ImageViewer({
  visible, items, index, onIndexChange, onClose, closeLabel = 'Close', previousLabel = 'Previous', nextLabel = 'Next',
  zoomInLabel = 'Zoom in', zoomOutLabel = 'Zoom out', panLeftLabel = 'Pan left', panRightLabel = 'Pan right', panUpLabel = 'Pan up',
  panDownLabel = 'Pan down', counterText = (n, total) => `${n} of ${total}`, testID = 'viewer',
}: ImageViewerProps) {
  const open = visible && items.length > 0;
  const at = Math.max(0, Math.min(items.length - 1, Number.isFinite(index) ? Math.round(index) : 0));
  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {open ? (
        <Body items={items} at={at} onIndexChange={onIndexChange} onClose={onClose} counterText={counterText} testID={testID}
          words={{ close: closeLabel, previous: previousLabel, next: nextLabel, zoomIn: zoomInLabel, zoomOut: zoomOutLabel,
            panLeft: panLeftLabel, panRight: panRightLabel, panUp: panUpLabel, panDown: panDownLabel }} />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm, gap: SPACE.md },
  pan: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.lg, paddingBottom: SPACE.lg, gap: SPACE.sm },
  bottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', padding: SPACE.lg, gap: SPACE.sm },
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.lg, borderRadius: RADIUS.pill, borderWidth: 1 },
});
