// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Button, DemoBar, Txt } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/DemoBar', component: DemoBar };

const render = () => (
  <DemoBar backLabel="Portfolio" onBack={noop} note="Sample data, changes stay in this browser" shortNote="Sample data" defaultExpanded>
    <Txt>This is the real app running on made-up sample data. Nothing you change is sent anywhere.</Txt>
    <Button variant="secondary" label="Reset demo" onPress={noop} />
  </DemoBar>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
