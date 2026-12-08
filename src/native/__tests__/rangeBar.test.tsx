// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-2.1..PP-2.9 RangeBar (SPEC-PORTED-PIECES). Written first (red) by qa-tdd, 2026-12-07.
//
// ===== CONTRACT for the engineer =====
// RangeBar({ low, high, value?, lowLabel?, highLabel?, label, valueText?, testID? }): read-only, no Pressable, no hit area, no animation.
//   Pure helpers at src/native/components/_internal/rangeMath.ts (not exported from the package), tested below as plain functions:
//     orderRange(low: number, high: number): { low: number; high: number } | null   swaps when low > high; null when either is not finite.
//     rangePosition(low: number, high: number, value: number | undefined): number | null
//         percent 0..100 of the UNROUNDED clamped value; low === high -> 50 (no NaN); value undefined/NaN or either end not finite -> null.
//     rangeSpoken(p: { label: string; low: number; high: number; lowLabel?: string; highLabel?: string; value?: number; valueText?: string }): string
//         "`label`, between `lowLabel ?? low` and `highLabel ?? high`, best estimate `valueText ?? Math.round(value)`";
//         value missing/NaN -> "..., no best estimate"; low or high not finite -> just `label`. Numbers print with String(), -0 prints "0".
//   testIDs: root `${testID}` is ONE accessible element (accessible true) named by rangeSpoken (accessibilityLabel), accessibilityValue
//   { min, max, now } with min/max/now ROUNDED (now omitted without an estimate; min/max omitted when an end is not finite), NO accessibilityRole
//   'adjustable', NO accessibilityActions, NO onPress / onAccessibilityAction. track `${testID}-track`; ticks `${testID}-tick-low` and
//   `${testID}-tick-high` (shapes, drawn only when both ends are finite); dot `${testID}-dot` (style left: `${pct}%`, numeric width and
//   height, larger area than a tick; drawn only with a finite estimate and finite ends); end labels `${testID}-label-low` and
//   `${testID}-label-high` Text (lowLabel ?? String(low), highLabel ?? String(high)); best-estimate words `${testID}-estimate` Text
//   (valueText ?? String(Math.round(value)) when there is an estimate). Labels never set numberOfLines and no ancestor up to the root has
//   a fixed `height`, so they wrap at 200 percent text. STATE_COVERAGE: add a row `RangeBar` (QA-R4 drift guard) with pressed, disabled,
//   busy and focus all 'n/a: read-only, never pressed' and error 'n/a: no error state' (statesFollowupsCError wants "no error"; CS2-9 wants 10+ characters of reason).
import { render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { contrast, RangeBar, ThemeProvider } from '..';
import { orderRange, rangePosition, rangeSpoken } from '../components/_internal/rangeMath';
import { eachTheme, expectLabelled, expectScalable } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const H = { includeHiddenElements: true };
const bar = (props: Record<string, unknown> = {}) => <P><RangeBar label="Energy" low={10} high={30} value={20} testID="r" {...props} /></P>;
const dot = () => screen.getByTestId('r-dot', H);
afterEach(() => { jest.restoreAllMocks(); });

describe('PP-2.1 position (pure)', () => {
  it('PP-2.1 low 10, high 30: value 20 -> 50, 5 -> 0, 40 -> 100', () => {
    expect(rangePosition(10, 30, 20)).toBe(50);
    expect(rangePosition(10, 30, 5)).toBe(0);
    expect(rangePosition(10, 30, 40)).toBe(100);
    expect(rangePosition(10, 30, 10)).toBe(0);
    expect(rangePosition(10, 30, 30)).toBe(100);
  });
  it('PP-2.1 the position is not rounded', () => {
    expect(rangePosition(0, 100, 72.5)).toBe(72.5);
  });
  it('PP-2.1 negative and fractional spans work', () => {
    expect(rangePosition(-10, 10, 0)).toBe(50);
    expect(rangePosition(0, 1, 0.25)).toBe(25);
    expect(rangePosition(-30, -10, -20)).toBe(50);
  });
  it('PP-2.1 infinities clamp to the ends', () => {
    expect(rangePosition(10, 30, Infinity)).toBe(100);
    expect(rangePosition(10, 30, -Infinity)).toBe(0);
  });
});

describe('PP-2.1 position (rendered)', () => {
  it.each([[20, '50%'], [5, '0%'], [40, '100%'], [10, '0%'], [30, '100%']])('PP-2.1 value %s puts the dot at left %s', (value, left) => {
    render(bar({ value }));
    expect(flat(dot().props.style).left).toBe(left);
  });
});

describe('PP-2.2 swapped and equal ends', () => {
  it('PP-2.2 orderRange swaps low and high', () => {
    expect(orderRange(30, 10)).toEqual({ low: 10, high: 30 });
    expect(orderRange(10, 30)).toEqual({ low: 10, high: 30 });
    expect(orderRange(Number.NaN, 30)).toBeNull();
    expect(orderRange(10, Infinity)).toBeNull();
  });
  it('PP-2.2 swapped ends give the same position as ordered ends', () => {
    expect(rangePosition(30, 10, 20)).toBe(50);
    expect(rangePosition(30, 10, 5)).toBe(0);
    expect(rangePosition(30, 10, 40)).toBe(100);
  });
  it('PP-2.2 equal ends put the dot at 50 percent, not NaN', () => {
    expect(rangePosition(20, 20, 20)).toBe(50);
    expect(rangePosition(20, 20, 5)).toBe(50);
    expect(rangePosition(0, 0, 99)).toBe(50);
  });
  it('PP-2.2 rendered: swapped ends draw the dot at 50 percent and no style holds NaN', () => {
    render(bar({ low: 30, high: 10, value: 20 }));
    expect(flat(dot().props.style).left).toBe('50%');
  });
  it('PP-2.2 rendered: equal ends draw the dot at 50 percent and no NaN or Infinity in any style', () => {
    const { toJSON } = render(bar({ low: 20, high: 20, value: 20 }));
    expect(flat(dot().props.style).left).toBe('50%');
    expect(JSON.stringify(toJSON())).not.toMatch(/NaN|Infinity|null%/);
  });
});

describe('PP-2.3 missing and bad numbers never crash', () => {
  it.each([[undefined], [Number.NaN]])('PP-2.3 value %s: no dot, spoken "no best estimate", no crash', (value) => {
    render(bar({ low: 40, high: 90, value, lowLabel: '40 kWh', highLabel: '90 kWh' }));
    expect(screen.queryByTestId('r-dot', H)).toBeNull();
    expect(screen.getByLabelText('Energy, between 40 kWh and 90 kWh, no best estimate')).toBeTruthy();
    expect(rangePosition(10, 30, value)).toBeNull();
  });
  it.each([[Number.NaN, 30], [10, Number.NaN], [Number.NaN, Number.NaN]])('PP-2.3 low %s high %s: track drawn, no ticks, no dot, speaks only the label', (low, high) => {
    render(bar({ low, high, value: 20 }));
    expect(screen.getByTestId('r-track', H)).toBeTruthy();
    expect(screen.queryByTestId('r-tick-low', H)).toBeNull();
    expect(screen.queryByTestId('r-tick-high', H)).toBeNull();
    expect(screen.queryByTestId('r-dot', H)).toBeNull();
    expect(screen.getByTestId('r').props.accessibilityLabel).toBe('Energy');
    expect(rangePosition(low, high, 20)).toBeNull();
    expect(rangeSpoken({ label: 'Energy', low, high, value: 20 })).toBe('Energy');
  });
});

describe('PP-2.4 spoken', () => {
  it('PP-2.4 the stated example (pure)', () => {
    expect(rangeSpoken({ label: 'Energy', low: 40, high: 90, value: 61.4, lowLabel: '40 kWh', highLabel: '90 kWh' })).toBe('Energy, between 40 kWh and 90 kWh, best estimate 61');
  });
  it('PP-2.4 the stated example (rendered): one accessible element with that name', () => {
    render(bar({ low: 40, high: 90, value: 61.4, lowLabel: '40 kWh', highLabel: '90 kWh' }));
    const el = screen.getByLabelText('Energy, between 40 kWh and 90 kWh, best estimate 61');
    expect(el.props.accessible).toBe(true);
    expect(screen.getAllByLabelText(/Energy/)).toHaveLength(1);
  });
  it('PP-2.4 without labels the numbers are spoken', () => {
    expect(rangeSpoken({ label: 'Energy', low: 40, high: 90, value: 61.5 })).toBe('Energy, between 40 and 90, best estimate 62');
  });
  it('PP-2.4 valueText replaces the rounded number', () => {
    expect(rangeSpoken({ label: 'Energy', low: 40, high: 90, value: 61.4, valueText: 'about 60' })).toBe('Energy, between 40 and 90, best estimate about 60');
  });
  it('PP-2.4 -0 never speaks as "-0"', () => {
    expect(rangeSpoken({ label: 'T', low: -10, high: 10, value: -0.4 })).toBe('T, between -10 and 10, best estimate 0');
  });
  it('PP-2.4 an empty-string lowLabel still wins over the number (?? not ||)', () => {
    expect(rangeSpoken({ label: 'T', low: 1, high: 2, value: 1, lowLabel: '', highLabel: '' })).toBe('T, between  and , best estimate 1');
  });
});

describe('PP-2.5 read-only: not adjustable', () => {
  it('PP-2.5 no adjustable role, no actions, no press, rounded min/max/now', () => {
    render(bar({ low: 40, high: 90, value: 61.4 }));
    const el = screen.getByTestId('r');
    expect(el.props.accessibilityRole).not.toBe('adjustable');
    expect(el.props.accessibilityActions).toBeUndefined();
    expect(el.props.onAccessibilityAction).toBeUndefined();
    expect(el.props.onPress).toBeUndefined();
    expect(el.props.accessibilityValue).toEqual({ min: 40, max: 90, now: 61 });
  });
  it('PP-2.5 min and max are rounded too', () => {
    render(bar({ low: 39.6, high: 90.4, value: 61.4 }));
    expect(screen.getByTestId('r').props.accessibilityValue).toEqual({ min: 40, max: 90, now: 61 });
  });
  it('PP-2.5 no estimate omits now', () => {
    render(bar({ value: undefined }));
    const v = screen.getByTestId('r').props.accessibilityValue as Record<string, unknown>;
    expect(v.now).toBeUndefined();
  });
  it('PP-2.5 there is no pressable of any kind', () => {
    render(bar());
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('adjustable')).toHaveLength(0);
    expect(screen.UNSAFE_queryAllByProps({ onPress: expect.any(Function) } as never)).toHaveLength(0);
  });
});

