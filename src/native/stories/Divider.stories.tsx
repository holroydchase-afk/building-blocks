// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Divider, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Divider', component: Divider };

const render = () => (
  <>
    <Txt>Above</Txt>
    <Divider />
    <Txt>Between</Txt>
    <Divider label="or" />
    <Txt>Below</Txt>
  </>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
