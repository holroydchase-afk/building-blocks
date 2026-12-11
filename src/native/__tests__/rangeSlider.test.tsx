// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-30..TK-34 RangeSlider (SPEC-TUNING-KIT, PR D, from Role Radar #13). Written first (red) by qa-tdd, 2026-12-11.
//
// ===== CONTRACT for the engineer =====
// RangeSlider({ label, low, high, onChange(low, high), min, max, step? = 1, minGap? = step, format?: (n) => string, disabled?, testID? }),
//   controlled, in src/native/components/RangeSlider.tsx, exported from '..' (the /native entry).
//   Root `${testID}`: a plain group (no adjustable role) that owns the layout (onLayout width) and the single PanResponder.
//   Two handles, each accessible, accessibilityRole "adjustable", minHeight theme.minTarget:
//     `${testID}-low`  accessibilityLabel `${label}, lowest`,  accessibilityValue { min, max, now: low,  text: format(low)  }
//     `${testID}-high` accessibilityLabel `${label}, highest`, accessibilityValue { min, max, now: high, text: format(high) }
//     accessibilityActions [{name:'increment'},{name:'decrement'}] and accessibilityState { disabled }.
//   Visible text: the label, and `${format(low)} to ${format(high)}` (format defaults to String).
//   Parts: `${testID}-track`, `${testID}-fill` (between the handles), `${testID}-low-thumb`, `${testID}-high-thumb`.
//     Track extras.track; fill and thumbs c.accent; disabled fill and thumbs extras.disabledInk, label and value text c.muted (UXR-R2); the disabled track is extras.disabledFill (UXR-R1).
//   Normalising: low > high are swapped; both clamp to [min, max]; no onChange on mount. max <= min: both handles disabled, no onChange ever.
//   Moves (action, key, drag): the result snaps to the step grid from min (clean(): float noise removed), then the low handle is
//     limited to [min, high - minGap] and the high handle to [low + minGap, max]. onChange(low, high) fires only when the
//     handle's value really changes. increment/decrement and ArrowRight/ArrowUp/ArrowLeft/ArrowDown move by step; PageUp/PageDown
//     by 10 steps; Home/End go to that handle's limit (low: min / high - minGap; high: low + minGap / max).
//   Gesture: one PanResponder.create on the root. Grant maps evt.nativeEvent.locationX like Slider (track inset by half a 28 pt
//     thumb, so x = 14 + fraction * (width - 28)), picks the NEARER handle (by value distance) and keeps it for the whole drag; move
//     maps start x + dx. Disabled (or max <= min) grants nothing.
//   Web (os "web"): each handle role slider with aria-valuemin/max/now/text, aria-label, aria-disabled, tabIndex 0, onKeyDown with
//     preventDefault on handled keys. Phones have no onKeyDown.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { PanResponder, StyleSheet } from 'react-native';
import { contrast, RangeSlider, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const W = 300;
const ROOM = W - 28;
/** The x of a fraction of the track (0..1), as the gesture maps it. */
const xOf = (f: number) => 14 + f * ROOM;
afterEach(() => { jest.restoreAllMocks(); });

type Cfg = { onStartShouldSetPanResponder?: () => boolean; onPanResponderGrant?: (e: unknown, g: unknown) => void; onPanResponderMove?: (e: unknown, g: unknown) => void };
function mount(props: Record<string, unknown> = {}, p: Record<string, unknown> = {}) {
  jest.restoreAllMocks();
  const configs: Cfg[] = [];
  const real = PanResponder.create.bind(PanResponder);
  jest.spyOn(PanResponder, 'create').mockImplementation((c) => { configs.push(c as Cfg); return real(c); });
  const onChange = jest.fn();
  const tree = render(<P {...p}><RangeSlider label="Pay" low={2} high={8} onChange={onChange} min={0} max={10} step={1} testID="r" {...props} /></P>);
  fireEvent(screen.getByTestId('r'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: W, height: 44 } } });
  const cfg = () => configs[configs.length - 1] as Cfg;
  return { tree, onChange, cfg };
}
const lo = () => screen.getByTestId('r-low');
const hi = () => screen.getByTestId('r-high');
const act = (el: () => ReturnType<typeof lo>, name: string) => fireEvent(el(), 'accessibilityAction', { nativeEvent: { actionName: name } });
const press = (el: () => ReturnType<typeof lo>, k: string) => { const preventDefault = jest.fn(); fireEvent(el(), 'keyDown', { key: k, preventDefault }); return preventDefault; };
const tap = (a: ReturnType<typeof mount>, f: number) => a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: xOf(f) } }, { dx: 0 });