describe('PP-2.6 not colour alone', () => {
  it('PP-2.6 both ticks, both end labels and the estimate words are drawn; the dot is a larger shape', () => {
    render(bar({ low: 40, high: 90, value: 61.4, lowLabel: '40 kWh', highLabel: '90 kWh' }));
    expect(screen.getByTestId('r-tick-low', H)).toBeTruthy();
    expect(screen.getByTestId('r-tick-high', H)).toBeTruthy();
    expect(screen.getByText('40 kWh', H)).toBeTruthy();
    expect(screen.getByText('90 kWh', H)).toBeTruthy();
    expect(within(screen.getByTestId('r-estimate', H)).getByText('61', H)).toBeTruthy();
    const d = flat(dot().props.style); const t = flat(screen.getByTestId('r-tick-low', H).props.style);
    expect(Number(d.width) * Number(d.height)).toBeGreaterThan(Number(t.width) * Number(t.height));
  });
  it('PP-2.6 end labels default to the numbers', () => {
    render(bar({ low: 10, high: 30 }));
    expect(screen.getByTestId('r-label-low', H).props.children).toBe('10');
    expect(screen.getByTestId('r-label-high', H).props.children).toBe('30');
  });
  it('PP-2.6 valueText is the drawn estimate words', () => {
    render(bar({ valueText: 'about 20' }));
    expect(screen.getByText('about 20', H)).toBeTruthy();
  });
});

