// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30 DatePicker: a field-looking button that shows the chosen date and/or time and opens a picker. The native picker (an OPTIONAL peer, loaded only through
// the `datepicker-native` subpath and handed in as `nativePicker`) is used on iOS and Android; everywhere else, and whenever it is missing, the in-kit calendar
// and time steppers do the job, so the web and a bare install behave the same. This file never imports the native package.
import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
type ViewNode = React.ComponentRef<typeof View>;
import { Button, Txt, pressedStyle, useErrorLink, useWebFocusRing } from '../kit';
import { useTheme } from '../theme';
import { RADIUS, SPACE } from '../tokens';
import { clampDate, dateFromParts, formatDate, partsOf, spokenValue, type PickerMode } from '../../app-kit/dateMath';
import { isoOf } from '../../app-kit/dayPicker';
import { CalendarGrid } from './_internal/CalendarGrid';
import { TimeSteppers } from './_internal/TimeSteppers';
import { focusNode } from './_internal/anchor';

/** What the injected native picker receives. `onChange` may fire many times on iOS (every spin); DatePicker buffers it. */
export interface NativePickerProps {
  mode: 'date' | 'time';
  value: Date;
  min?: Date;
  max?: Date;
  locale?: string;
  onChange: (d: Date) => void;
  onDismiss: () => void;
}
export type NativePickerComponent = React.ComponentType<NativePickerProps>;

export interface DatePickerProps {
  /** The visible label above the trigger; also the first words of its spoken name. */
  label: string;
  value: Date | null;
  onChange: (d: Date) => void;
  mode?: PickerMode;
  min?: Date;
  max?: Date;
  /** Words under the trigger, announced as an alert; marks the trigger invalid. */
  error?: string;
  /** Cannot be opened; reads and looks disabled. */
  disabled?: boolean;
  /** A BCP 47 tag. With one, the trigger's words come from Intl; without, English tables. */
  locale?: string;
  /** 12 hour clock with AM/PM (default) or 24 hour. */
  hour12?: boolean;
  /** Minutes moved by one tap of the minute buttons. */
  minuteStep?: number;
  placeholder?: string;
  doneLabel?: string;
  cancelLabel?: string;
  nextLabel?: string;
  backLabel?: string;
  previousMonthLabel?: string;
  nextMonthLabel?: string;
  /** What "today" and the starting time are. Defaults to the moment of rendering. */
  now?: Date;
  /** The native picker from `@holroyd/building-blocks/datepicker-native` (null or left out: the in-kit picker is used). */
  nativePicker?: NativePickerComponent | null;
  testID?: string;
}

type Step = 'date' | 'time';
const NOON = 12;
const CHEVRON = '▾';
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

