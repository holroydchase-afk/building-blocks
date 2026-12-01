// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, Loading, Skeleton, Stack } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Skeleton', component: Skeleton };

const render = () => (
  <Card>
    <Loading words="Loading" />
    <Stack>
      <Skeleton variant="round" />
      <Skeleton lines={3} />
      <Skeleton variant="rect" height={96} />
    </Stack>
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
