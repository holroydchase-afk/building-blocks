// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Badge, Row } from '..';
import { DARK, EASY, LIGHT } from './helpers';

// Danger badges (and the tab bar badge) carry a 2 px ring in the page colour, so they separate from an accent pill by outline, not hue alone (UX-R16).
export default { title: 'Native/Badge', component: Badge };

const render = () => (
    <Row gap="md" align="center">
      <Badge count={2} label="unread" />
      <Badge count={100} label="unread" tone="danger" />
      <Badge count={5} label="new" tone="neutral" />
      <Badge label="Unread" />
    </Row>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
