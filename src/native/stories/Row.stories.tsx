// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Row, Txt } from '..';
import { DARK, EASY, LIGHT } from './helpers';

export default { title: 'Native/Row', component: Row };

const render = () => (
    <Row gap="lg" align="center" wrap>
      <Txt>One</Txt>
      <Txt>Two</Txt>
      <Txt>Three</Txt>
    </Row>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
