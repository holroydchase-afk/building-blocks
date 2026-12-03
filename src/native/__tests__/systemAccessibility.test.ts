// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SA-1..SA-12 (SPEC-SYSTEM-ACCESSIBILITY). Written first (red) by qa-tdd, 2026-12-03. No real phone: a fake AccessibilityInfo.
//
// ===== CONTRACT for the engineer =====
// src/native/systemAccessibility.ts exports createSystemAccessibility(info?) -> { get(), subscribe(fn) -> unsubscribe, refresh(): Promise<void> }
//   and useSystemAccessibility(store?). Snapshot: reduceMotion, boldText, increaseContrast, reduceTransparency, grayscale, invertColors,
//   screenReader (all false until the phone answers) and fontScale (PixelRatio.getFontScale() at get() time).
// Events listened to: reduceMotionChanged, boldTextChanged, reduceTransparencyChanged, grayscaleChanged, invertColorsChanged,
//   screenReaderChanged, darkerSystemColorsChanged (iOS), highTextContrastChanged (Android). addEventListener returns { remove }.
// Listeners are attached while there is at least one subscriber (or during a refresh) and all removed when the last one unsubscribes.
// ThemeProvider props: followSystem (default true), system (a store). Theme fields: boldText, reduceTransparency, screenReader, fontScale.
import React from 'react';
import { PixelRatio } from 'react-native';
import { render } from '@testing-library/react-native';
import { createSystemAccessibility } from '../systemAccessibility';
import { buildTheme, useTheme, type Theme } from '../theme';
import { ThemeProvider } from '../ThemeProvider';
import { paletteFor } from '../tokens';

type Handler = (v: boolean) => void;
const GETTERS = {
  reduceMotion: 'isReduceMotionEnabled', boldText: 'isBoldTextEnabled', reduceTransparency: 'isReduceTransparencyEnabled',
  grayscale: 'isGrayscaleEnabled', invertColors: 'isInvertColorsEnabled', screenReader: 'isScreenReaderEnabled',
  darker: 'isDarkerSystemColorsEnabled', highText: 'isHighTextContrastEnabled',
} as const;

function fakeInfo(answers: Partial<Record<keyof typeof GETTERS, boolean | 'reject'>> = {}, only?: string[]) {
  const handlers = new Map<string, Set<Handler>>();
  const info: Record<string, unknown> = {
    addEventListener: (name: string, fn: Handler) => {
      if (!handlers.has(name)) handlers.set(name, new Set());
      handlers.get(name)!.add(fn);
      return { remove: () => { handlers.get(name)!.delete(fn); } };
    },
  };
  for (const [k, method] of Object.entries(GETTERS)) {
    if (only && !only.includes(method)) continue;
    const a = answers[k as keyof typeof GETTERS];
    info[method] = () => (a === 'reject' ? Promise.reject(new Error('no')) : Promise.resolve(a === true));
  }
  return {
    info: info as never,
    emit: (name: string, v: boolean) => handlers.get(name)?.forEach((h) => h(v)),
    live: () => [...handlers.values()].reduce((n, s) => n + s.size, 0),
  };
}

const FLAGS = ['reduceMotion', 'boldText', 'increaseContrast', 'reduceTransparency', 'grayscale', 'invertColors', 'screenReader'] as const;
const alpha = (rgba: string) => Number(/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([\d.]+)\s*\)/.exec(rgba)?.[1] ?? NaN);

