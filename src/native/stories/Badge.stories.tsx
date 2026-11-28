// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Badge, Row } from '..';
import { DARK, EASY, LIGHT } from './helpers';

export default { title: 'Native/Badge', component: Badge };

const render = () => (
    <Row gap="md" align="center">
      <Badge count={2} label="2 unread" />
      <Badge count={100} label="Over 99 unread" tone="danger" />
      <Badge count={5} label="5 new" tone="neutral" />
      <Badge label="Unread" />
    </Row>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
