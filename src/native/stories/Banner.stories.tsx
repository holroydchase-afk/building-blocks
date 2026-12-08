// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Banner, Card } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/Banner', component: Banner };

const render = () => (
  <Card>
    <Banner text="Your changes are saved on this phone." />
    <Banner tone="good" title="All set" text="The upload finished." onClose={noop} />
    <Banner tone="warning" title="Storage is almost full" text="Free some space to keep adding items." action={{ label: 'Manage storage', onPress: noop }} onClose={noop} />
    <Banner tone="danger" title="Sign-in failed" text="Check your connection and try again." action={{ label: 'Try again', onPress: noop }} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
