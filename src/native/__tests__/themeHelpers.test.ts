// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-1, BBT-2, BBT-4 (SPEC-BB-THEME, BB-A). Written first (red) by qa-tdd, 2026-11-30: the small pure helpers that
// the shared theme must export from '/native', each with its boundaries and with the other direction.
import * as native from '..';
import { TYPE, TEXT_STYLES } from '..';

type Look = 'system' | 'light' | 'dark';
const N = native as unknown as {
  pinchZoom: (ratio: number, zoomed: boolean) => boolean;
  textStyle: (name: string, easy: boolean, emphasized?: boolean) => { weight: string; fontSize: number; lineHeight: number };
  STAMP_MARK: { fontSize: number; lineHeight: number };
  EMOJI_GLYPH: { fontSize: number; lineHeight: number };
  SCREEN_LOOKS: readonly Look[];
  isDark: (look: Look, phone: string | null | undefined) => boolean;
  statusBarStyle: (dark: boolean) => 'light' | 'dark';
  nativeScheme: (look: Look) => 'light' | 'dark' | 'unspecified';
};

describe('BBT-1 pinchZoom', () => {
  it('BBT-1 a spread of 25% or more zooms in, from either starting state', () => {
    expect(N.pinchZoom(1.25, false)).toBe(true);
    expect(N.pinchZoom(1.25, true)).toBe(true);
    expect(N.pinchZoom(3, false)).toBe(true);
    expect(N.pinchZoom(Infinity, false)).toBe(true);
  });
  it('BBT-1 a squeeze of 20% or less zooms out, from either starting state', () => {
    expect(N.pinchZoom(0.8, true)).toBe(false);
    expect(N.pinchZoom(0.8, false)).toBe(false);
    expect(N.pinchZoom(0.1, true)).toBe(false);
    expect(N.pinchZoom(0, true)).toBe(false);
    expect(N.pinchZoom(-1, true)).toBe(false);
  });
  it('BBT-1 anything between keeps the zoom as it was (just inside both edges too)', () => {
    for (const r of [0.8001, 0.9, 1, 1.1, 1.2499]) {
      expect(N.pinchZoom(r, true)).toBe(true);
      expect(N.pinchZoom(r, false)).toBe(false);
    }
  });
  it('BBT-1 a ratio that is not a number keeps the zoom as it was', () => {
    expect(N.pinchZoom(NaN, true)).toBe(true);
    expect(N.pinchZoom(NaN, false)).toBe(false);
  });
});

describe('BBT-2 textStyle, STAMP_MARK, EMOJI_GLYPH', () => {
  it('BBT-2 textStyle returns the shared spec for Easy view off and on, for every named style', () => {
    for (const name of TEXT_STYLES) {
      expect(N.textStyle(name, false)).toEqual(TYPE.standard[name]);
      expect(N.textStyle(name, true)).toEqual(TYPE.easy[name]);
    }
  });
  it('BBT-2 emphasized swaps only the weight to semibold and keeps size and leading', () => {
    for (const name of TEXT_STYLES) {
      for (const easy of [false, true]) {
        const base = TYPE[easy ? 'easy' : 'standard'][name];
        expect(N.textStyle(name, easy, true)).toEqual({ weight: 'semibold', fontSize: base.fontSize, lineHeight: base.lineHeight });
      }
    }
    expect(N.textStyle('body', false, true).weight).toBe('semibold');
    expect(N.textStyle('body', false, false).weight).toBe('regular');
    expect(N.textStyle('body', false).weight).toBe('regular');
  });
  it('BBT-2 textStyle carries no font name and does not change the shared table', () => {
    const before = JSON.stringify(TYPE);
    const s = N.textStyle('body', false, true) as Record<string, unknown>;
    expect(s.fontFamily).toBeUndefined();
    s.fontSize = 1; // a caller editing its copy must not edit the table
    expect(JSON.stringify(TYPE)).toBe(before);
    expect(N.textStyle('body', false, true).fontSize).toBe(TYPE.standard.body.fontSize);
  });
  it('BBT-2 Easy view keeps every emphasized style at 17 or more', () => {
    for (const name of TEXT_STYLES) expect(N.textStyle(name, true, true).fontSize).toBeGreaterThanOrEqual(17);
  });
  it('BBT-2 STAMP_MARK is exactly size 17, leading 18', () => {
    expect(N.STAMP_MARK).toEqual({ fontSize: 17, lineHeight: 18 });
  });
  it('BBT-2 EMOJI_GLYPH is title2 in the standard set: its size and its leading', () => {
    expect(N.EMOJI_GLYPH).toEqual({ fontSize: TYPE.standard.title2.fontSize, lineHeight: TYPE.standard.title2.lineHeight });
    expect(N.EMOJI_GLYPH).toEqual({ fontSize: 22, lineHeight: 28 });
  });
});

describe('BBT-4 screen look helpers', () => {
  it('BBT-4 SCREEN_LOOKS is system, light, dark in that order', () => {
    expect([...N.SCREEN_LOOKS]).toEqual(['system', 'light', 'dark']);
  });
  it('BBT-4 system follows the phone: dark only when the phone says dark', () => {
    expect(N.isDark('system', 'dark')).toBe(true);
    expect(N.isDark('system', 'light')).toBe(false);
    expect(N.isDark('system', null)).toBe(false);
    expect(N.isDark('system', undefined)).toBe(false);
    expect(N.isDark('system', '')).toBe(false);
  });
  it('BBT-4 Light and Dark ignore the phone, both directions', () => {
    for (const phone of ['dark', 'light', null, undefined]) {
      expect(N.isDark('light', phone)).toBe(false);
      expect(N.isDark('dark', phone)).toBe(true);
    }
  });
  it('BBT-4 the status bar icons are light on a dark screen and dark on a light one', () => {
    expect(N.statusBarStyle(true)).toBe('light');
    expect(N.statusBarStyle(false)).toBe('dark');
  });
  it('BBT-4 the phone\'s own parts are told nothing for system, and the look otherwise', () => {
    expect(N.nativeScheme('system')).toBe('unspecified');
    expect(N.nativeScheme('light')).toBe('light');
    expect(N.nativeScheme('dark')).toBe('dark');
  });
});
