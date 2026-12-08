// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Menu } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/Menu', component: Menu };

const draw = (defaultOpen: boolean) => (
  <Menu
    defaultOpen={defaultOpen}
    trigger={{ label: 'More actions', icon: { sf: 'ellipsis.circle', md: 'more_horiz' } }}
    items={[
      { label: 'Edit', icon: { sf: 'pencil', md: 'edit' }, onPress: noop },
      { label: 'Duplicate', onPress: noop },
      { label: 'Archive', onPress: noop, disabled: true },
      'separator',
      { label: 'Delete', icon: { sf: 'trash', md: 'delete' }, tone: 'danger', onPress: noop },
    ]}
    testID="menu"
  />
);
const render = () => draw(false);
// The menu already open, so the capture shows the list (a closed menu is only its trigger).
const renderOpen = () => draw(true);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const Open = { render: renderOpen, globals: LIGHT };
