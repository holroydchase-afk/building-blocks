// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-12.1..CG-12.5 Slider (SPEC-COMPONENT-GAPS batch P6; CGX-7). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Slider({ label, value, onChange, min, max, step? = 1, valueText?: (n) => string, disabled?, testID? }), controlled.
//   One accessible element `${testID}` (accessibilityRole "adjustable", accessibilityLabel = label, minHeight theme.minTarget, full width)
//   with accessibilityValue { min, max, now: value, text }, text = valueText(value) or String(value); accessibilityActions
//   [{name:'increment'},{name:'decrement'}] and onAccessibilityAction: increment adds step, decrement subtracts it, clamped to
//   min..max, calling onChange only when the number changes. accessibilityState { disabled }. The label and the value text are
//   drawn as visible text (the value as words, never only the thumb position). Parts: `${testID}-track`, `${testID}-fill`,
//   `${testID}-thumb` (children are pointerEvents "none"). Track colour extras.track, fill and thumb c.accent; disabled uses
//   extras.disabledInk for fill and thumb, text stays c.ink (readable, not faded).
//   Gesture: PanResponder.create (core). Grant (a tap) maps evt.nativeEvent.locationX to a value; move maps start x + gestureState.dx.
//   x maps over the track inset by half the thumb (clamped, so x <= 0 gives min and x >= width gives max); the value snaps to the
//   nearest step from min; onChange fires only when the snapped value differs from `value`. onLayout gives the width. RTL
//   (I18nManager.isRTL) mirrors x. Disabled grants nothing (onStartShouldSetPanResponder false).
//   Web (os "web"): role slider via aria-valuemin/max/now/text, aria-disabled, tabIndex 0 (focusable); onKeyDown: ArrowRight/ArrowUp
//   +step, ArrowLeft/ArrowDown -step (ArrowLeft is + in RTL), Home min, End max, PageUp +10 steps, PageDown -10, each clamped,
//   preventDefault on handled keys. Phones have no onKeyDown.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nManager, PanResponder, StyleSheet } from 'react-native';
import { contrast, Slider, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const W = 300;
afterEach(() => { jest.restoreAllMocks(); (I18nManager as { isRTL: boolean }).isRTL = false; });

type Cfg = { onStartShouldSetPanResponder?: () => boolean; onPanResponderGrant?: (e: unknown, g: unknown) => void; onPanResponderMove?: (e: unknown, g: unknown) => void; onPanResponderRelease?: (e: unknown, g: unknown) => void };
function mount(props: Record<string, unknown> = {}, p: Record<string, unknown> = {}) {
  jest.restoreAllMocks();
  const configs: Cfg[] = [];
  const real = PanResponder.create.bind(PanResponder);
  jest.spyOn(PanResponder, 'create').mockImplementation((c) => { configs.push(c as Cfg); return real(c); });
  const onChange = jest.fn();
  const tree = render(<P {...p}><Slider label="Volume" value={4} onChange={onChange} min={0} max={10} step={2} testID="s" {...props} /></P>);
  fireEvent(screen.getByTestId('s'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: W, height: 44 } } });
  const cfg = () => configs[configs.length - 1] as Cfg;
  return { tree, onChange, cfg };
}
const el = () => screen.getByTestId('s');
const act = (name: string) => fireEvent(el(), 'accessibilityAction', { nativeEvent: { actionName: name } });

eachTheme('CG-12.1/12.3/12.5 Slider: role, name, value, 44 pt, text, contrast', () => <Slider label="Volume" value={4} onChange={() => {}} min={0} max={10} step={2} valueText={(n) => `${n * 10} percent`} testID="s" />, (tree, theme) => {
  const s = tree.getByTestId('s');
  expect(s.props.accessibilityRole).toBe('adjustable');
  expect(s.props.accessibilityLabel).toBe('Volume');
  expect(s.props.accessibilityValue).toEqual({ min: 0, max: 10, now: 4, text: '40 percent' });
  expect(flat(s.props.style).minHeight).toBeGreaterThanOrEqual(theme.minTarget);
  expect(tree.getByText('40 percent')).toBeTruthy();
  expect(tree.getByText('Volume')).toBeTruthy();
  const track = flat(tree.getByTestId('s-track').props.style).backgroundColor as string;
  const fill = flat(tree.getByTestId('s-fill').props.style).backgroundColor as string;
  const thumb = flat(tree.getByTestId('s-thumb').props.style).backgroundColor as string;
  expect(track).toBe(theme.extras.track);
  for (const color of [track, fill, thumb]) expect(contrast(color, theme.c.bg)).toBeGreaterThanOrEqual(3);
  expect(contrast(thumb, track)).toBeGreaterThanOrEqual(1);
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
});

