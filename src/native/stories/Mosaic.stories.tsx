// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Text, View } from 'react-native';
import { Mosaic } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/Mosaic', component: Mosaic };

const items = (n: number) => Array.from({ length: n }, (_v: unknown, i: number) => ({ id: `item-${i}`, width: 400, height: 300 }));
const draw = (item: { id: string }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text>{item.id}</Text></View>; // eslint-disable-line react-native/no-inline-styles
const labelFor = (i: number, total: number, extra: number) => `Open image ${i + 1} of ${total}${extra ? `, and ${extra} more` : ''}`;
const render = () => (
  <View style={{ gap: 16 }}>{/* eslint-disable-line react-native/no-inline-styles */}
    {[1, 2, 3, 4, 9].map((n: number) => <Mosaic key={n} items={items(n)} renderItem={draw} labelFor={labelFor} onOpen={noop} />)}
  </View>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };

const oddAspect = () => <Mosaic items={[{ id: 'tall', width: 1000, height: 3000 }]} renderItem={draw} labelFor={labelFor} onOpen={noop} />;
const longCount = () => <Mosaic items={items(1238)} renderItem={draw} labelFor={labelFor} onOpen={noop} />; // +1234 chip
const rightToLeft = () => <View style={{ direction: 'rtl' }}><Mosaic items={items(5)} renderItem={draw} labelFor={labelFor} onOpen={noop} /></View>; // eslint-disable-line react-native/no-inline-styles

export const OddAspect = { render: oddAspect, globals: LIGHT };
export const LongCount = { render: longCount, globals: LIGHT };
export const RightToLeft = { render: rightToLeft, globals: LIGHT };
