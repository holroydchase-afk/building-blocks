// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The phone's accessibility settings as a small store. Every AccessibilityInfo call is optional-chained and wrapped, because
// react-native-web has only some of them. Listeners are attached only while something is subscribed.
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, PixelRatio } from 'react-native';

export interface SystemAccessibility {
  reduceMotion: boolean; boldText: boolean;
  /** iOS "darker system colors" or Android high text contrast. */
  increaseContrast: boolean;
  reduceTransparency: boolean; grayscale: boolean; invertColors: boolean; screenReader: boolean;
  /** The phone's text size multiplier, read when the snapshot is read (1 = default). */
  fontScale: number;
}

export interface SystemAccessibilityStore {
  get(): SystemAccessibility;
  subscribe(fn: () => void): () => void;
  /** Ask the phone again for every setting; resolves when all answers are in. Never rejects. */
  refresh(): Promise<void>;
}

type Flag = 'reduceMotion' | 'boldText' | 'reduceTransparency' | 'grayscale' | 'invertColors' | 'screenReader' | 'darker' | 'highText';
type Info = Record<string, unknown>;

const SOURCES: { flag: Flag; getter: string; event: string }[] = [
  { flag: 'reduceMotion', getter: 'isReduceMotionEnabled', event: 'reduceMotionChanged' },
  { flag: 'boldText', getter: 'isBoldTextEnabled', event: 'boldTextChanged' },
  { flag: 'reduceTransparency', getter: 'isReduceTransparencyEnabled', event: 'reduceTransparencyChanged' },
  { flag: 'grayscale', getter: 'isGrayscaleEnabled', event: 'grayscaleChanged' },
  { flag: 'invertColors', getter: 'isInvertColorsEnabled', event: 'invertColorsChanged' },
  { flag: 'screenReader', getter: 'isScreenReaderEnabled', event: 'screenReaderChanged' },
  { flag: 'darker', getter: 'isDarkerSystemColorsEnabled', event: 'darkerSystemColorsChanged' },
  { flag: 'highText', getter: 'isHighTextContrastEnabled', event: 'highTextContrastChanged' },
];

function readFontScale(): number {
  try {
    const s = PixelRatio?.getFontScale?.();
    return typeof s === 'number' && Number.isFinite(s) && s > 0 ? s : 1;
  } catch { return 1; }
}

export function createSystemAccessibility(info: unknown = AccessibilityInfo): SystemAccessibilityStore {
  const ai = (info ?? {}) as Info;
  const flags: Record<Flag, boolean> = {
    reduceMotion: false, boldText: false, reduceTransparency: false, grayscale: false, invertColors: false, screenReader: false, darker: false, highText: false,
  };
  const subs = new Set<() => void>();
  let removers: (() => void)[] = [];
  let snap: SystemAccessibility | null = null;

  const build = (fontScale: number): SystemAccessibility => ({
    reduceMotion: flags.reduceMotion, boldText: flags.boldText, increaseContrast: flags.darker || flags.highText,
    reduceTransparency: flags.reduceTransparency, grayscale: flags.grayscale, invertColors: flags.invertColors, screenReader: flags.screenReader, fontScale,
  });
  const get = (): SystemAccessibility => {
    const fs = readFontScale();
    if (!snap || snap.fontScale !== fs) snap = build(fs);
    return snap;
  };
  const set = (flag: Flag, v: unknown) => {
    const next = v === true;
    if (flags[flag] === next) return;
    flags[flag] = next;
    snap = null;
    [...subs].forEach((fn) => { try { fn(); } catch { /* a subscriber's error is its own */ } });
  };

  const attach = () => {
    for (const { flag, event } of SOURCES) {
      try {
        const add = ai['addEventListener'] as ((n: string, fn: (v: boolean) => void) => { remove?: () => void } | undefined) | undefined;
        const sub = add?.call(info, event, (v: boolean) => set(flag, v));
        if (sub && typeof sub.remove === 'function') removers.push(() => { try { sub.remove?.(); } catch { /* ignore */ } });
      } catch { /* not on this platform */ }
    }
  };
  const detach = () => { const r = removers; removers = []; r.forEach((f) => f()); };

  const refresh = async (): Promise<void> => {
    await Promise.all(SOURCES.map(async ({ flag, getter }) => {
      try {
        const fn = ai[getter] as (() => Promise<boolean>) | undefined;
        const v = await fn?.call(info);
        if (v !== undefined) set(flag, v);
      } catch { /* leave false */ }
    }));
  };

  return {
    get,
    refresh,
    subscribe(fn) {
      subs.add(fn);
      if (subs.size === 1) { attach(); void refresh(); }
      let done = false;
      return () => {
        if (done) return;
        done = true;
        subs.delete(fn);
        if (subs.size === 0) detach();
      };
    },
  };
}

let defaultStore: SystemAccessibilityStore | null = null;
/** The shared store over the real AccessibilityInfo, created on first use. */
export function getDefaultSystemAccessibility(): SystemAccessibilityStore {
  defaultStore ??= createSystemAccessibility();
  return defaultStore;
}

/** A store that never reads the phone (used when a theme opts out of following it). */
export const NO_SYSTEM_ACCESSIBILITY: SystemAccessibilityStore = (() => {
  const s: SystemAccessibility = {
    reduceMotion: false, boldText: false, increaseContrast: false, reduceTransparency: false, grayscale: false, invertColors: false, screenReader: false, fontScale: 1,
  };
  return { get: () => s, subscribe: () => () => {}, refresh: async () => {} };
})();

/** The phone's accessibility settings, live. Without a store it uses the shared one. */
export function useSystemAccessibility(store?: SystemAccessibilityStore): SystemAccessibility {
  const st = store ?? getDefaultSystemAccessibility();
  return useSyncExternalStore(st.subscribe, st.get, st.get);
}
