// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { AddTile } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/AddTile', component: AddTile };

const render = () => <AddTile label="Add items" onPress={noop} />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