eachTheme('TK-30/34 RangeSlider: two named adjustable handles, values, 44 pt, text, contrast', () => <RangeSlider label="Pay" low={40} high={80} onChange={() => {}} min={0} max={100} step={5} format={(n) => `$${n}K`} testID="r" />, (tree, theme) => {
  const l = tree.getByTestId('r-low');
  const h = tree.getByTestId('r-high');
  expect(l.props.accessibilityRole).toBe('adjustable');
  expect(h.props.accessibilityRole).toBe('adjustable');
  expect(l.props.accessibilityLabel).toBe('Pay, lowest');
  expect(h.props.accessibilityLabel).toBe('Pay, highest');
  expect(l.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 40, text: '$40K' });
  expect(h.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 80, text: '$80K' });
  expect(flat(l.props.style).minHeight).toBeGreaterThanOrEqual(theme.minTarget);
  expect(flat(h.props.style).minHeight).toBeGreaterThanOrEqual(theme.minTarget);
  expect(tree.getByText('$40K to $80K')).toBeTruthy();
  expect(tree.getByText('Pay')).toBeTruthy();
  const track = flat(tree.getByTestId('r-track').props.style).backgroundColor as string;
  const fill = flat(tree.getByTestId('r-fill').props.style).backgroundColor as string;
  const t1 = flat(tree.getByTestId('r-low-thumb').props.style).backgroundColor as string;
  const t2 = flat(tree.getByTestId('r-high-thumb').props.style).backgroundColor as string;
  expect(track).toBe(theme.extras.track);
  for (const color of [track, fill, t1, t2]) expect(contrast(color, theme.c.bg)).toBeGreaterThanOrEqual(3);
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
});

eachTheme('TK-34 disabled RangeSlider stays readable: text is muted (UXR-R2), marks 3:1, both handles flagged disabled', () => <RangeSlider label="Pay" low={2} high={8} onChange={() => {}} min={0} max={10} disabled testID="r" />, (tree, theme) => {
  expect(tree.getByTestId('r-low').props.accessibilityState).toMatchObject({ disabled: true });
  expect(tree.getByTestId('r-high').props.accessibilityState).toMatchObject({ disabled: true });
  for (const id of ['r-fill', 'r-low-thumb', 'r-high-thumb']) {
    const color = flat(tree.getByTestId(id).props.style).backgroundColor as string;
    expect(color).toBe(theme.extras.disabledInk);
    expect(contrast(color, theme.c.bg)).toBeGreaterThanOrEqual(3);
  }
  expect(flat(tree.getByText('Pay').props.style).color).toBe(theme.c.muted);
});

describe('TK-30 handles, values and visible text', () => {
  it('the range is drawn as words with the default format, and handles are enabled', () => {
    mount();
    expect(screen.getByText('2 to 8')).toBeTruthy();
    expect(lo().props.accessibilityValue).toEqual({ min: 0, max: 10, now: 2, text: '2' });
    expect(hi().props.accessibilityValue).toEqual({ min: 0, max: 10, now: 8, text: '8' });
    expect(lo().props.accessibilityState).toMatchObject({ disabled: false });
    expect(lo().props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }]);
  });
  it('units are a parameter: "12 px" and the text follows the props', () => {
    const { tree } = mount({ low: 4, high: 12, max: 20, format: (n: number) => `${n} px` });
    expect(screen.getByText('4 px to 12 px')).toBeTruthy();
    expect(hi().props.accessibilityValue.text).toBe('12 px');
    tree.rerender(<P><RangeSlider label="Pay" low={6} high={12} onChange={() => {}} min={0} max={20} format={(n: number) => `${n} px`} testID="r" /></P>);
    expect(screen.getByText('6 px to 12 px')).toBeTruthy();
    expect(screen.queryByText('4 px to 12 px')).toBeNull();
  });
  it('rendering never calls onChange', () => {
    const a = mount({ low: 8, high: 2 });
    expect(a.onChange).not.toHaveBeenCalled();
  });
});

