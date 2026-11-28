// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, SearchField } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/SearchField', component: SearchField };

const render = () => (
  <Card>
    <SearchField label="Search items" hint="Opens search" onPress={noop} />
    <SearchField label="Search" onPress={noop} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
