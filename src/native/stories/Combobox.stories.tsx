// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, Combobox } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Combobox', component: Combobox };

const OPTIONS = [
  { value: 'red', label: 'Red', detail: 'Warm' },
  { value: 'green', label: 'Green' },
  { value: 'gold', label: 'Gold', disabled: true },
  { value: 'blue', label: 'Blue', detail: 'Cool' },
];

function Demo() {
  const [colour, setColour] = useState('green');
  return (
    <Card>
      <Combobox label="Colour" value={colour} options={OPTIONS} onChange={setColour} />
      <Combobox label="Second colour" value="" options={OPTIONS} onChange={() => {}} placeholder="Type to search" error="Choose a colour." />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
