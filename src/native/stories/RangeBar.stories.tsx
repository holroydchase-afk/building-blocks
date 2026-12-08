// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, RangeBar } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/RangeBar', component: RangeBar };

const render = () => (
  <Card>
    <RangeBar label="Energy used" low={40} high={90} value={61.4} lowLabel="40 kWh" highLabel="90 kWh" />
    <RangeBar label="Low end" low={10} high={30} value={5} />
    <RangeBar label="High end" low={10} high={30} value={40} />
    <RangeBar label="Equal ends" low={20} high={20} value={20} />
    <RangeBar label="No estimate yet" low={40} high={90} lowLabel="40 kWh" highLabel="90 kWh" />
    <RangeBar label="Cost" low={1200} high={1250000} value={80000} lowLabel="1,200 estimated" highLabel="1,250,000 estimated" valueText="about 80,000" />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
