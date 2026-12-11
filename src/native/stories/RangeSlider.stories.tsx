// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, RangeSlider } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/RangeSlider', component: RangeSlider };

const pay = (n: number) => `$${n}K`;

function Demo() {
  const [range, setRange] = useState<[number, number]>([120, 180]);
  return (
    <Card>
      <RangeSlider label="Pay range" low={range[0]} high={range[1]} onChange={(l, h) => setRange([l, h])} min={60} max={300} step={5} minGap={20} format={pay} />
      <RangeSlider label="Locked pay range" low={100} high={200} onChange={() => {}} min={60} max={300} step={5} format={pay} disabled />
    </Card>
  );
}
const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
