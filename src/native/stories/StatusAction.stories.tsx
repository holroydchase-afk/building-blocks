// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Text, View } from 'react-native';
import { Card, StatusAction } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/StatusAction', component: StatusAction };

const noop = () => {};
const play = <Text style={{ fontSize: 28 }}>{'▶'}</Text>;
const stop = <Text style={{ fontSize: 28 }}>{'■'}</Text>;

const render = () => (
  <Card>
    <View style={{ alignItems: 'center', gap: 16 }}>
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
