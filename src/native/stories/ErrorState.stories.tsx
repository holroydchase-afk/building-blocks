// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, ErrorState } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/ErrorState', component: ErrorState };

const render = () => (
  <Card>
    <ErrorState title="Could not load" line="Check your connection and try again." onRetry={noop} />
    <ErrorState line="Nothing came back." retryLabel="Reload the list" onRetry={noop} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
