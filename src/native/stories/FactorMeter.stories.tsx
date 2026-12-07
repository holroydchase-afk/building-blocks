// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, FactorMeter } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/FactorMeter', component: FactorMeter };

const render = () => (
  <Card>
    <FactorMeter
      label="Five factors"
      factors={[
        { key: 'moat', label: 'Competitive position and moat', score: 72 },
        { key: 'mgmt', label: 'Management', score: 55 },
        { key: 'debt', label: 'Debt', score: 90 },
        { key: 'growth', label: 'Growth', score: 40 },
        { key: 'price', label: 'Price', score: 61 },
      ]}
    />
    <FactorMeter
      label="With notes"
      factors={[
        { key: 'a', label: 'Reliability', score: 80, note: 'No outages in the last year.' },
        { key: 'b', label: 'Cost', score: 35, note: 'Higher than the two closest options.' },
        { key: 'c', label: 'Support', note: 'Not rated yet.' },
      ]}
    />
    <FactorMeter
      label="Extremes"
      factors={[
        { key: 'zero', label: 'Zero', score: 0 },
        { key: 'full', label: 'Full', score: 100 },
        { key: 'over', label: 'Over range', score: 130 },
        { key: 'under', label: 'Under range', score: -5 },
      ]}
    />
    <FactorMeter label="Own scale" factors={[{ key: 'ten', label: 'Out of ten', score: 7, max: 10 }, { key: 'hundred', label: 'Out of the list scale', score: 70 }]} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
