// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Stack, useTheme, VideoPoster } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/VideoPoster', component: VideoPoster };

// A stand-in picture: a real app passes its own image.
const styles = StyleSheet.create({ pic: { height: 180 } });
const Picture = () => { const { c } = useTheme(); return <View style={[styles.pic, { backgroundColor: c.muted }]} />; };
const picture = <Picture />;

const render = () => (
  <Card>
    <Stack>
      <VideoPoster image={picture} onPlay={noop} />
      <VideoPoster image={picture} onPlay={noop} onOpen={noop} openLabel="Open the clip's page" />
      <VideoPoster image={picture} onPlay={noop} still />
    </Stack>
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