export function DatePicker({
  disabled = false, label, value, onChange, mode = 'date', min, max, error, locale, hour12 = true, minuteStep = 5, placeholder = 'Choose', doneLabel = 'Done', cancelLabel = 'Cancel',
  nextLabel = 'Next', backLabel = 'Back', previousMonthLabel = 'Previous month', nextMonthLabel = 'Next month', now, nativePicker, testID = 'datepicker',
}: DatePickerProps) {
  const { c, os, minTarget, extras } = useTheme();
  const trigger = useRef<ViewNode>(null);
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const [isOpen, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(mode === 'time' ? 'time' : 'date');
  const [iso, setIso] = useState('');
  const [active, setActive] = useState('');
  const [time, setTime] = useState({ hour: NOON, minute: 0 });

  const useNative = !!nativePicker && (Platform.OS === 'ios' || Platform.OS === 'android');
  const unit = mode === 'date' ? 'day' : 'minute';
  const lastStep: Step = mode === 'date' ? 'date' : 'time';
  const opts = { locale, hour12 };

  const open = () => {
    if (disabled || isOpen) return;
    const today = now ?? new Date();
    // A date picker keeps the old time of day (noon with none); a time or datetime picker starts at the value's time, else now's.
    const base = value ?? (mode === 'date' ? dateFromParts(isoOf(today), NOON, 0) : today);
    const start = partsOf(clampDate(base, min, max, unit));
    setIso(start.iso);
    setActive(start.iso);
    setTime({ hour: start.hour, minute: start.minute });
    setStep(mode === 'time' ? 'time' : 'date');
    setOpen(true);
  };
  const close = () => { setOpen(false); focusNode(trigger.current, 'trigger'); };
  const commit = (d: { iso: string; hour: number; minute: number }) => {
    onChange(clampDate(dateFromParts(d.iso, d.hour, d.minute), min, max, unit));
    close();
  };
  const done = () => commit({ iso, hour: time.hour, minute: time.minute });

  // The native picker reports a Date for the step it was showing: a date step sets the day, a time step sets the time.
  const fromNative = (d: Date) => {
    const next = step === 'date' ? { iso: isoOf(d), ...time } : { iso, hour: d.getHours(), minute: d.getMinutes() };
    setIso(next.iso);
    setTime({ hour: next.hour, minute: next.minute });
    if (Platform.OS === 'android') {
      if (step === lastStep) commit(next);
      else setStep('time');
    }
  };

  const Native = nativePicker as NativePickerComponent;
  const nativeValue = dateFromParts(iso, time.hour, time.minute);
  const nativeNode = isOpen && useNative ? (
    <Native mode={step} value={nativeValue} min={min} max={max} locale={locale} onChange={fromNative} onDismiss={close} />
  ) : null;

  const shownWord = value ? formatDate(value, mode, opts) : placeholder;
  const spoken = value ? spokenValue(value, mode, opts) : placeholder;
  const box: TextStyle = os === 'android'
    ? { borderWidth: 1, borderColor: c.muted, backgroundColor: 'transparent', borderRadius: RADIUS.small }
    : { borderWidth: 0, backgroundColor: c.fill, borderRadius: RADIUS.medium };
  const link = useErrorLink(error);
  const off: TextStyle | null = disabled ? { backgroundColor: os === 'android' ? 'transparent' : extras.disabledFill } : null;
  const bad: TextStyle | null = error ? { borderWidth: 2, borderColor: c.dangerText } : null;

  // Web: Escape cancels from anywhere in the panel.
  const onPanelKey = (e: { key?: string; preventDefault?: () => void }) => { if (e.key === 'Escape') { e.preventDefault?.(); close(); } };

  const buttons = (
    <View style={styles.actions}>
      {mode === 'datetime' && step === 'time' ? <Button testID={`${testID}-back`} label={backLabel} variant="quiet" onPress={() => setStep('date')} /> : null}
      <Button testID={`${testID}-cancel`} label={cancelLabel} variant="secondary" onPress={close} />
      {mode === 'datetime' && step === 'date' ? (
        <Button testID={`${testID}-next`} label={nextLabel} onPress={() => setStep('time')} />
      ) : (
        <Button testID={`${testID}-done`} label={doneLabel} onPress={done} />
      )}
    </View>
  );

  const today = isoOf(now ?? new Date());
  const inKit = isOpen && !useNative;
  const body = step === 'date' ? (
    <CalendarGrid
      testID={testID}
      active={active}
      selected={iso}
      today={today}
      min={min}
      max={max}
      onActive={setActive}
      onSelect={(day) => { setIso(day); setActive(day); }}
      onEscape={close}
      previousMonthLabel={previousMonthLabel}
      nextMonthLabel={nextMonthLabel}
    />
  ) : (
    <TimeSteppers
      testID={testID}
      hour={time.hour}
      minute={time.minute}
      hour12={hour12}
      minuteStep={minuteStep}
      onChange={setTime}
      words={{ hour: 'Hour', minute: 'Minute', earlier: 'Earlier', later: 'Later', ampm: (pm) => `AM or PM, ${pm ? 'PM' : 'AM'}, tap to switch` }}
    />
  );

  return (
    <View style={styles.wrap}>
      <Txt variant="headline">{label}</Txt>
      <Pressable
        ref={trigger}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${spoken}`}
        accessibilityState={{ expanded: isOpen, disabled }}
        // QA-R8-5: react-native-web drops accessibilityState, so the web gets aria-expanded itself. Phones keep accessibilityState.
        {...(os === 'web' ? { 'aria-expanded': isOpen } : null)}
        {...link.input}
        disabled={disabled || undefined}
        onPress={open}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={{ color: c.line }}
        style={({ pressed }) => [styles.trigger, { minHeight: minTarget, ...pressedStyle(os, pressed, { disabled }) }, box, off, ring, bad]}
      >
        <Txt tone={value && !disabled ? 'ink' : 'muted'} style={styles.value}>{shownWord}</Txt>
        <Text {...hidden} style={[styles.chevron, { color: c.muted }]}>{CHEVRON}</Text>
      </Pressable>
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
      {inKit ? (
        <View testID={`${testID}-panel`} {...({ onKeyDown: onPanelKey } as object)} style={[styles.panel, { backgroundColor: c.surface, borderColor: extras.edge }]}>
          {body}
          {buttons}
        </View>
      ) : null}
      {isOpen && useNative && Platform.OS === 'ios' ? (
        <View testID={`${testID}-panel`} style={[styles.panel, { backgroundColor: c.surface, borderColor: extras.edge }]}>
          {nativeNode}
          {buttons}
        </View>
      ) : null}
      {isOpen && useNative && Platform.OS === 'android' ? nativeNode : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.xs },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
  value: { flex: 1 },
  chevron: { fontSize: 16 },
  panel: { borderWidth: 1, borderRadius: RADIUS.medium, padding: SPACE.sm, gap: SPACE.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: SPACE.sm, flexWrap: 'wrap' },
});