describe('SA-1..SA-6 the store', () => {
  it('SA-1 before the phone answers every flag is false and fontScale is 1', () => {
    const store = createSystemAccessibility(fakeInfo({ reduceMotion: true }).info);
    const s = store.get();
    for (const f of FLAGS) expect({ f, v: s[f] }).toEqual({ f, v: false });
    expect(s.fontScale).toBe(1);
  });

  it('SA-2 isReduceMotionEnabled true: after settling, reduceMotion is true and the subscriber was called once', async () => {
    const store = createSystemAccessibility(fakeInfo({ reduceMotion: true }).info);
    const fn = jest.fn();
    store.subscribe(fn);
    await store.refresh();
    expect(store.get().reduceMotion).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);
    await store.refresh(); // nothing changed: no extra call
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('SA-3 a reduceMotionChanged event updates the snapshot; true then false gives 2 subscriber calls', async () => {
    const f = fakeInfo();
    const store = createSystemAccessibility(f.info);
    const fn = jest.fn();
    store.subscribe(fn);
    await store.refresh();
    f.emit('reduceMotionChanged', true);
    expect(store.get().reduceMotion).toBe(true);
    f.emit('reduceMotionChanged', false);
    expect(store.get().reduceMotion).toBe(false);
    expect(fn).toHaveBeenCalledTimes(2);
    f.emit('reduceMotionChanged', false); // same value: not called
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('SA-3 the other change events update their own flag only', async () => {
    const f = fakeInfo();
    const store = createSystemAccessibility(f.info);
    store.subscribe(() => {});
    await store.refresh();
    const pairs: [string, (typeof FLAGS)[number]][] = [['boldTextChanged', 'boldText'], ['reduceTransparencyChanged', 'reduceTransparency'],
      ['grayscaleChanged', 'grayscale'], ['invertColorsChanged', 'invertColors'], ['screenReaderChanged', 'screenReader']];
    for (const [ev, flag] of pairs) {
      f.emit(ev, true);
      expect(FLAGS.filter((x) => store.get()[x])).toEqual([flag]);
      f.emit(ev, false);
    }
  });

  it('SA-4 darker system colors or high text contrast makes increaseContrast true; neither makes it false (0 of 2 set)', async () => {
    for (const a of [{ darker: true }, { highText: true }] as const) {
      const store = createSystemAccessibility(fakeInfo(a).info);
      await store.refresh();
      expect(store.get().increaseContrast).toBe(true);
    }
    const none = createSystemAccessibility(fakeInfo({ darker: false, highText: false }).info);
    await none.refresh();
    expect(none.get().increaseContrast).toBe(false);
  });

  it('SA-4 the contrast events switch increaseContrast on and off', async () => {
    const f = fakeInfo();
    const store = createSystemAccessibility(f.info);
    store.subscribe(() => {});
    await store.refresh();
    f.emit('darkerSystemColorsChanged', true);
    expect(store.get().increaseContrast).toBe(true);
    f.emit('darkerSystemColorsChanged', false);
    expect(store.get().increaseContrast).toBe(false);
    f.emit('highTextContrastChanged', true);
    expect(store.get().increaseContrast).toBe(true);
  });

  it('SA-5 an info object with only isReduceMotionEnabled does not throw; the other 6 flags stay false', async () => {
    const store = createSystemAccessibility(fakeInfo({ reduceMotion: true }, ['isReduceMotionEnabled']).info);
    store.subscribe(() => {});
    await expect(store.refresh()).resolves.toBeUndefined();
    const s = store.get();
    expect(s.reduceMotion).toBe(true);
    for (const f of FLAGS.filter((x) => x !== 'reduceMotion')) expect({ f, v: s[f] }).toEqual({ f, v: false });
  });

  it('SA-5 rejecting promises, an empty info object and a missing addEventListener do not throw and leave 7 flags false', async () => {
    const all = Object.fromEntries(Object.keys(GETTERS).map((k) => [k, 'reject'])) as Record<string, 'reject'>;
    for (const info of [fakeInfo(all).info, {} as never, { isReduceMotionEnabled: () => { throw new Error('sync'); } } as never]) {
      const store = createSystemAccessibility(info);
      const unsub = store.subscribe(() => {});
      await expect(store.refresh()).resolves.toBeUndefined();
      for (const f of FLAGS) expect({ f, v: store.get()[f] }).toEqual({ f, v: false });
      expect(() => unsub()).not.toThrow();
    }
  });

  it('SA-6 unsubscribe removes every listener it added (0 left); a second unsubscribe is harmless', async () => {
    const f = fakeInfo();
    const store = createSystemAccessibility(f.info);
    const unsub = store.subscribe(() => {});
    await store.refresh();
    expect(f.live()).toBeGreaterThan(0);
    unsub();
    expect(f.live()).toBe(0);
    expect(() => unsub()).not.toThrow();
  });

  it('SA-6 with two subscribers the listeners stay until the last one leaves, and an unsubscribed one is not called again', async () => {
    const f = fakeInfo();
    const store = createSystemAccessibility(f.info);
    const a = jest.fn(); const b = jest.fn();
    const ua = store.subscribe(a); const ub = store.subscribe(b);
    ua();
    expect(f.live()).toBeGreaterThan(0);
    f.emit('reduceMotionChanged', true);
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
    ub();
    expect(f.live()).toBe(0);
  });

  it('SA-1 fontScale is read from PixelRatio at read time', () => {
    const spy = jest.spyOn(PixelRatio, 'getFontScale');
    try {
      const store = createSystemAccessibility(fakeInfo().info);
      spy.mockReturnValue(1.5);
      expect(store.get().fontScale).toBe(1.5);
      spy.mockReturnValue(2);
      expect(store.get().fontScale).toBe(2);
    } finally { spy.mockRestore(); }
  });
});

async function settled(answers: Parameters<typeof fakeInfo>[0]) {
  const store = createSystemAccessibility(fakeInfo(answers).info);
  await store.refresh();
  return store;
}
function themeIn(props: Record<string, unknown>): Theme {
  let seen: Theme | undefined;
  const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
  const Probe = () => { seen = useTheme(); return null; };
  render(React.createElement(P, { os: 'ios', ...props }, React.createElement(Probe)));
  return seen!;
}

describe('SA-7..SA-10 ThemeProvider follows the phone', () => {
  it('SA-7 store reduceMotion true, no prop: theme.reduceMotion is true and motion("base").duration is 0', async () => {
    const t = themeIn({ system: await settled({ reduceMotion: true }) });
    expect(t.reduceMotion).toBe(true);
    expect(t.motion('base').duration).toBe(0);
    expect(themeIn({ system: await settled({}) }).motion('base').duration).toBeGreaterThan(0);
  });

  it('SA-7 the new fields come from the store too: boldText, reduceTransparency, screenReader', async () => {
    const t = themeIn({ system: await settled({ boldText: true, reduceTransparency: true, screenReader: true }) });
    expect([t.boldText, t.reduceTransparency, t.screenReader]).toEqual([true, true, true]);
  });

  it('SA-8 store increaseContrast true, no highContrast prop: theme.c is the high-contrast palette', async () => {
    const t = themeIn({ system: await settled({ darker: true }), theme: 'paper', dark: false });
    expect(t.highContrast).toBe(true);
    expect(t.c).toEqual(paletteFor('ios', false, 'paper', true));
    expect(t.c).not.toEqual(paletteFor('ios', false, 'paper', false));
  });

  it('SA-9 explicit reduceMotion false or highContrast false beats a store that says true', async () => {
    const system = await settled({ reduceMotion: true, darker: true });
    const t = themeIn({ system, reduceMotion: false, highContrast: false });
    expect(t.reduceMotion).toBe(false);
    expect(t.highContrast).toBe(false);
    expect(t.c).toEqual(paletteFor('ios', false, 'paper', false));
    expect(themeIn({ system, reduceMotion: false }).highContrast).toBe(true); // only the given prop is overridden
  });

  it('SA-9 explicit true beats a store that says false', async () => {
    const t = themeIn({ system: await settled({}), reduceMotion: true, highContrast: true });
    expect([t.reduceMotion, t.highContrast]).toEqual([true, true]);
  });

  it('SA-10 followSystem false ignores the store: 0 reads, reduceMotion false', async () => {
    const real = await settled({ reduceMotion: true, darker: true, boldText: true });
    const store = { get: jest.fn(real.get), subscribe: jest.fn(real.subscribe), refresh: jest.fn(real.refresh) };
    const t = themeIn({ system: store, followSystem: false });
    expect(t.reduceMotion).toBe(false);
    expect(t.highContrast).toBe(false);
    expect(t.boldText).toBe(false);
    expect(store.get).toHaveBeenCalledTimes(0);
    expect(store.subscribe).toHaveBeenCalledTimes(0);
  });

  it('SA-10 followSystem false with explicit props still uses the props', async () => {
    const t = themeIn({ system: await settled({}), followSystem: false, reduceMotion: true });
    expect(t.reduceMotion).toBe(true);
  });

  it('SA-7 a change from the phone re-renders the theme', async () => {
    const f = fakeInfo();
    const system = createSystemAccessibility(f.info);
    await system.refresh();
    let seen: Theme | undefined;
    const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
    const Probe = () => { seen = useTheme(); return null; };
    const { act } = require('@testing-library/react-native') as typeof import('@testing-library/react-native');
    render(React.createElement(P, { system }, React.createElement(Probe)));
    expect(seen!.reduceMotion).toBe(false);
    act(() => { f.emit('reduceMotionChanged', true); });
    expect(seen!.reduceMotion).toBe(true);
  });
});

describe('SA-11 Bold Text', () => {
  it('SA-11 boldText true: regular 600, medium 600, semibold 700', () => {
    const t = buildTheme({ boldText: true });
    expect(t.font('regular').fontWeight).toBe('600');
    expect(t.font('medium').fontWeight).toBe('600');
    expect(t.font('semibold').fontWeight).toBe('700');
  });
  it('SA-11 boldText false or missing: 400, 500, 600', () => {
    for (const t of [buildTheme({ boldText: false }), buildTheme()]) {
      expect(t.font('regular').fontWeight).toBe('400');
      expect(t.font('medium').fontWeight).toBe('500');
      expect(t.font('semibold').fontWeight).toBe('600');
    }
  });
  it('SA-11 with bundled fonts and boldText: regular and medium use the semibold face, semibold stays; off, they use their own', () => {
    const fonts = { regular: 'Brand-R', medium: 'Brand-M', semibold: 'Brand-S' };
    const on = buildTheme({ boldText: true, fonts });
    expect([on.font('regular').fontFamily, on.font('medium').fontFamily, on.font('semibold').fontFamily]).toEqual(['Brand-S', 'Brand-S', 'Brand-S']);
    const off = buildTheme({ boldText: false, fonts });
    expect([off.font('regular').fontFamily, off.font('medium').fontFamily, off.font('semibold').fontFamily]).toEqual(['Brand-R', 'Brand-M', 'Brand-S']);
  });
  it('SA-11 text() styles follow the bold weights', () => {
    const t = buildTheme({ boldText: true });
    expect(t.text('body').fontWeight).toBe('600');
    expect(t.text('body', true).fontWeight).toBe('700');
  });
});

describe('SA-12 Reduce Transparency, screen reader and font scale on the theme', () => {
  it('SA-12 reduceTransparency true: scrim alpha 0.75; else 0.45, in every theme and mode', () => {
    for (const dark of [false, true]) for (const highContrast of [false, true]) {
      expect(alpha(buildTheme({ reduceTransparency: true, dark, highContrast }).c.scrim)).toBe(0.75);
      expect(alpha(buildTheme({ reduceTransparency: false, dark, highContrast }).c.scrim)).toBe(0.45);
      expect(alpha(buildTheme({ dark, highContrast }).c.scrim)).toBe(0.45);
    }
  });
  it('SA-12 only the scrim changes: the other colours are the same with reduceTransparency', () => {
    const { scrim: _a, ...on } = buildTheme({ reduceTransparency: true }).c;
    const { scrim: _b, ...off } = buildTheme().c;
    expect(on).toEqual(off);
  });
  it('SA-12 the theme exposes screenReader (false by default) and fontScale (1 by default), and passes given values through', () => {
    const d = buildTheme();
    expect([d.screenReader, d.fontScale, d.boldText, d.reduceTransparency]).toEqual([false, 1, false, false]);
    const t = buildTheme({ screenReader: true, fontScale: 1.4 });
    expect([t.screenReader, t.fontScale]).toEqual([true, 1.4]);
  });
  it('SA-12 buildTheme stays pure: it does not read AccessibilityInfo or PixelRatio', () => {
    const spy = jest.spyOn(PixelRatio, 'getFontScale');
    try { buildTheme({ boldText: true }); expect(spy).not.toHaveBeenCalled(); } finally { spy.mockRestore(); }
  });
});
