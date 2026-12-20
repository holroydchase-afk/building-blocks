// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-6 Toast: a short message over the screen, one at a time with a queue. ToastProvider goes once at the app root;
// useToast() gives show and dismiss. A toast is never the only place information lives.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Txt } from '../kit';
import { useTabBarSpace } from '../tabBarSpace';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { FOCUS, STATE, Z } from '../tokensExtra';

const DEFAULT_MS = 5000;
const TOAST_MAX = 420;
const TEXT_MIN = 120;

export type ToastTone = 'info' | 'good' | 'danger';
export interface ToastOptions {
  text: string;
  /** `danger` is announced at once (assertive); the others politely. */
  tone?: ToastTone;
  action?: { label: string; onPress: () => void };
  /** Milliseconds on screen (default 5000). 0 stays until dismissed. With a screen reader on it stays (not on the web, where that signal is unreliable; hover or focus pauses it there). Without a number, a toast with an action or a danger tone stays until dismissed. */
  durationMs?: number;
}
export interface ToastApi { show: (o: ToastOptions) => string; dismiss: (id: string) => void }

interface Item extends ToastOptions { id: string }
const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast needs a ToastProvider');
  return api;
}

export function ToastProvider({ children, closeLabel = 'Close' }: { children?: ReactNode; closeLabel?: string }) {
  const [queue, setQueue] = useState<Item[]>([]);
  const alive = useRef(true);
  const count = useRef(0);
  const space = useTabBarSpace();
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const show = useCallback((o: ToastOptions) => {
    const id = `toast-${++count.current}`;
    if (alive.current) setQueue((q) => [...q, { ...o, id }]);
    return id;
  }, []);
  const dismiss = useCallback((id: string) => { if (alive.current) setQueue((q) => q.filter((i) => i.id !== id)); }, []);
  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  const current = queue[0];
  return (
    <ToastContext.Provider value={api}>
      {children}
      {current ? (
        <SafeAreaView edges={['bottom']} testID="toast-layer" pointerEvents="box-none" style={[styles.layer, { paddingBottom: space + SPACE.md }]}>
          <ToastView key={current.id} item={current} closeLabel={closeLabel} dismiss={dismiss} />
        </SafeAreaView>
      ) : null}
    </ToastContext.Provider>
  );
}

function ToastView({ item, closeLabel, dismiss }: { item: Item; closeLabel: string; dismiss: (id: string) => void }) {
  const { extras, screenReader } = useTheme();
  const { id, text, tone = 'info', action } = item;
  // Time-boxing (CS-21, CS-22): a screen reader on keeps it until dismissed; else an explicit durationMs wins; else an action or
  // a danger tone stays until dismissed and a plain info toast lasts DEFAULT_MS. The Close button is always there.
  const explicit = item.durationMs !== undefined && Number.isFinite(item.durationMs) && item.durationMs >= 0 ? item.durationMs : undefined;
  // react-native-web's isScreenReaderEnabled() always resolves true, so on the web that signal is not trusted (QA-R6);
  // hovering or focusing the toast pauses its timer instead (WCAG 2.2.1).
  const holdForReader = screenReader && Platform.OS !== 'web';
  const total = holdForReader ? 0 : explicit ?? (action || tone === 'danger' ? 0 : DEFAULT_MS);
  const left = useRef(total);
  const since = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = useCallback(() => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } }, []);
  const run = useCallback(() => {
    stop();
    if (total === 0) return;
    since.current = Date.now();
    timer.current = setTimeout(() => dismiss(id), left.current);
  }, [dismiss, id, stop, total]);
  const pause = useCallback(() => {
    if (!timer.current) return;
    left.current = Math.max(0, left.current - (Date.now() - since.current));
    stop();
  }, [stop]);
  useEffect(() => { run(); return stop; }, [run, stop]);
  // VoiceOver ignores live regions, so on iPhone the words are also announced (Android and the web read the region).
  useEffect(() => { if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text); }, [text]);
  return (
    <View
      testID="toast"
      onFocus={pause}
      onBlur={run}
      onPointerEnter={pause}
      onPointerLeave={run}
      style={[styles.toast, { backgroundColor: extras.inverseSurface }]}
    >
      <View style={styles.text} accessible accessibilityRole={tone === 'danger' ? 'alert' : undefined} accessibilityLiveRegion={tone === 'danger' ? 'assertive' : 'polite'}>
        <Txt style={{ color: extras.inverseInk }}>{text}</Txt>
      </View>
      <View style={styles.buttons}>
        {action ? <ToastButton label={action.label} color={extras.inverseAccent} onPress={() => { action.onPress(); dismiss(id); }} /> : null}
        <ToastButton label={closeLabel} color={extras.inverseInk} onPress={() => dismiss(id)} />
      </View>
    </View>
  );
}

function ToastButton({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  const { minTarget, os, extras } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = os === 'web' ? { borderWidth: FOCUS.width, borderColor: focused ? extras.inverseAccent : 'transparent' } : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [styles.button, { minHeight: minTarget, minWidth: minTarget }, ring, pressed ? { opacity: STATE.pressedOpacity } : null]}
    >
      <Txt emphasized style={{ color }}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: Z.toast, paddingHorizontal: SPACE.lg },
  // One row when it fits (words left, buttons right), centred and at most TOAST_MAX wide; the buttons wrap under the
  // words only when the words would get less than TEXT_MIN (a toast under about 280 px, or very large text). UXR-R1.
  toast: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: TOAST_MAX, borderRadius: RADIUS.medium, padding: SPACE.lg, gap: SPACE.sm },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: TEXT_MIN },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: SPACE.sm, marginStart: 'auto' },
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.md, borderRadius: RADIUS.small },
});
