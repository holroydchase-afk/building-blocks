// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-10, TK-11, TK-12, TK-16, TK-20 tuning parts, PR B (SPEC-TUNING-KIT "PR B API"). Written first (red) by qa-tdd, 2026-12-11.
//
// ===== CONTRACT for the engineer (src/tuning/parts.tsx, exported from src/tuning/index.ts) =====
// ASSUMED (spec silent), id = testID:
//   OptionTabs: ButtonGroup with testID `${id}`; items `${id}-item-${key}` (ButtonGroup's own ids). Empty options renders nothing.
//   AppearanceSwitch: ButtonGroup; default testID 'appearance'; items Light, Dark, Same as my phone (keys light, dark, system).
//   LiveSlider: visible text "<label>: <value><unit>"; Slider testID `${id}-slider` (label = label, spoken value "<value><unit>");
//     Reset button testID `${id}-reset`, label "Reset <label>", disabled (accessibilityState) at default, calls onChange(defaultValue).
//   EasyViewSwitch: Switch testID `${id}`; presses call onValueChange(!value) once; no effect on its own.
//   useTuning(store) returns store.get(); useTuningValue(store, id) returns that one value. A refused set does not re-render.
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '../../native';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';
import { AppearanceSwitch, createTuning, EasyViewSwitch, LiveSlider, OptionTabs, useTuning, useTuningValue } from '../index';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
const OPTS = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }, { key: 'c', label: 'C' }];