describe('PP-2.7 long labels wrap', () => {
  it('PP-2.7 at 200 percent text the end labels never truncate and nothing holds a fixed height', () => {
    const tree = render(<P fontScale={2}><RangeBar label="Energy" low={1} high={1250000} value={600000} lowLabel="1,250,000 estimated" highLabel="1,250,000 estimated" testID="r" /></P>);
    for (const id of ['r-label-low', 'r-label-high', 'r-estimate']) {
      const n = screen.getByTestId(id, H);
      expect(n.props.numberOfLines).toBeUndefined();
      expect(n.props.ellipsizeMode).toBeUndefined();
    }
    const fixed = tree.root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).height !== undefined && !['r-track', 'r-dot', 'r-tick-low', 'r-tick-high'].includes(String(n.props.testID)));
    expect(fixed.map((n) => String(n.props.testID ?? n.type))).toEqual([]);
    expectScalable(tree);
  });
  it('PP-2.7 the two end labels share the row: each may shrink (flex) so they cannot overlap at 320 pt', () => {
    render(bar({ lowLabel: '1,250,000 estimated', highLabel: '1,250,000 estimated' }));
    for (const id of ['r-label-low', 'r-label-high']) {
      const s = flat(screen.getByTestId(id, H).props.style);
      expect(Number(s.flexShrink ?? 0) > 0 || Number(s.flex ?? 0) > 0 || Number(s.flexGrow ?? 0) > 0).toBe(true);
    }
  });
});