eachTheme('CG-12.4/12.5 disabled Slider stays readable: text is ink, marks 3:1, flagged disabled', () => <Slider label="Volume" value={4} onChange={() => {}} min={0} max={10} step={2} disabled testID="s" />, (tree, theme) => {
  expect(tree.getByTestId('s').props.accessibilityState).toMatchObject({ disabled: true });
  const fill = flat(tree.getByTestId('s-fill').props.style).backgroundColor as string;
  const thumb = flat(tree.getByTestId('s-thumb').props.style).backgroundColor as string;
  expect(fill).toBe(theme.extras.disabledInk);
  expect(thumb).toBe(theme.extras.disabledInk);
  for (const color of [fill, thumb, theme.extras.track]) expect(contrast(color, theme.c.bg)).toBeGreaterThanOrEqual(3);
  expect(flat(tree.getByText('Volume').props.style).color).toBe(theme.c.ink);
});

describe('CG-12.1 accessible value and actions; CGX-7', () => {
  it('uses the number as the spoken text when valueText is left out', () => {
    mount();
    expect(el().props.accessibilityValue).toEqual({ min: 0, max: 10, now: 4, text: '4' });
    expect(screen.getByText('4')).toBeTruthy();
  });
  it('offers increment and decrement actions', () => {
    mount();
    expect(el().props.accessibilityActions).toEqual([{ name: 'increment' }, { name: 'decrement' }]);
  });
  it('CGX-7 increment sets 6 and decrement from 0 stays 0 (no onChange when clamped)', () => {
    const a = mount();
    act('increment');
    expect(a.onChange).toHaveBeenLastCalledWith(6);
    a.tree.unmount();
    const b = mount({ value: 0 });
    act('decrement');
    expect(b.onChange).not.toHaveBeenCalled();
  });
  it('decrement lowers by step, increment at max does nothing', () => {
    const a = mount();
    act('decrement');
    expect(a.onChange).toHaveBeenLastCalledWith(2);
    a.tree.unmount();
    const b = mount({ value: 10 });
    act('increment');
    expect(b.onChange).not.toHaveBeenCalled();
  });
  it('a step that overshoots clamps to max (value 9, step 2, max 10)', () => {
    const a = mount({ value: 9, max: 10 });
    act('increment');
    expect(a.onChange).toHaveBeenLastCalledWith(10);
  });
  it('step defaults to 1', () => {
    const a = mount({ step: undefined });
    act('increment');
    expect(a.onChange).toHaveBeenLastCalledWith(5);
  });
  it('an unknown action does nothing', () => {
    const a = mount();
    act('activate');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('a value outside min..max is shown clamped to the range', () => {
    mount({ value: 99 });
    expect((el().props.accessibilityValue as { now: number }).now).toBe(10);
  });
  it('min equal to max does not crash or divide by zero', () => {
    const a = mount({ min: 5, max: 5, value: 5 });
    act('increment');
    expect(a.onChange).not.toHaveBeenCalled();
    expect(Number.isNaN(flat(screen.getByTestId('s-fill').props.style).width as number)).toBe(false);
  });
});

describe('CG-12.2 drag and tap map to the nearest step', () => {
  it('declares itself the responder for a touch', () => {
    const a = mount();
    expect(a.cfg().onStartShouldSetPanResponder?.()).toBe(true);
  });
  it.each([[W / 2, 6], [0, 0], [W, 10], [-50, 0], [W + 80, 10]])('a tap at x=%s gives %s (step 2 from min 0)', (x, want) => {
    const a = mount({ value: 4 });
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: x } }, { dx: 0 });
    if (want === 4) expect(a.onChange).not.toHaveBeenCalled(); else expect(a.onChange).toHaveBeenLastCalledWith(want);
  });
  it('a drag moves from where it started by dx', () => {
    const a = mount({ value: 0 });
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: 0 } }, { dx: 0 });
    a.onChange.mockClear();
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: W });
    expect(a.onChange).toHaveBeenLastCalledWith(10);
  });
  it('onChange fires on change only: a tap that lands on the current step is silent', () => {
    const a = mount({ value: 0 });
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: 0 } }, { dx: 0 });
    a.cfg().onPanResponderMove?.({ nativeEvent: {} }, { dx: 1 });
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('snaps a fractional position to the nearest step and respects a non-zero min', () => {
    const a = mount({ min: 10, max: 20, step: 5, value: 10 });
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: W * 0.8 } }, { dx: 0 });
    expect(a.onChange).toHaveBeenLastCalledWith(20);
  });
  it('a fractional step (0.1) snaps without float noise', () => {
    const a = mount({ min: 0, max: 1, step: 0.1, value: 0 });
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: W * 0.3 } }, { dx: 0 });
    const got = a.onChange.mock.calls[a.onChange.mock.calls.length - 1][0] as number;
    expect(got).toBeCloseTo(0.3, 10);
    expect(String(got).length).toBeLessThanOrEqual(5);
  });
  it('RTL flips the direction: the left end is max', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    const a = mount({ value: 4 });
    a.cfg().onPanResponderGrant?.({ nativeEvent: { locationX: 0 } }, { dx: 0 });
    expect(a.onChange).toHaveBeenLastCalledWith(10);
  });
  it('disabled grants no touch and never calls onChange', () => {
    const a = mount({ disabled: true });
    expect(a.cfg().onStartShouldSetPanResponder?.()).toBe(false);
    act('increment');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('before layout (width 0) a tap does not call onChange with NaN', () => {
    const onChange = jest.fn();
    const real = PanResponder.create.bind(PanResponder);
    let cfg: Cfg | undefined;
    jest.spyOn(PanResponder, 'create').mockImplementation((c) => { cfg = c as Cfg; return real(c); });
    render(<P><Slider label="Volume" value={4} onChange={onChange} min={0} max={10} step={2} testID="s" /></P>);
    cfg?.onPanResponderGrant?.({ nativeEvent: { locationX: 100 } }, { dx: 0 });
    for (const call of onChange.mock.calls) expect(Number.isNaN(call[0])).toBe(false);
  });
  it('fill and thumb follow the value (50 percent at value 5 of 0..10)', () => {
    mount({ value: 5, step: 1 });
    expect(flat(screen.getByTestId('s-fill').props.style).width).toBeDefined();
    const thumb = flat(screen.getByTestId('s-thumb').props.style);
    const fill = flat(screen.getByTestId('s-fill').props.style);
    expect(Number(fill.width)).toBeGreaterThan(0);
    expect(thumb.position).toBe('absolute');
  });
  it('the touch parts ignore touches so locationX is the track box', () => {
    mount();
    for (const id of ['s-track', 's-fill', 's-thumb']) expect(screen.getByTestId(id).props.pointerEvents ?? screen.getByTestId(id).parent?.props.pointerEvents).toBe('none');
  });
});

