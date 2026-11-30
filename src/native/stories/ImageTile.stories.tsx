// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ImageTile } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/ImageTile', component: ImageTile };

const render = () => (
  <View style={styles.row}>
    <View style={styles.cell}><ImageTile label="Open the first image" onPress={noop}><Text>Image</Text></ImageTile></View>
    <View style={styles.cell}><ImageTile label="Open the last image, and 5 more" extra={5} onPress={noop}><Text>Image</Text></ImageTile></View>
    <View style={styles.cell}><ImageTile label="Not tappable"><Text>Image</Text></ImageTile></View>
  </View>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8 }, cell: { flex: 1, aspectRatio: 1 } });