describe('PP-2.8 no animation at all', () => {
  it('PP-2.8 nothing animates, even with motion allowed', () => {
    const loop = jest.spyOn(Animated, 'loop'); const timing = jest.spyOn(Animated, 'timing'); const spring = jest.spyOn(Animated, 'spring');
    render(bar());
    expect(loop).not.toHaveBeenCalled(); expect(timing).not.toHaveBeenCalled(); expect(spring).not.toHaveBeenCalled();
  });
  it('PP-2.8 and with Reduce Motion the output is identical', () => {
    const a = render(bar()).toJSON();
    const b = render(<P reduceMotion><RangeBar label="Energy" low={10} high={30} value={20} testID="r" /></P>).toJSON();
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

eachTheme('PP-2.8 RangeBar contrast: track 3:1 on page and surface, dot 3:1 on track, ticks 3:1, label 4.5:1', () => <RangeBar label="Energy" low={40} high={90} value={61.4} lowLabel="40 kWh" highLabel="90 kWh" testID="r" />, (tree, theme) => {
  const bg = (id: string) => flat(tree.getByTestId(id, H).props.style).backgroundColor as string;
  const track = bg('r-track');
  for (const page of [theme.c.bg, theme.c.surface]) {
    expect(contrast(track, page)).toBeGreaterThanOrEqual(3);
    expect(contrast(bg('r-tick-low'), page)).toBeGreaterThanOrEqual(3);
    expect(contrast(bg('r-tick-high'), page)).toBeGreaterThanOrEqual(3);
  }
  expect(contrast(bg('r-dot'), track)).toBeGreaterThanOrEqual(3);
  for (const id of ['r-label-low', 'r-label-high', 'r-estimate']) {
    const ink = flat(tree.getByTestId(id, H).props.style).color as string;
    expect(contrast(ink, theme.c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
  }
  expectLabelled(tree);
  expectScalable(tree);
});

describe('PP-2.9 shipping', () => {
  it('PP-2.9 RangeBar is exported from the entry', () => {
    expect(typeof (require('..') as Record<string, unknown>).RangeBar).toBe('function');
  });
});
