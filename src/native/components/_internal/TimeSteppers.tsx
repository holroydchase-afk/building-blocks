// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30 The in-kit time step behind DatePicker: Hour and Minute with Earlier and Later buttons that carry words, and an AM/PM button on a 12 hour clock.
// Not exported from the package: DatePicker is the public piece.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Txt } from '../../kit';
import { SPACE } from '../../tokens';
import { addMinutes, to12Hour } from '../../../app-kit/dateMath';

export interface TimeSteppersProps {
  testID: string;
  hour: number;
  minute: number;
  hour12: boolean;
  minuteStep: number;
  onChange: (t: { hour: number; minute: number }) => void;
  words: { hour: string; minute: string; earlier: string; later: string; ampm: (pm: boolean) => string };
}

export function TimeSteppers({ testID, hour, minute, hour12, minuteStep, onChange, words }: TimeSteppersProps) {
  const move = (delta: number) => onChange(addMinutes(hour, minute, delta));
  const { hour12: h12, pm } = to12Hour(hour);
  const row = (key: 'hour' | 'minute', caption: string, value: string, step: number) => (
    <View style={styles.row}>
      <Txt variant="headline" style={styles.caption}>{caption}</Txt>
      <View style={styles.buttons}>
        <Button testID={`${testID}-${key}-earlier`} label={`${words.earlier} ${caption.toLowerCase()}`} variant="secondary" onPress={() => move(-step)} style={styles.button} />
        <View accessibilityLiveRegion="polite" style={styles.value}>
          <Txt testID={`${testID}-${key}-value`} variant="title2" style={styles.center}>{value}</Txt>
        </View>
        <Button testID={`${testID}-${key}-later`} label={`${words.later} ${caption.toLowerCase()}`} variant="secondary" onPress={() => move(step)} style={styles.button} />
      </View>
    </View>
  );
  return (
    <View style={styles.wrap}>
      {row('hour', words.hour, String(hour12 ? h12 : hour), 60)}
      {row('minute', words.minute, String(minute).padStart(2, '0'), minuteStep)}
      {hour12 ? <Button testID={`${testID}-ampm`} label={words.ampm(pm)} text={pm ? 'PM' : 'AM'} variant="tinted" onPress={() => move(12 * 60)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.sm },
  row: { gap: SPACE.xs },
  caption: {},
  center: { textAlign: 'center' },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  button: { flex: 1 },
  value: { minWidth: SPACE.xxl },
});
