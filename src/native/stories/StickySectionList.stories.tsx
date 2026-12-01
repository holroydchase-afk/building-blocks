// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { StickySectionList, Txt } from '..';
import { DARK, LIGHT, Frame } from './helpers';

export default { title: 'Native/StickySectionList', component: StickySectionList };

const rows = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix} item ${i + 1}` }));
const SECTIONS = [
  { key: 'a', title: 'Today', data: rows('Today', 6) },
  { key: 'b', title: 'Yesterday', data: rows('Yesterday', 6) },
  { key: 'c', title: 'Nothing here', data: [] as { id: string; name: string }[] },
  { key: 'd', title: 'Earlier', data: rows('Earlier', 6) },
];
const render = () => (
  <Frame>
    <StickySectionList sections={SECTIONS} keyExtractor={(r) => r.id} renderItem={({ item }) => <Txt>{item.name}</Txt>} />
  </Frame>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