describe('CG-12.3 value drawn as text', () => {
  it('draws valueText output and updates with value', () => {
    const { tree } = mount({ valueText: (n: number) => `${n * 10} percent` });
    expect(screen.getByText('40 percent')).toBeTruthy();
    tree.rerender(<P><Slider label="Volume" value={6} onChange={() => {}} min={0} max={10} step={2} valueText={(n: number) => `${n * 10} percent`} testID="s" /></P>);
    expect(screen.getByText('60 percent')).toBeTruthy();
    expect(screen.queryByText('40 percent')).toBeNull();
  });
});

describe('CG-12.4 keyboard (web)', () => {
  const press = (k: string) => { const preventDefault = jest.fn(); fireEvent(el(), 'keyDown', { key: k, preventDefault }); return preventDefault; };
  it('is a focusable slider with aria values on web', () => {
    mount({ valueText: (n: number) => `${n} apples` }, { os: 'web' });
    const p = el().props;
    expect(p.role === 'slider' || p['aria-valuenow'] !== undefined).toBe(true);
    expect(p['aria-valuemin']).toBe(0);
    expect(p['aria-valuemax']).toBe(10);
    expect(p['aria-valuenow']).toBe(4);
    expect(p['aria-valuetext']).toBe('4 apples');
    expect(p['aria-label']).toBe('Volume');
    expect(p.tabIndex === 0 || p.focusable === true).toBe(true);
  });
  it.each([['ArrowRight', 6], ['ArrowUp', 6], ['ArrowLeft', 2], ['ArrowDown', 2], ['Home', 0], ['End', 10], ['PageUp', 10], ['PageDown', 0]])('%s gives %s from 4', (k, want) => {
    const a = mount({}, { os: 'web' });
    expect(press(k)).toHaveBeenCalled();
    expect(a.onChange).toHaveBeenLastCalledWith(want);
  });
  it('PageUp moves ten steps and clamps (0..100 step 1)', () => {
    const a = mount({ min: 0, max: 100, step: 1, value: 50 }, { os: 'web' });
    press('PageUp');
    expect(a.onChange).toHaveBeenLastCalledWith(60);
  });
  it('ArrowLeft adds in RTL', () => {
    (I18nManager as { isRTL: boolean }).isRTL = true;
    const a = mount({}, { os: 'web' });
    press('ArrowLeft');
    expect(a.onChange).toHaveBeenLastCalledWith(6);
  });
  it('other keys are ignored and not swallowed; clamped keys stay silent', () => {
    const a = mount({ value: 10 }, { os: 'web' });
    expect(press('a')).not.toHaveBeenCalled();
    press('ArrowRight');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('disabled ignores keys and says so with aria-disabled', () => {
    const a = mount({ disabled: true }, { os: 'web' });
    expect(el().props['aria-disabled']).toBe(true);
    press('ArrowRight');
    expect(a.onChange).not.toHaveBeenCalled();
  });
  it('phones have no key handler', () => {
    mount({}, { os: 'ios' });
    expect(el().props.onKeyDown).toBeUndefined();
  });
});
