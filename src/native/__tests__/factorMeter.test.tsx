// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-4.1..PP-4.11 FactorMeter (SPEC-PORTED-PIECES). Written first (red) by qa-tdd, 2026-12-07.
//
// ===== CONTRACT for the engineer =====
// FactorMeter({ label, factors: { key, label, score, max?, note? }[], max? = 100, testID? }). Read-only, no Pressable, no animation.
//   Pure helpers at src/native/components/_internal/factorMath.ts (not exported from the package), tested below as plain functions:
//     factorMax(rowMax: unknown, listMax: unknown): number   the row max when it is a finite number > 0, else the list max when it is finite > 0, else 100.
//     factorFill(score: unknown, max: number): number | null   percent 0..100 of the UNROUNDED clamped score; non-number or NaN -> null; +-Infinity clamp.
//     factorShown(score: unknown, max: number): number | null   Math.round of the clamped score (-0 becomes 0); null for no score.
//     factorText(score: unknown, max: number): string   `${shown} of ${max}` or 'No score'. (max prints with String().)
//     factorSpoken(label: string, score: unknown, max: number, note?: string): string
//         `${label}, ${factorText(...)}` with 'No score' spoken as 'no score' ("Moat, no score"); a non-empty note is appended as `. ${note}`.
//   testIDs: root `${testID}` role list (accessibilityRole 'list' or role "list"), accessibilityLabel `label`; the label is also drawn as a heading Text
//   (empty factors: only this). Per factor, in input order with React keys = factor.key: item `${testID}-item-${key}` (role "listitem") containing
//   the progressbar element `${testID}-row-${key}` (accessibilityRole progressbar, accessible true, accessibilityLabel factorSpoken(...),
//   accessibilityValue { min: 0, max, now: shown, text: 'N of MAX' }; no score: { min: 0, max } with now and text undefined). Inside the row, in this
//   order: head `${testID}-head-${key}` (flexDirection row) holding label Text `${testID}-label-${key}` (wraps, flexShrink or flex, no numberOfLines) and
//   score Text `${testID}-score-${key}` (the rounded number as a string, or 'No score'; always drawn, at the right); then track `${testID}-track-${key}`
//   with fill `${testID}-bar-${key}` style width `${factorFill}%` ('0%' with no score); then note Text `${testID}-note-${key}` (color c.muted, wraps) ONLY when the
//   note is a non-empty string. No total or average is ever drawn. Bars share one scale: the same score and max give the same width.
//   Colours are the engineer's choice but must satisfy PP-4.10 as drawn (track 3:1 on page and surface, fill 3:1 on track, score text 4.5:1).
//   STATE_COVERAGE row `FactorMeter` to add: pressed, disabled, busy, focus 'n/a: read-only, never pressed', error 'n/a: no error state'.
import { render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { contrast, FactorMeter, ThemeProvider } from '..';
import { factorFill, factorMax, factorShown, factorSpoken, factorText } from '../components/_internal/factorMath';
import { eachTheme, expectLabelled, expectScalable } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const H = { includeHiddenElements: true };
const FIVE = [
  { key: 'moat', label: 'Competitive position and moat', score: 72 },
  { key: 'mgmt', label: 'Management', score: 55 },
  { key: 'debt', label: 'Debt', score: 90 },
  { key: 'growth', label: 'Growth', score: 40 },
  { key: 'price', label: 'Price', score: 61 },
];
const meter = (props: Record<string, unknown> = {}) => <P><FactorMeter label="Factors" factors={FIVE} testID="f" {...props} /></P>;
const rowEl = (k: string) => screen.getByTestId(`f-row-${k}`, H);
const barW = (k: string) => flat(screen.getByTestId(`f-bar-${k}`, H).props.style).width;
afterEach(() => { jest.restoreAllMocks(); });

describe('PP-4 pure helpers (factorMath)', () => {
  it('PP-4.2 factorFill clamps and does not round', () => {
    expect(factorFill(72, 100)).toBe(72);
    expect(factorFill(-5, 100)).toBe(0);
    expect(factorFill(130, 100)).toBe(100);
    expect(factorFill(7, 10)).toBe(70);
    expect(factorFill(Infinity, 100)).toBe(100);
    expect(factorFill(-Infinity, 100)).toBe(0);
  });
  it('PP-4.3 rounding rule: 72.4, 72.4 and 72.5 show 72, 72, 73 and the 72.5 bar is 72.5', () => {
    expect([72.4, 72.4, 72.5].map((s) => factorShown(s, 100))).toEqual([72, 72, 73]);
    expect(factorFill(72.5, 100)).toBe(72.5);
    expect(factorFill(72.4, 100)).toBe(72.4);
  });
  it('PP-4.2 factorShown clamps before it rounds; -0 prints as 0', () => {
    expect(factorShown(-5, 100)).toBe(0);
    expect(factorShown(130, 100)).toBe(100);
    expect(factorShown(7, 10)).toBe(7);
    expect(factorShown(-0.4, 100)).toBe(0);
    expect(Object.is(factorShown(-0.4, 100), -0)).toBe(false);
    expect(factorText(-0.4, 100)).toBe('0 of 100');
  });
  it.each([[undefined], [null], [Number.NaN], ['72'], [{}]])('PP-4.4 a non-number score %p is no score', (score) => {
    expect(factorFill(score, 100)).toBeNull();
    expect(factorShown(score, 100)).toBeNull();
    expect(factorText(score, 100)).toBe('No score');
    expect(factorSpoken('Moat', score, 100)).toBe('Moat, no score');
  });
  it('PP-4.4 factorMax falls back to 100 for 0, negative and NaN, at row and list level', () => {
    expect(factorMax(undefined, undefined)).toBe(100);
    expect(factorMax(10, 100)).toBe(10);
    expect(factorMax(undefined, 50)).toBe(50);
    for (const bad of [0, -3, Number.NaN, Infinity, '9', null]) {
      expect(factorMax(bad, undefined)).toBe(100);
      expect(factorMax(undefined, bad)).toBe(100);
    }
  });
  it('PP-4.1 factorText and factorSpoken', () => {
    expect(factorText(72, 100)).toBe('72 of 100');
    expect(factorText(7, 10)).toBe('7 of 10');
    expect(factorSpoken('Moat', 72, 100)).toBe('Moat, 72 of 100');
  });
  it('PP-4.5 a note is appended after a full stop; an empty note adds nothing', () => {
    expect(factorSpoken('Moat', 72, 100, 'Strong brand')).toBe('Moat, 72 of 100. Strong brand');
    expect(factorSpoken('Moat', 72, 100, '')).toBe('Moat, 72 of 100');
    expect(factorSpoken('Moat', undefined, 100, 'Not rated')).toBe('Moat, no score. Not rated');
  });
});

describe('PP-4.1 role, value and name', () => {
  it('PP-4.1 score 72 of 100: one progressbar named "label, 72 of 100" with min, max, now and text', () => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score: 72 }] }));
    const el = screen.getByLabelText('Moat, 72 of 100');
    expect(el.props.accessibilityRole).toBe('progressbar');
    expect(el.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 72, text: '72 of 100' });
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });
  it('PP-4.1 a row max of 10 is the value max', () => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score: 7, max: 10 }] }));
    expect(screen.getByLabelText('Moat, 7 of 10').props.accessibilityValue).toEqual({ min: 0, max: 10, now: 7, text: '7 of 10' });
  });
});

