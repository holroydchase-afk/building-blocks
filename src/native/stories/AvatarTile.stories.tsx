// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AvatarTile } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/AvatarTile', component: AvatarTile };

const render = () => (
  <View style={styles.row}>
    <AvatarTile name="Everyone" count={8} avatars={['Sam Smith', 'Jo Lee', 'Ann Ray']} picked across={3} onPress={noop} />
    <AvatarTile name="The Smiths" count={3} avatars={['Sam Smith', 'Jo Lee']} picked={false} across={3} onPress={noop} />
  </View>
);

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap' } });

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
