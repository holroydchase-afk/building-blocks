// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FeedCard, Txt, useTheme } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/FeedCard', component: FeedCard };

const styles = StyleSheet.create({ pic: { height: 180, borderRadius: 16 } });
// A stand-in picture: a real app passes its own media.
const Picture = () => { const { c } = useTheme(); return <View style={[styles.pic, { backgroundColor: c.muted }]} />; };

const render = () => (
  <FeedCard
    author="Ana Lopez"
    when="3 hours ago"
    onMore={noop}
    media={<Picture />}
    reactions={{ items: [{ id: 'love', glyph: '❤️', label: 'Love it', count: 3 }, { id: 'haha', glyph: '😂', label: 'Haha' }, { id: 'like', glyph: '👍', label: 'Like it', count: 1 }], mine: 'love', onPress: noop }}
    caption="We found a crab."
    latest={<Txt>Ben: so cute</Txt>}
    commentCount={5}
    onSeeAll={noop}
  />
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
