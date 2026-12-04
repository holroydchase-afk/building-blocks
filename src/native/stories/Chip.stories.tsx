// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, Chip } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/Chip', component: Chip };

const DAY = { sf: 'calendar', md: 'event' };

const render = () => (
  <Card>
    <Chip icon={DAY} label="Pick a day" set={false} onPress={noop} />
    <Chip icon={DAY} label="Saturday, March 4" set onPress={noop} />
    <Chip icon={DAY} label="A very long label that needs two lines to be read in full at a large text size" set={false} onPress={noop} />
  </Card>
);

const renderDisabled = () => (
  <Card>
    <Chip icon={DAY} label="Pick a day (unavailable)" set={false} disabled onPress={noop} />
    <Chip icon={DAY} label="Saturday, March 4 (locked)" set disabled onPress={noop} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
export const Disabled = { render: renderDisabled, globals: LIGHT };
export const DisabledDark = { render: renderDisabled, globals: DARK };
