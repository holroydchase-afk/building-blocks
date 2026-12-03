// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { ButtonGroup, Card } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/ButtonGroup', component: ButtonGroup };

const RANGE = [{ key: 'day', label: 'Day' }, { key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }];

function Demo() {
  const [range, setRange] = useState('week');
  return (
    <Card>
      <ButtonGroup label="Range" items={RANGE} value={range} onChange={setRange} />
      <ButtonGroup label="Edit" items={[{ key: 'cut', label: 'Cut', onPress: noop }, { key: 'copy', label: 'Copy', onPress: noop }, { key: 'paste', label: 'Paste', disabled: true }]} />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
