// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Spinner } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Spinner', component: Spinner };

const render = () => (
  <>
    <Spinner label="Loading messages" showLabel />
    <Spinner label="Saving" size="sm" inline showLabel />
  </>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
