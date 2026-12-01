// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ImageTile, useTheme } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/ImageTile', component: ImageTile };

/** A stand-in picture: a plain muted block, no word in it. */
function Picture() {
  const { c } = useTheme();
  return <View style={[styles.picture, { backgroundColor: c.muted }]} />;
}

const render = () => (
  <View style={styles.row}>
    <View style={styles.cell}><ImageTile label="Open the first image" onPress={noop}><Picture /></ImageTile></View>
    <View style={styles.cell}><ImageTile label="Open the last image, and 5 more" extra={5} onPress={noop}><Picture /></ImageTile></View>
    <View style={styles.cell}><ImageTile label="Not tappable"><Picture /></ImageTile></View>
  </View>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8 }, cell: { flex: 1, aspectRatio: 1 }, picture: { flex: 1 } });
