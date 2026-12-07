// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, StepScale } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/StepScale', component: StepScale };

const STEPS = [
  { key: 'a', label: 'Low', description: 'Barely noticeable' },
  { key: 'b', label: 'Medium', description: 'Some effect on the week' },
  { key: 'c', label: 'High', description: 'A clear effect that needs a plan' },
  { key: 'd', label: 'Severe' },
];

function Demo() {
  const [picked, setPicked] = useState<string | undefined>('b');
  const [none, setNone] = useState<string | undefined>(undefined);
  return (
    <Card>
      <StepScale label="Impact" steps={STEPS} value={picked} onChange={setPicked} />
      <StepScale label="Impact, read-only" steps={STEPS} value="c" readOnly />
      <StepScale label="Impact, disabled" steps={STEPS} value="a" disabled />
      <StepScale label="Impact, none picked" steps={STEPS} value={none} onChange={setNone} />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
