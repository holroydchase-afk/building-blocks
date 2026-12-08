// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, Rating } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Rating', component: Rating };

function Demo() {
  const [value, setValue] = useState(3);
  return (
    <Card>
      <Rating label="Quality" value={value} onChange={setValue} />
      <Rating label="Clearable" value={value} onChange={setValue} allowClear />
      <Rating label="Average review" value={4} readOnly />
      <Rating label="Out of ten" value={7} max={10} readOnly />
    </Card>
  );
}
const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