describe('TK-31 accessibility actions: step, clamp, minGap, grid', () => {
  it('increment and decrement move the named handle by step and pass both values', () => {
    const a = mount();
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(3, 8);
    act(lo, 'decrement');
    expect(a.onChange).toHaveBeenLastCalledWith(1, 8);
    act(hi, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(2, 9);
    act(hi, 'decrement');
    expect(a.onChange).toHaveBeenLastCalledWith(2, 7);
    expect(a.onChange).toHaveBeenCalledTimes(4);
  });
  it('an unknown action does nothing', () => {
    const a = mount();
    act(lo, 'activate');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('limits: low cannot go under min, high cannot go over max, and a clamped move is silent', () => {
    const a = mount({ low: 0, high: 10 });
    act(lo, 'decrement');
    act(hi, 'increment');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('a step that overshoots clamps to the limit (high 9, step 2, max 10)', () => {
    const a = mount({ low: 1, high: 9, step: 2, max: 10 });
    act(hi, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(1, 10);
  });
  it('the low handle never passes high - minGap (default gap is one step)', () => {
    const a = mount({ low: 7, high: 8 });
    act(lo, 'increment');
    expect(a.onChange).not.toHaveBeenCalled();
    const b = mount({ low: 6, high: 8, step: 5, max: 20, min: 0 });
    act(lo, 'increment');
    expect(b.onChange).not.toHaveBeenCalled();
  });
  it('the high handle never goes under low + minGap', () => {
    const a = mount({ low: 2, high: 3 });
    act(hi, 'decrement');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('an explicit minGap of 20 holds the handles 20 apart (step 5, 0..100)', () => {
    const a = mount({ min: 0, max: 100, step: 5, minGap: 20, low: 25, high: 50 });
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(30, 50);
    a.onChange.mockClear();
    act(lo, 'increment');
    expect(a.onChange).not.toHaveBeenCalled();
    act(hi, 'decrement');
    expect(a.onChange).toHaveBeenLastCalledWith(25, 45);
  });
  it('a step grid counts from min (min 3, step 5: 3, 8, 13, 18, 23)', () => {
    const a = mount({ min: 3, max: 23, step: 5, low: 8, high: 18 });
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(13, 18);
    act(hi, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(8, 23);
    expect(screen.getByText('8 to 18')).toBeTruthy();
  });
  it('an off-grid value snaps to the grid when it moves (low 9 on a 3, 8, 13 grid, increment gives 13)', () => {
    const a = mount({ min: 3, max: 23, step: 5, low: 9, high: 23 });
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(13, 23);
  });
  it('float step 0.1 gives 0.3 and 0.8 exactly, with no float noise', () => {
    const a = mount({ min: 0, max: 1, step: 0.1, low: 0.2, high: 0.7 });
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(0.3, 0.7);
    act(hi, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(0.2, 0.8);
    act(hi, 'decrement');
    expect(a.onChange).toHaveBeenLastCalledWith(0.2, 0.6);
  });
  it('float step 0.1 keeps minGap with no float noise (gap 0.1: low 0.5, high 0.6, low cannot move up)', () => {
    const a = mount({ min: 0, max: 1, step: 0.1, low: 0.5, high: 0.6 });
    act(lo, 'increment');
    expect(a.onChange).not.toHaveBeenCalled();
  });
});

describe('TK-31 keyboard (web)', () => {
  const web = { os: 'web' };
  it('each handle is a focusable slider with aria values on web', () => {
    mount({ format: (n: number) => `$${n}K` }, web);
    for (const [el, name, now] of [[lo(), 'Pay, lowest', 2], [hi(), 'Pay, highest', 8]] as const) {
      expect(el.props['aria-label']).toBe(name);
      expect(el.props.role === 'slider' || el.props['aria-valuenow'] !== undefined).toBe(true);
      expect(el.props['aria-valuenow']).toBe(now);
      expect(el.props['aria-valuetext']).toBe(`$${now}K`);
      expect(el.props.tabIndex === 0 || el.props.focusable === true).toBe(true);
    }
  });
  it.each([['ArrowRight', 3, 8], ['ArrowUp', 3, 8], ['ArrowLeft', 1, 8], ['ArrowDown', 1, 8], ['Home', 0, 8], ['End', 7, 8]])('low handle %s gives %s, %s', (k, l, h) => {
    const a = mount({}, web);
    expect(press(lo, k)).toHaveBeenCalled();
    expect(a.onChange).toHaveBeenLastCalledWith(l, h);
  });
  it.each([['ArrowRight', 2, 9], ['ArrowUp', 2, 9], ['ArrowLeft', 2, 7], ['ArrowDown', 2, 7], ['Home', 2, 3], ['End', 2, 10]])('high handle %s gives %s, %s', (k, l, h) => {
    const a = mount({}, web);
    expect(press(hi, k)).toHaveBeenCalled();
    expect(a.onChange).toHaveBeenLastCalledWith(l, h);
  });
  it('End on the low handle stops at high - minGap, Home on the high handle at low + minGap (minGap 20)', () => {
    const a = mount({ min: 0, max: 100, step: 5, minGap: 20, low: 25, high: 60 }, web);
    press(lo, 'End');
    expect(a.onChange).toHaveBeenLastCalledWith(40, 60);
    press(hi, 'Home');
    expect(a.onChange).toHaveBeenLastCalledWith(25, 45);
  });
  it('PageUp and PageDown move ten steps (0..100 step 1)', () => {
    const a = mount({ min: 0, max: 100, step: 1, low: 20, high: 80 }, web);
    press(lo, 'PageUp');
    expect(a.onChange).toHaveBeenLastCalledWith(30, 80);
    press(hi, 'PageDown');
    expect(a.onChange).toHaveBeenLastCalledWith(20, 70);
    press(lo, 'PageDown');
    expect(a.onChange).toHaveBeenLastCalledWith(10, 80);
    press(hi, 'PageUp');
    expect(a.onChange).toHaveBeenLastCalledWith(20, 90);
  });
  it('PageUp clamps at the limits: high 95 goes to 100, low 75 stops at high - gap (79)', () => {
    const a = mount({ min: 0, max: 100, step: 1, low: 20, high: 95 }, web);
    press(hi, 'PageUp');
    expect(a.onChange).toHaveBeenLastCalledWith(20, 100);
    a.tree.unmount();
    const b = mount({ min: 0, max: 100, step: 1, low: 75, high: 80 }, web);
    press(lo, 'PageUp');
    expect(b.onChange).toHaveBeenLastCalledWith(79, 80);
  });
  it('PageDown on a float grid (step 0.1, 10 steps = 1) clamps to min and stays clean', () => {
    const a = mount({ min: 0, max: 2, step: 0.1, low: 0.7, high: 1.9 }, web);
    press(lo, 'PageDown');
    expect(a.onChange).toHaveBeenLastCalledWith(0, 1.9);
    press(hi, 'PageDown');
    expect(a.onChange).toHaveBeenLastCalledWith(0.7, 0.9);
  });
  it('other keys are ignored and not swallowed; clamped keys stay silent', () => {
    const a = mount({ low: 0, high: 10 }, web);
    expect(press(lo, 'a')).not.toHaveBeenCalled();
    press(lo, 'ArrowLeft');
    press(lo, 'Home');
    press(hi, 'ArrowRight');
    press(hi, 'End');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('phones have no key handler', () => {
    mount({}, { os: 'ios' });
    expect(lo().props.onKeyDown).toBeUndefined();
    expect(hi().props.onKeyDown).toBeUndefined();
  });
});

describe('TK-32 drag and tap: the nearer handle moves, minGap holds, change only', () => {
  it('declares itself the responder for a touch', () => {
    const a = mount();
    expect(a.cfg().onStartShouldSetPanResponder?.()).toBe(true);
  });
  it('a tap nearer the low handle moves low (value 4: 2 away from low, 4 from high)', () => {
    const a = mount();
    tap(a, 0.4);
    expect(a.onChange).toHaveBeenLastCalledWith(4, 8);
  });
  it('a tap nearer the high handle moves high', () => {
    const a = mount();
    tap(a, 0.9);
    expect(a.onChange).toHaveBeenLastCalledWith(2, 9);
    a.onChange.mockClear();
    tap(a, 0.6);
    expect(a.onChange).toHaveBeenLastCalledWith(2, 6);
  });
  it('a tap beyond either end goes to that end (below min moves low, above max moves high)', () => {
    const a = mount();
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: -50 } }, { dx: 0 });
    expect(a.onChange).toHaveBeenLastCalledWith(0, 8);
    a.onChange.mockClear();
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: W + 80 } }, { dx: 0 });
    expect(a.onChange).toHaveBeenLastCalledWith(2, 10);
  });
  it('a drag moves the grabbed handle from where it started by dx', () => {
    const a = mount();
    tap(a, 0.2);
    expect(a.onChange).not.toHaveBeenCalled();
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: 0.3 * ROOM });
    expect(a.onChange).toHaveBeenLastCalledWith(5, 8);
  });
  it('dragging low past high stops at high - minGap and does not switch handles', () => {
    const a = mount();
    tap(a, 0.2);
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: ROOM });
    expect(a.onChange).toHaveBeenLastCalledWith(7, 8);
    for (const call of a.onChange.mock.calls) expect(call[1]).toBe(8);
  });
  it('dragging high past low stops at low + minGap, and past max stops at max', () => {
    const a = mount();
    tap(a, 0.8);
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: -ROOM });
    expect(a.onChange).toHaveBeenLastCalledWith(2, 3);
    a.onChange.mockClear();
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: ROOM });
    expect(a.onChange).toHaveBeenLastCalledWith(2, 10);
  });
  it('a larger minGap holds while dragging (gap 3: low stops at 5 when high is 8)', () => {
    const a = mount({ minGap: 3 });
    tap(a, 0.2);
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: ROOM });
    expect(a.onChange).toHaveBeenLastCalledWith(5, 8);
  });
  it('onChange fires on change only: a tap on the current value and a nudge inside the same step are silent', () => {
    const a = mount();
    tap(a, 0.2);
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: 1 });
    tap(a, 0.8);
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: -1 });
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('snaps to the step grid from a non-zero min (min 10, max 20, step 5)', () => {
    const a = mount({ min: 10, max: 20, step: 5, low: 10, high: 20, minGap: 5 });
    tap(a, 0.55);
    expect(a.onChange).toHaveBeenCalledTimes(1);
    const call = a.onChange.mock.calls[0] as number[];
    expect(call[0] === 15 || call[1] === 15).toBe(true);
  });
  it('a fractional step (0.1) snaps without float noise', () => {
    const a = mount({ min: 0, max: 1, step: 0.1, low: 0, high: 1 });
    tap(a, 0.3);
    expect(a.onChange).toHaveBeenLastCalledWith(0.3, 1);
    const got = a.onChange.mock.calls[0][0] as number;
    expect(String(got).length).toBeLessThanOrEqual(5);
  });
  it('before layout (width 0) a tap never calls onChange with NaN', () => {
    const onChange = jest.fn();
    const real = PanResponder.create.bind(PanResponder);
    let cfg: Cfg | undefined;
    jest.spyOn(PanResponder, 'create').mockImplementation((c) => { cfg = c as Cfg; return real(c); });
    render(<P><RangeSlider label="Pay" low={2} high={8} onChange={onChange} min={0} max={10} testID="r" /></P>);
    cfg?.onPanResponderGrant?.({ nativeEvent: { locationX: 100 } }, { dx: 0 });
    for (const call of onChange.mock.calls) { expect(Number.isNaN(call[0])).toBe(false); expect(Number.isNaN(call[1])).toBe(false); }
  });
});

