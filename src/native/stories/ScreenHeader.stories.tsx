// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { ScreenHeader, Stack } from '..';
import { DARK, EASY, LIGHT } from './helpers';

export default { title: 'Native/ScreenHeader', component: ScreenHeader };

const render = () => (
    <Stack gap="lg">
      <ScreenHeader title="Good morning" subtitle="Tuesday" />
      <ScreenHeader title="Good morning" folded />
    </Stack>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