describe('PP-4.2 clamping', () => {
  it.each([[-5, '0%', '0 of 100'], [130, '100%', '100 of 100'], [0, '0%', '0 of 100'], [100, '100%', '100 of 100']])('PP-4.2 score %s draws %s and speaks "%s"', (score, w, spoken) => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score }] }));
    expect(barW('m')).toBe(w);
    expect(rowEl('m').props.accessibilityLabel).toBe(`Moat, ${spoken}`);
    expect(screen.getByTestId('f-score-m', H).props.children).toBe(String(spoken.split(' ')[0]));
  });
  it('PP-4.2 score 7 with row max 10 is 70 percent and "7 of 10"', () => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score: 7, max: 10 }] }));
    expect(barW('m')).toBe('70%');
    expect(rowEl('m').props.accessibilityLabel).toBe('Moat, 7 of 10');
  });
  it('PP-4.2 a row max overrides the list max; the list max applies to other rows', () => {
    render(meter({ max: 50, factors: [{ key: 'a', label: 'A', score: 25 }, { key: 'b', label: 'B', score: 5, max: 10 }] }));
    expect(barW('a')).toBe('50%');
    expect(rowEl('a').props.accessibilityLabel).toBe('A, 25 of 50');
    expect(barW('b')).toBe('50%');
    expect(rowEl('b').props.accessibilityLabel).toBe('B, 5 of 10');
  });
});