describe('TK-33 invalid props are safe', () => {
  it('low above high is swapped: handles and text show 2 and 8, and a move works on the swapped values', () => {
    const a = mount({ low: 8, high: 2 });
    expect(screen.getByText('2 to 8')).toBeTruthy();
    expect(lo().props.accessibilityValue.now).toBe(2);
    expect(hi().props.accessibilityValue.now).toBe(8);
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(3, 8);
  });
  it('values outside the range clamp (low -5 and high 50 in 0..10)', () => {
    mount({ low: -5, high: 50 });
    expect(screen.getByText('0 to 10')).toBeTruthy();
    expect(lo().props.accessibilityValue.now).toBe(0);
    expect(hi().props.accessibilityValue.now).toBe(10);
  });
  it('both values above max clamp to max and below min to min without a crash', () => {
    mount({ low: 40, high: 50 });
    expect(hi().props.accessibilityValue.now).toBe(10);
    expect(lo().props.accessibilityValue.now).toBeLessThanOrEqual(10);
    expect(Number.isNaN(lo().props.accessibilityValue.now)).toBe(false);
  });
  it.each([[5, 5], [10, 0], [3, -3]])('min %s, max %s: both handles disabled, nothing ever calls onChange, no NaN', (min, max) => {
    const a = mount({ min, max, low: 5, high: 5 }, { os: 'web' });
    expect(lo().props.accessibilityState).toMatchObject({ disabled: true });
    expect(hi().props.accessibilityState).toMatchObject({ disabled: true });
    act(lo, 'increment');
    act(lo, 'decrement');
    act(hi, 'increment');
    act(hi, 'decrement');
    for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'PageUp', 'PageDown']) { press(lo, k); press(hi, k); }
    expect(a.cfg().onStartShouldSetPanResponder?.()).toBe(false);
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: 100 } }, { dx: 0 });
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: 50 });
    expect(a.onChange).not.toHaveBeenCalled();
    for (const id of ['r-fill', 'r-low-thumb', 'r-high-thumb']) {
      const s = flat(screen.getByTestId(id).props.style);
      for (const v of [s.width, s.left]) if (v !== undefined) expect(Number.isNaN(Number(v))).toBe(false);
    }
  });
  it('a minGap wider than the range does not crash or call onChange with NaN', () => {
    const a = mount({ minGap: 50 });
    act(lo, 'increment');
    act(hi, 'decrement');
    for (const call of a.onChange.mock.calls) for (const v of call as number[]) expect(Number.isNaN(v)).toBe(false);
  });
  it('a step of 0 or less does not hang or call onChange with NaN', () => {
    const a = mount({ step: 0 });
    act(lo, 'increment');
    tap(a, 0.5);
    for (const call of a.onChange.mock.calls) for (const v of call as number[]) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('TK-34 disabled blocks every change', () => {
  it('actions, keys and touches do nothing and the handles say disabled', () => {
    const a = mount({ disabled: true }, { os: 'web' });
    expect(a.cfg().onStartShouldSetPanResponder?.()).toBe(false);
    act(lo, 'increment');
    act(hi, 'decrement');
    for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'PageUp', 'PageDown']) { press(lo, k); press(hi, k); }
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: xOf(0.4) } }, { dx: 0 });
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: 40 });
    expect(a.onChange).not.toHaveBeenCalled();
    expect(lo().props['aria-disabled']).toBe(true);
    expect(hi().props['aria-disabled']).toBe(true);
    expect(lo().props.accessibilityState).toMatchObject({ disabled: true });
  });
  it('a disabled slider still shows its range as text', () => {
    mount({ disabled: true });
    expect(screen.getByText('2 to 8')).toBeTruthy();
  });
  it('enabling it again (rerender) works', () => {
    const a = mount({ disabled: true });
    a.tree.rerender(<P><RangeSlider label="Pay" low={2} high={8} onChange={a.onChange} min={0} max={10} testID="r" /></P>);
    act(lo, 'increment');
    expect(a.onChange).toHaveBeenLastCalledWith(3, 8);
  });
});
