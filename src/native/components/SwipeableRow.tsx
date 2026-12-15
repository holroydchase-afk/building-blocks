// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-26 Swipeable row: swipe a row to reveal its actions. A swipe is never the only way: the same actions are screen reader
// custom actions and a "More" button. Core PanResponder and Animated only (no gesture-handler, no reanimated).
import React, { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, I18nManager, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Txt, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { FOCUS } from '../tokensExtra';

/** Sizes a preset might raise, in one place. Each revealed button is this wide (and theme.minTarget tall). */
const ACTION_WIDTH = 88;
/** A move this far sideways, and more sideways than up or down, starts a swipe. */
const START_DISTANCE = 8;

export interface SwipeAction {
  /** Visible words on the button and the screen reader action's name. */
  label: string;
  onPress: () => void;
  /** 'danger' fills the button with the danger colour. */
  tone?: 'danger';
}

export interface SwipeableRowProps {
  /** The row's own content. A screen reader reads it as one item that also offers the actions. */
  children?: ReactNode;
  actions: SwipeAction[];
  /** Name of the always-available button that opens the actions. Default "More". */
  moreLabel?: string;
  /** Show the "More" button always. It already shows with a screen reader and on the web; React Native cannot detect switch access, so an app that supports it sets this. */
  showMore?: boolean;
  testID?: string;
}

function ActionButton({ action, onPress, testID }: { action: SwipeAction; onPress: () => void; testID?: string }) {
  const { c, os, minTarget } = useTheme();
  const [focused, setFocused] = useState(false);
  const danger = action.tone === 'danger';
  const fill = danger ? c.danger : c.accent;
  const ink = danger ? c.onDanger : c.accentInk;
  // A11Y-FIX-5: the button is filled with the accent or danger colour, so the usual focus ring (derived from the accent)
  // would vanish on it. On the web the ring is the button's own text colour, which already reads 4.5:1 on that fill.
  // Clear but the same width at rest, so focusing never shifts the words. Phones keep their own focus look.
  const ring = os === 'web' ? { borderWidth: FOCUS.width, borderColor: focused ? ink : 'transparent' } : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.action, { minHeight: minTarget, backgroundColor: fill }, ring]}
    >
      <Txt variant="headline" style={{ color: ink }}>{action.label}</Txt>
    </Pressable>
  );
}

function MoreButton({ label, open, onPress, testID }: { label: string; open: boolean; onPress: () => void; testID?: string }) {
  const { minTarget, os } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      // A11Y-P2-2: react-native-web drops accessibilityState, so the web gets aria-expanded itself. Phones keep accessibilityState.
      {...(os === 'web' ? { 'aria-expanded': open } : null)}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.more, { minHeight: minTarget, minWidth: minTarget }, ring]}
    >
      <Txt variant="headline" tone="accent">{label}</Txt>
    </Pressable>
  );
}

export function SwipeableRow({ children, actions, moreLabel = 'More', showMore, testID }: SwipeableRowProps) {
  const { c, os, motion, reduceMotion } = useTheme();
  const rtl = I18nManager.isRTL;
  const dir = rtl ? -1 : 1; // +1 when the actions sit on the right and a swipe goes left
  const reveal = actions.length * ACTION_WIDTH;
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [screenReader, setScreenReader] = useState(false);
  const [x] = useState(() => new Animated.Value(0));
  // The latest values for the gesture, which is created once.
  const [live] = useState(() => ({ open, reveal, dir, reduceMotion, duration: 0, native: false, amount: 0 }));
  useEffect(() => { Object.assign(live, { open, reveal, dir, reduceMotion, duration: motion('base').duration, native: os !== 'web' }); });

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isScreenReaderEnabled?.()?.then((on) => { if (alive) setScreenReader(!!on); }, () => {});
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', (on: boolean) => { if (alive) setScreenReader(!!on); });
    return () => { alive = false; sub?.remove?.(); };
  }, []);

  const settle = (toOpen: boolean) => {
    const l = live;
    const target = 0 - (toOpen ? l.reveal : 0) * l.dir;
    Object.assign(l, { amount: toOpen ? l.reveal : 0 });
    setOpen(toOpen);
    if (toOpen) setRevealed(true);
    if (l.reduceMotion || l.duration === 0) {
      x.setValue(target);
      if (!toOpen) setRevealed(false);
      return;
    }
    Animated.timing(x, { toValue: target, duration: l.duration, useNativeDriver: l.native }).start(() => { if (!toOpen) setRevealed(false); });
  };

  const [pan] = useState(() => {
    const amountFor = (dx: number) => {
      const l = live;
      return Math.min(l.reveal, Math.max(0, (l.open ? l.reveal : 0) - dx * l.dir));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false, // a plain tap goes to the children
      onMoveShouldSetPanResponder: (_e, g) => live.reveal > 0 && Math.abs(g.dx) > START_DISTANCE && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_e, g) => {
        const a = amountFor(g.dx);
        Object.assign(live, { amount: a });
        setRevealed(true);
        x.setValue(0 - a * live.dir);
      },
      onPanResponderRelease: (_e, g) => settle(amountFor(g.dx) > live.reveal / 2),
      onPanResponderTerminate: () => settle(live.amount > live.reveal / 2),
    });
  });

  const run = (action: SwipeAction) => { action.onPress(); settle(false); };
  const showMoreButton = !!showMore || screenReader || os === 'web';
  return (
    <View testID={testID} style={styles.clip}>
      {revealed && actions.length ? (
        <View style={[styles.actions, rtl ? styles.left : styles.right, { width: reveal }]}>
          {actions.map((a, i) => <ActionButton key={`${i}-${a.label}`} testID={testID ? `${testID}-action-${i}` : undefined} action={a} onPress={() => run(a)} />)}
        </View>
      ) : null}
      <Animated.View
        testID={testID ? `${testID}-row` : undefined}
        {...pan.panHandlers}
        style={[styles.row, { backgroundColor: c.bg, transform: [{ translateX: x }] }]}
      >
        <View
          testID={testID ? `${testID}-content` : undefined}
          accessible
          accessibilityActions={actions.map((a) => ({ name: a.label, label: a.label }))}
          onAccessibilityAction={(e) => { const a = actions.find((it) => it.label === e.nativeEvent.actionName); if (a) run(a); }}
          style={styles.content}
        >
          {children}
        </View>
        {showMoreButton && actions.length ? <MoreButton testID={testID ? `${testID}-more` : undefined} label={moreLabel} open={open} onPress={() => settle(!open)} /> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { alignSelf: 'stretch', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  content: { flex: 1 },
  more: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.sm },
  actions: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row' },
  right: { right: 0 },
  left: { left: 0 },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.sm },
});
