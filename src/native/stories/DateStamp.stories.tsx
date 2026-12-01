// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { View } from 'react-native';
import { DateStamp } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/DateStamp', component: DateStamp };

// The stamp sits in a card's top-right corner, so the story gives it a corner to sit in.
const render = () => <View style={{ height: 96 }}><DateStamp date={new Date(2026, 10, 3)} /></View>; // eslint-disable-line react-native/no-inline-styles

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
