// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, StatusAction, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/StatusAction', component: StatusAction };

const styles = StyleSheet.create({ stack: { alignItems: 'center', gap: 16 } });
const noop = () => {};
const play = <Txt variant="title1">{'▶'}</Txt>;
const stop = <Txt variant="title1">{'■'}</Txt>;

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
