// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Stack, Txt } from '..';
import { DARK, EASY, LIGHT } from './helpers';

export default { title: 'Native/Stack', component: Stack };

const render = () => (
    <Stack gap="sm">
      <Txt>One</Txt>
      <Txt tone="muted">Two</Txt>
      <Txt>Three</Txt>
    </Stack>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