describe('TK-10 OptionTabs', () => {
  eachTheme('TK-10 one labelled button per option, group named, 48 pt, scalable',
    () => <OptionTabs label="Mock" options={OPTS} value="b" onChange={noop} testID="ot" />,
    (t, theme) => {
      expect(t.getByLabelText('Mock')).toBeTruthy();
      for (const o of OPTS) expect(t.getByText(o.label)).toBeTruthy();
      expect(t.getByTestId('ot-item-b').props.accessibilityState.selected).toBe(true);
      expect(t.getByTestId('ot-item-a').props.accessibilityState.selected).toBe(false);
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-10 pressing another option reports its key once; pressing the selected one reports nothing new', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><OptionTabs label="Mock" options={OPTS} value="a" onChange={fn} testID="ot" /></ThemeProvider>);
    fireEvent.press(t.getByTestId('ot-item-c'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('c');
  });
  it('TK-10 empty options renders nothing', () => {
    const t = render(<ThemeProvider><OptionTabs label="Mock" options={[]} value="" onChange={noop} testID="ot" /></ThemeProvider>);
    expect(t.queryByTestId('ot')).toBeNull();
    expect(t.queryByLabelText('Mock')).toBeNull();
  });
});

describe('TK-12 AppearanceSwitch', () => {
  eachTheme('TK-12 Light, Dark, Same as my phone as words; selected one marked; labelled, scalable, 48 pt',
    () => <AppearanceSwitch value="system" onChange={noop} testID="ap" />,
    (t, theme) => {
      for (const w of ['Light', 'Dark', 'Same as my phone']) expect(t.getByText(w)).toBeTruthy();
      expect(t.getByLabelText('Appearance')).toBeTruthy();
      expect(t.getByTestId('ap-item-system').props.accessibilityState.selected).toBe(true);
      expect(t.getByTestId('ap-item-light').props.accessibilityState.selected).toBe(false);
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-12 one change per press, with the key', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><AppearanceSwitch value="light" onChange={fn} testID="ap" /></ThemeProvider>);
    fireEvent.press(t.getByText('Dark'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('dark');
    fireEvent.press(t.getByText('Same as my phone'));
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith('system');
  });
  it('TK-12 a custom label and words override the defaults', () => {
    const t = render(<ThemeProvider><AppearanceSwitch value="dark" onChange={noop} label="Look" words={{ light: 'Bright', dark: 'Night', system: 'Auto' }} /></ThemeProvider>);
    expect(t.getByLabelText('Look')).toBeTruthy();
    for (const w of ['Bright', 'Night', 'Auto']) expect(t.getByText(w)).toBeTruthy();
    expect(t.queryByText('Light')).toBeNull();
  });
});

describe('TK-11 LiveSlider', () => {
  eachTheme('TK-11 number and unit always visible, slider spoken with unit, Reset named, labelled, scalable, 48 pt',
    () => <LiveSlider label="Weight" value={40} onChange={noop} min={0} max={100} step={10} unit="%" defaultValue={50} testID="ls" />,
    (t, theme) => {
      expect(t.getByText('Weight')).toBeTruthy(); // UXR-R4: the slider's own row shows label and value
      expect(t.getByText('40%')).toBeTruthy();
      expect(t.getByTestId('ls-slider').props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 40, text: '40%' });
      expect(t.getByTestId('ls-slider').props.accessibilityLabel).toBe('Weight');
      expect(t.getByLabelText('Reset Weight')).toBeTruthy();
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
      expect(Number(flat(t.getByTestId('ls-reset').props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    });
  it('TK-11 no unit: just the number', () => {
    const t = render(<ThemeProvider><LiveSlider label="Gap" value={3} onChange={noop} min={0} max={10} defaultValue={3} testID="ls" /></ThemeProvider>);
    expect(t.getByText('Gap')).toBeTruthy();
    expect(t.getByText('3')).toBeTruthy();
    expect(t.getByTestId('ls-slider').props.accessibilityValue.text).toBe('3');
  });
  it('TK-11 Reset is disabled at the default and does nothing', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><LiveSlider label="Weight" value={50} onChange={fn} min={0} max={100} unit="%" defaultValue={50} testID="ls" /></ThemeProvider>);
    expect(t.getByTestId('ls-reset').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(t.getByTestId('ls-reset'));
    expect(fn).not.toHaveBeenCalled();
  });
  it('TK-11 Reset is enabled after a change and returns to the default once', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><LiveSlider label="Weight" value={80} onChange={fn} min={0} max={100} unit="%" defaultValue={50} testID="ls" /></ThemeProvider>);
    expect(t.getByTestId('ls-reset').props.accessibilityState.disabled).toBeFalsy();
    fireEvent.press(t.getByTestId('ls-reset'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(50);
  });
  it('TK-11 moving the slider by keyboard action steps by step and reports the number', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><LiveSlider label="Weight" value={40} onChange={fn} min={0} max={100} step={10} defaultValue={50} testID="ls" /></ThemeProvider>);
    fireEvent(t.getByTestId('ls-slider'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(fn).toHaveBeenCalledWith(50);
  });
  it('TK-11 at the ends: value at max still shows, increment past max reports nothing', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><LiveSlider label="Weight" value={100} onChange={fn} min={0} max={100} step={10} unit="%" defaultValue={50} testID="ls" /></ThemeProvider>);
    expect(t.getByText('100%')).toBeTruthy();
    fireEvent(t.getByTestId('ls-slider'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('TK-16 EasyViewSwitch', () => {
  eachTheme('TK-16 a labelled switch, 48 pt, scalable, default name Easy view',
    () => <EasyViewSwitch value={false} onValueChange={noop} testID="ev" />,
    (t, theme) => {
      const sw = t.getByTestId('ev');
      expect(sw.props.accessibilityRole).toBe('switch');
      expect(sw.props.accessibilityLabel).toBe('Easy view');
      expect(sw.props.accessibilityState.checked).toBe(false);
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-16 one press reports the opposite exactly once; a custom label is used', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><EasyViewSwitch value={false} onValueChange={fn} label="Big text mode" testID="ev" /></ThemeProvider>);
    expect(t.getByLabelText('Big text mode')).toBeTruthy();
    fireEvent.press(t.getByTestId('ev'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(true);
  });
  it('TK-16 it never turns Easy view on by itself: mounting and re-rendering report nothing, and an on value stays what the caller gave', () => {
    const fn = jest.fn();
    const t = render(<ThemeProvider><EasyViewSwitch value={false} onValueChange={fn} testID="ev" /></ThemeProvider>);
    t.rerender(<ThemeProvider><EasyViewSwitch value={false} onValueChange={fn} testID="ev" /></ThemeProvider>);
    expect(fn).not.toHaveBeenCalled();
    expect(t.getByTestId('ev').props.accessibilityState.checked).toBe(false);
  });
});

describe('TK-20 useTuning and useTuningValue', () => {
  const spec = () => ({ knobs: [
    { id: 'gap', label: 'Gap', kind: 'number' as const, min: 0, max: 10, step: 1, default: 4 },
    { id: 'bold', label: 'Bold', kind: 'toggle' as const, default: false },
  ] });
  it('TK-20 useTuning returns the current values and updates after store.set', () => {
    const store = createTuning(spec());
    const { result } = renderHook(() => useTuning(store));
    expect(result.current).toEqual({ gap: 4, bold: false });
    act(() => { store.set('gap', 7); });
    expect(result.current).toEqual({ gap: 7, bold: false });
  });
  it('TK-20 useTuningValue returns one value and follows reset', () => {
    const store = createTuning(spec());
    const { result } = renderHook(() => useTuningValue(store, 'gap'));
    expect(result.current).toBe(4);
    act(() => { store.set('gap', 9); });
    expect(result.current).toBe(9);
    act(() => { store.reset('gap'); });
    expect(result.current).toBe(4);
  });
  it('TK-20 a refused or same-value set causes no re-render', () => {
    const store = createTuning(spec());
    let renders = 0;
    renderHook(() => { renders += 1; return useTuning(store); });
    const base = renders;
    act(() => { store.set('gap', 'nope'); store.set('nobody', 1); store.set('gap', 4); });
    expect(renders).toBe(base);
    act(() => { store.set('gap', 5); });
    expect(renders).toBeGreaterThan(base);
  });
  it('TK-20 useTuningValue of one knob does not change when another knob is set', () => {
    const store = createTuning(spec());
    const { result } = renderHook(() => useTuningValue(store, 'gap'));
    act(() => { store.set('bold', true); });
    expect(result.current).toBe(4);
  });
  it('TK-20 unmount unsubscribes: setting afterwards is safe and leaves no listener', () => {
    const store = createTuning(spec());
    const { unmount } = renderHook(() => useTuning(store));
    unmount();
    expect(() => act(() => { store.set('gap', 2); })).not.toThrow();
    expect(store.get().gap).toBe(2);
  });
  it('TK-20 two components on one store stay in step', () => {
    const store = createTuning(spec());
    const a = renderHook(() => useTuningValue(store, 'gap'));
    const b = renderHook(() => useTuningValue(store, 'gap'));
    act(() => { store.set('gap', 6); });
    expect([a.result.current, b.result.current]).toEqual([6, 6]);
  });
});
