// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, Stepper, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Stepper', component: Stepper };

const STEPS = ['Account', 'Profile', 'Review', 'Done'];

function Demo() {
  const [current, setCurrent] = useState(2);
  return (
    <Card>
      <Stepper steps={STEPS} current={current} onStepPress={setCurrent} />
      <Txt tone="muted">Finished steps go back when tapped.</Txt>
      <Stepper steps={STEPS} current={0} />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
