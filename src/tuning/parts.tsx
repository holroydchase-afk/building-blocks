// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-10, TK-11, TK-12, TK-16, TK-20 tuning parts (PR B): thin, controlled wrappers on the public /native entry, plus the
// store bindings. Each part takes a value in and reports a change out; none keeps its own copy of the value.
import React, { useCallback, useRef, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, ButtonGroup, Slider, Switch, Txt } from '../native';
import type { Tuning, TuningValue, TuningValues } from './core';

export interface OptionTabsProps {
  /** The group's accessible name. */
  label: string;
  options: readonly { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
  testID?: string;
}

/** One labelled button per option, one selected. Renders nothing when there are no options. */
export function OptionTabs({ label, options, value, onChange, testID = 'option-tabs' }: OptionTabsProps) {
  if (options.length === 0) return null;
  return (
    <View style={styles.group}>
      <Txt variant="callout" tone="muted">{label}</Txt>
      <ButtonGroup label={label} items={options} value={value} onChange={onChange} testID={testID} />
    </View>
  );
}

export type AppearanceKey = 'light' | 'dark' | 'system';
export interface AppearanceSwitchProps {
  value: AppearanceKey;
  onChange: (key: AppearanceKey) => void;
  /** The group's accessible name. Default "Appearance". */
  label?: string;
  /** Override the words for any key. */
  words?: Partial<Record<AppearanceKey, string>>;
  testID?: string;
}

const APPEARANCE_WORDS: Record<AppearanceKey, string> = { light: 'Light', dark: 'Dark', system: 'Same as my phone' };
const APPEARANCE_KEYS: readonly AppearanceKey[] = ['light', 'dark', 'system'];

/** Light, Dark or Same as my phone. The chosen word is marked by fill and weight, never colour alone. */
export function AppearanceSwitch({ value, onChange, label = 'Appearance', words, testID = 'appearance' }: AppearanceSwitchProps) {
  const items = APPEARANCE_KEYS.map((key) => ({ key, label: words?.[key] ?? APPEARANCE_WORDS[key] }));
  return <ButtonGroup label={label} items={items} value={value} onChange={(k) => onChange(k as AppearanceKey)} testID={testID} />;
}

export interface LiveSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Default 1. */
  step?: number;
  /** Shown and spoken after the number, for example "%" or "px". Default none. */
  unit?: string;
  /** What Reset returns to. */
  defaultValue: number;
  testID?: string;
}

/** A slider with its number and unit always in view and a Reset button that is off while the value is the default. */
export function LiveSlider({ label, value, onChange, min, max, step = 1, unit = '', defaultValue, testID = 'live-slider' }: LiveSliderProps) {
  const atDefault = value === defaultValue;
  return (
    <View testID={testID}>
      <Slider label={label} value={value} onChange={onChange} min={min} max={max} step={step} valueText={(n) => `${n}${unit}`} testID={`${testID}-slider`} />
      <Button label={`Reset ${label}`} text="Reset" variant="secondary" style={styles.reset} disabled={atDefault} onPress={() => onChange(defaultValue)} testID={`${testID}-reset`} />
    </View>
  );
}

export interface EasyViewSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  /** Default "Easy view". */
  label?: string;
  testID?: string;
}

/** A labelled Switch for trying Easy view in a tester. It only reports presses; it never turns Easy view on by itself. */
export function EasyViewSwitch({ value, onValueChange, label = 'Easy view', testID = 'easy-view' }: EasyViewSwitchProps) {
  return <Switch label={label} value={value} onValueChange={onValueChange} testID={testID} />;
}

const same = (a: TuningValues, b: TuningValues) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

/** All the values of a store, re-rendering only on a real change. */
export function useTuning(store: Tuning): TuningValues {
  const last = useRef<TuningValues | null>(null);
  const snap = useCallback(() => {
    const next = store.get();
    if (last.current && same(last.current, next)) return last.current;
    last.current = next;
    return next;
  }, [store]);
  return useSyncExternalStore(store.subscribe, snap, snap);
}

/** One value of a store; other knobs changing does not re-render it. */
export function useTuningValue(store: Tuning, id: string): TuningValue | undefined {
  const snap = useCallback(() => store.get()[id], [store, id]);
  return useSyncExternalStore(store.subscribe, snap, snap);
}

const styles = StyleSheet.create({
  group: { gap: 4 },
  // Compact: the button sits at the trailing edge instead of stretching across the column (still the theme's minimum target tall).
  reset: { alignSelf: 'flex-end' },
});
