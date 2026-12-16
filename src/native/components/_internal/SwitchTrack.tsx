// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The web's switch drawing (Switch and Choice kind="switch"): a track and thumb in plain views. react-native-web's Switch renders a
// checkbox <input> that stays in the tab order, a second Tab stop inside a row that is already the switch (A11Y-AXE-52), so the web
// draws its own. Decorative: the row around it carries the role, name and state. Not exported from the package.
import React from 'react';
import { StyleSheet, View } from 'react-native';

/** Sizes a preset might raise, in one place. */
const TRACK_WIDTH = 40;
const THUMB = 20;
const TRACK_PAD = 2;

const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', width: TRACK_WIDTH, height: THUMB + TRACK_PAD * 2, padding: TRACK_PAD, borderRadius: (THUMB + TRACK_PAD * 2) / 2 },
  thumb: { width: THUMB, height: THUMB, borderRadius: THUMB / 2 },
  on: { justifyContent: 'flex-end' },
  off: { justifyContent: 'flex-start' },
});

/** `colors` are switchColors(c, dark): the track's on and off fill and the thumb. */
export function SwitchTrack({ on, colors, testID }: { on: boolean; colors: { on: string; off: string; thumb: string }; testID?: string }) {
  return (
    <View testID={testID ? `${testID}-track` : undefined} style={[styles.track, on ? styles.on : styles.off, { backgroundColor: on ? colors.on : colors.off }]}>
      <View testID={testID ? `${testID}-thumb` : undefined} style={[styles.thumb, { backgroundColor: colors.thumb }]} />
    </View>
  );
}
