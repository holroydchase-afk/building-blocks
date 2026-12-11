// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppearanceSwitch, EasyViewSwitch, LiveSlider, OptionTabs, type AppearanceKey } from '..';

export default { title: 'Tuning/Parts' };

const OPTIONS = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }, { key: 'c', label: 'C' }];

function Demo() {
  const [mock, setMock] = useState('a');
  const [look, setLook] = useState<AppearanceKey>('system');
  const [air, setAir] = useState(40);
  const [easy, setEasy] = useState(false);
  return (
    <View style={styles.col}>
      <OptionTabs label="Mock" options={OPTIONS} value={mock} onChange={setMock} />
      <AppearanceSwitch value={look} onChange={setLook} />
      <LiveSlider label="Air" value={air} onChange={setAir} min={0} max={100} step={10} unit="%" defaultValue={50} />
      <EasyViewSwitch value={easy} onValueChange={setEasy} />
    </View>
  );
}
// The mode globals the Storybook toolbar reads (same values as the native stories' helpers).
const LIGHT = { mode: 'light' } as const;
const DARK = { mode: 'dark' } as const;
const styles = StyleSheet.create({ col: { gap: 16 } });
const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