describe('PP-4.3 the rounding rule', () => {
  it('PP-4.3 scores 72.4, 72.4 and 72.5 show and speak 72, 72, 73; the 72.5 bar is 72.5 percent wide', () => {
    render(meter({ factors: [{ key: 'a', label: 'A', score: 72.4 }, { key: 'b', label: 'B', score: 72.4 }, { key: 'c', label: 'C', score: 72.5 }] }));
    expect(['a', 'b', 'c'].map((k) => screen.getByTestId(`f-score-${k}`, H).props.children)).toEqual(['72', '72', '73']);
    expect(['a', 'b', 'c'].map((k) => rowEl(k).props.accessibilityLabel)).toEqual(['A, 72 of 100', 'B, 72 of 100', 'C, 73 of 100']);
    expect(barW('c')).toBe('72.5%');
    expect(barW('a')).toBe('72.4%');
  });
  it('PP-4.3 no total or average is drawn', () => {
    render(meter());
    expect(screen.queryByText(/total|average|overall/i, H)).toBeNull();
  });
});

describe('PP-4.4 missing score and bad max', () => {
  it.each([[undefined], [Number.NaN]])('PP-4.4 score %s: empty bar, "No score" drawn, "label, no score" spoken', (score) => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score }] }));
    expect(barW('m')).toBe('0%');
    expect(screen.getByTestId('f-score-m', H).props.children).toBe('No score');
    expect(rowEl('m').props.accessibilityLabel).toBe('Moat, no score');
    const v = rowEl('m').props.accessibilityValue as Record<string, unknown>;
    expect(v.now).toBeUndefined();
  });
  it.each([[0], [-4], [Number.NaN]])('PP-4.4 row max %s falls back to 100', (max) => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score: 50, max }] }));
    expect(barW('m')).toBe('50%');
    expect(rowEl('m').props.accessibilityLabel).toBe('Moat, 50 of 100');
  });
  it.each([[0], [-4], [Number.NaN]])('PP-4.4 list max %s falls back to 100', (max) => {
    render(meter({ max, factors: [{ key: 'm', label: 'Moat', score: 50 }] }));
    expect(barW('m')).toBe('50%');
  });
});

describe('PP-4.5 notes', () => {
  it('PP-4.5 a note draws under its bar, muted, and is appended to the name after a full stop', () => {
    const { c } = require('../theme').buildTheme() as { c: Record<string, string> };
    render(meter({ factors: [{ key: 'm', label: 'Moat', score: 72, note: 'Strong brand' }] }));
    expect(screen.getByText('Strong brand', H)).toBeTruthy();
    expect(flat(screen.getByTestId('f-note-m', H).props.style).color).toBe(c.muted);
    expect(screen.getByTestId('f-note-m', H).props.numberOfLines).toBeUndefined();
    expect(rowEl('m').props.accessibilityLabel).toBe('Moat, 72 of 100. Strong brand');
  });
  it.each([[undefined], ['']])('PP-4.5 note %p draws no note line', (note) => {
    render(meter({ factors: [{ key: 'm', label: 'Moat', score: 72, note }] }));
    expect(screen.queryByTestId('f-note-m', H)).toBeNull();
    expect(rowEl('m').props.accessibilityLabel).toBe('Moat, 72 of 100');
  });
  it('PP-4.5 the note sits after the track in tree order', () => {
    const tree = render(meter({ factors: [{ key: 'm', label: 'Moat', score: 72, note: 'Strong brand' }] }));
    const ids = tree.root.findAll((n) => typeof n.type === 'string' && !!n.props.testID).map((n) => String(n.props.testID));
    expect(ids.indexOf('f-note-m')).toBeGreaterThan(ids.indexOf('f-track-m'));
  });
});

