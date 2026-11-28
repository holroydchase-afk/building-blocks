// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, EmptyState } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/EmptyState', component: EmptyState };

const render = () => (
  <Card>
    <EmptyState title="Nothing here yet" line="Add the first item to get started." button={{ label: 'Add an item', onPress: noop }} />
    <EmptyState title="All done" line="There is nothing left to do." />
  </Card>
);

const renderBusy = () => (
  <Card>
    <EmptyState title="Nothing here yet" line="Adding your item." button={{ label: 'Add an item', busy: true, onPress: noop }} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
export const Busy = { render: renderBusy, globals: LIGHT };
