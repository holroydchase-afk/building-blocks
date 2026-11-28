// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Row, Txt } from '..';
import { DARK, EASY, LIGHT } from './helpers';

const narrow = StyleSheet.create({ box: { width: 320 } });

export default { title: 'Native/Row', component: Row };

const render = () => (
    <Row gap="lg" align="center" wrap>
      <Txt>One</Txt>
      <Txt>Two</Txt>
      <Txt>Three</Txt>
    </Row>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };

/** A long wrapped Row in a 320 pt wide box: the children wrap to the next line instead of clipping. */
export const LongWrapped320 = {
  render: () => (
    <View style={narrow.box}>
      <Row gap="sm" wrap>
        {['Alpha team', 'Bravo group', 'Charlie crew', 'Delta club', 'Echo band', 'Foxtrot set', 'Golf unit'].map((w) => <Txt key={w}>{w}</Txt>)}
      </Row>
    </View>
  ),
  globals: LIGHT,
};