describe('PP-4.6 empty and long lists', () => {
  it('PP-4.6 empty factors render the heading only', () => {
    render(meter({ factors: [] }));
    expect(screen.getByText('Factors')).toBeTruthy();
    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
  });
  it('PP-4.6 40 factors render in order, and the same list rendered twice is identical', () => {
    const many = Array.from({ length: 40 }, (_v, i) => ({ key: `k${i}`, label: `Factor ${i}`, score: i * 2.5 }));
    const a = render(meter({ factors: many })).toJSON();
    expect(screen.getAllByRole('progressbar')).toHaveLength(40);
    expect(screen.getAllByRole('progressbar').map((r) => r.props.accessibilityLabel.split(',')[0])).toEqual(many.map((m) => m.label));
    const b = render(meter({ factors: many })).toJSON();
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('PP-4.6 no React duplicate-key warning for 40 distinct keys', () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(meter({ factors: Array.from({ length: 40 }, (_v, i) => ({ key: `k${i}`, label: `F${i}`, score: i })) }));
    expect(err).not.toHaveBeenCalled();
  });
});

describe('PP-4.7 not colour alone, one scale', () => {
  it('PP-4.7 every row draws its score as text next to its bar', () => {
    render(meter());
    for (const f of FIVE) expect(screen.getByTestId(`f-score-${f.key}`, H).props.children).toBe(String(f.score));
  });
  it('PP-4.7 equal scores draw equal widths and a higher score draws a wider bar', () => {
    render(meter({ factors: [{ key: 'a', label: 'A', score: 50 }, { key: 'b', label: 'B', score: 50 }, { key: 'c', label: 'C', score: 80 }] }));
    expect(barW('a')).toBe(barW('b'));
    expect(parseFloat(String(barW('c')))).toBeGreaterThan(parseFloat(String(barW('a'))));
  });
});

describe('PP-4.8 one list, read-only rows', () => {
  it('PP-4.8 the group is a list named by the label; each row is inside a list item', () => {
    render(meter());
    const root = screen.getByTestId('f');
    expect(root.props.accessibilityRole ?? root.props.role).toBe('list');
    expect(root.props.accessibilityLabel).toBe('Factors');
    for (const f of FIVE) {
      const item = screen.getByTestId(`f-item-${f.key}`, H);
      expect(item.props.role ?? item.props.accessibilityRole).toBe('listitem');
      expect(within(item).getByTestId(`f-row-${f.key}`, H)).toBeTruthy();
    }
  });
  it('PP-4.8 nothing is pressable', () => {
    render(meter());
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.UNSAFE_queryAllByProps({ onPress: expect.any(Function) } as never)).toHaveLength(0);
  });
});

describe('PP-4.9 layout at 320 pt and 200 percent text', () => {
  it('PP-4.9 label above the bar, score at the right, label wraps, nothing fixed-height or truncated', () => {
    const tree = render(<P fontScale={2}><FactorMeter label="Factors" factors={FIVE} testID="f" /></P>);
    const ids = tree.root.findAll((n) => typeof n.type === 'string' && !!n.props.testID).map((n) => String(n.props.testID));
    expect(ids.indexOf('f-head-moat')).toBeLessThan(ids.indexOf('f-track-moat'));
    expect(ids.indexOf('f-label-moat')).toBeLessThan(ids.indexOf('f-score-moat'));
    expect(flat(screen.getByTestId('f-head-moat', H).props.style).flexDirection).toBe('row');
    const label = screen.getByTestId('f-label-moat', H);
    expect(label.props.numberOfLines).toBeUndefined();
    expect(label.props.ellipsizeMode).toBeUndefined();
    const ls = flat(label.props.style);
    expect(Number(ls.flexShrink ?? 0) > 0 || Number(ls.flex ?? 0) > 0).toBe(true);
    expect(screen.getByText('Competitive position and moat', H)).toBeTruthy();
    expect(screen.getByTestId('f-score-moat', H).props.numberOfLines).toBeUndefined();
    for (const id of ['f-head-moat', 'f-label-moat', 'f-score-moat', 'f-row-moat']) expect(flat(screen.getByTestId(id, H).props.style).height).toBeUndefined();
    expectScalable(tree);
  });
});

describe('PP-4.10 nothing animates', () => {
  it('PP-4.10 no Animated call, with or without Reduce Motion, and the output is identical', () => {
    const loop = jest.spyOn(Animated, 'loop'); const timing = jest.spyOn(Animated, 'timing'); const spring = jest.spyOn(Animated, 'spring');
    const a = render(meter()).toJSON();
    const b = render(<P reduceMotion><FactorMeter label="Factors" factors={FIVE} testID="f" /></P>).toJSON();
    expect(loop).not.toHaveBeenCalled(); expect(timing).not.toHaveBeenCalled(); expect(spring).not.toHaveBeenCalled();
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

eachTheme('PP-4.10 FactorMeter contrast: fill 3:1 on track, track 3:1 on page and surface, score text 4.5:1', () => <FactorMeter label="Factors" factors={FIVE} testID="f" />, (tree, theme) => {
  const st = (id: string) => flat(tree.getByTestId(id, H).props.style);
  const track = st('f-track-moat').backgroundColor as string;
  expect(contrast(st('f-bar-moat').backgroundColor as string, track)).toBeGreaterThanOrEqual(3);
  for (const page of [theme.c.bg, theme.c.surface]) {
    expect(contrast(track, page)).toBeGreaterThanOrEqual(3);
    expect(contrast(st('f-score-moat').color as string, page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(st('f-label-moat').color as string, page)).toBeGreaterThanOrEqual(4.5);
  }
  expectLabelled(tree);
  expectScalable(tree);
});

describe('PP-4.11 shipping', () => {
  it('PP-4.11 FactorMeter is exported from the entry', () => {
    expect(typeof (require('..') as Record<string, unknown>).FactorMeter).toBe('function');
  });
});
