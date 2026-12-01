// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { AddCard } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/AddCard', component: AddCard };

const render = () => <AddCard label="Add items" title="Add items" icon={{ sf: 'plus', md: 'add' }} onPress={noop}>{null}</AddCard>;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
