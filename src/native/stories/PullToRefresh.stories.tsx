// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { PullToRefresh, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/PullToRefresh', component: PullToRefresh };

const styles = StyleSheet.create({ frame: { height: 320 }, row: { padding: 16 } });
const wait = () => new Promise<void>((resolve) => { setTimeout(resolve, 1500); });
const render = () => (
  <View style={styles.frame}>
    <PullToRefresh onRefresh={wait}>
      <ScrollView>
        {['First row', 'Second row', 'Third row'].map((t) => <View key={t} style={styles.row}><Txt>{t}</Txt></View>)}
      </ScrollView>
    </PullToRefresh>
  </View>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
