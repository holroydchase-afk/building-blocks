// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30 The native date and time picker for DatePicker, as an OPTIONAL peer: import it from `@holroyd/building-blocks/datepicker-native` and pass it as
// `nativePicker`. This is the only file that names `@react-native-community/datetimepicker`. The package is loaded with a guarded require, so an app that did
// not install it (or the web, where it has no implementation) gets `null` and DatePicker uses its in-kit calendar. The main entry never imports this file.
import React from 'react';
import { clampDate } from '../app-kit/dateMath';
import type { NativePickerComponent, NativePickerProps } from './components/DatePicker';

type LibEvent = { type?: string };
type LibProps = {
  value: Date; mode: 'date' | 'time'; display?: string; minimumDate?: Date; maximumDate?: Date; locale?: string;
  onChange: (event: LibEvent, date?: Date) => void;
};

/** The library's picker, or null when it is not installed, will not load, or has no component to show. */
export function loadNativePicker(): NativePickerComponent | null {
  let Lib: React.ComponentType<LibProps> | undefined;
  try {
    // A plain require inside try/catch: no import, so a missing optional peer never breaks a bundle that does not use it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-community/datetimepicker') as { default?: unknown };
    const found = mod.default;
    if (typeof found === 'function' || (typeof found === 'object' && found !== null)) Lib = found as React.ComponentType<LibProps>;
  } catch {
    return null;
  }
  if (!Lib) return null;
  const Picker = Lib;
  function NativeDateTimePicker({ mode, value, min, max, locale, onChange, onDismiss }: NativePickerProps) {
    return (
      <Picker
        value={value}
        mode={mode}
        display={mode === 'date' ? 'inline' : 'spinner'}
        minimumDate={min}
        maximumDate={max}
        locale={locale}
        onChange={(event, date) => {
          if (event.type === 'dismissed') onDismiss();
          else if (event.type === 'set' && date) onChange(clampDate(date, min, max, mode === 'date' ? 'day' : 'minute'));
        }}
      />
    );
  }
  return NativeDateTimePicker;
}

export const NativeDateTimePicker: NativePickerComponent | null = loadNativePicker();
export type { NativePickerComponent, NativePickerProps };
