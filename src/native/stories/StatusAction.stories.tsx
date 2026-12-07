// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, StatusAction } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/StatusAction', component: StatusAction };

const styles = StyleSheet.create({ glyph: { fontSize: 28 }, stack: { alignItems: 'center', gap: 16 } });
const noop = () => {};
const play = <Text style={styles.glyph}>{'▶'}</Text>;
const stop = <Text style={styles.glyph}>{'■'}</Text>;

const render = () => (
  <Card>
    <View style={styles.stack}>
      <StatusAction label="Start the day" tone="start" icon={play} onPress={noop} />
      <StatusAction label="Stop the day" tone="stop" icon={stop} onPress={noop} />
      <StatusAction label="Pause" tone="neutral" onPress={noop} />
      <StatusAction label="Start the day" tone="start" icon={play} busy onPress={noop} />
      <StatusAction label="Start the day" tone="start" icon={play} disabled onPress={noop} />
    </View>
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
