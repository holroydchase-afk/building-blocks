// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, Slider } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Slider', component: Slider };

function Demo() {
  const [volume, setVolume] = useState(40);
  const [steps, setSteps] = useState(4);
  return (
    <Card>
      <Slider label="Volume" value={volume} onChange={setVolume} min={0} max={100} step={5} valueText={(n) => `${n} percent`} />
      <Slider label="Pages" value={steps} onChange={setSteps} min={1} max={10} />
      <Slider label="Locked" value={60} onChange={() => {}} min={0} max={100} valueText={(n) => `${n} percent`} disabled />
    </Card>
  );
}
const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
