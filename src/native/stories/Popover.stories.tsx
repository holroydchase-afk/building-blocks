// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Popover, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Popover', component: Popover };

const render = () => (
  <Popover trigger={{ label: 'What is this?', icon: { sf: 'info.circle', md: 'info' } }} title="About storage" testID="popover">
    <Txt>Storage counts against your plan once a file finishes uploading. Deleting one frees its space at the end of the day.</Txt>
  </Popover>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
