// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, Progress } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Progress', component: Progress };

const render = () => (
  <Card>
    <Progress label="Steps done" value={0.6} valueText="3 of 5" />
    <Progress label="Upload" value={0.25} />
    <Progress label="Finished" value={1} tone="good" valueText="All done" />
    <Progress label="Storage used" value={0.9} tone="danger" valueText="90 percent full" />
    <Progress label="Working" />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
