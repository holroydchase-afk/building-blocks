// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Avatar, Card, Row, Txt } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/Avatar', component: Avatar };

const render = () => (
  <Card>
    <Row align="center">
      <Avatar name="Ada Lovelace" size="sm" />
      <Avatar name="Ada Lovelace" />
      <Avatar name="Ada Lovelace" size="lg" />
      <Avatar name="Grace" status="Online" />
      <Avatar name="Alan Turing" onPress={noop} />
    </Row>
    <Row align="center">
      <Avatar name="Katherine Johnson" decorative />
      <Txt>Katherine Johnson (the name is drawn, so the avatar is hidden from screen readers)</Txt>
    </Row>
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
