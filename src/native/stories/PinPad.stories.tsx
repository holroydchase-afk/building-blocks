// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, PinPad } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/PinPad', component: PinPad };

function Demo() {
  const [empty, setEmpty] = useState('');
  const [partly, setPartly] = useState('12');
  const [full, setFull] = useState('1234');
  const [shown, setShown] = useState('73');
  const [bad, setBad] = useState('5821');
  return (
    <Card>
      <PinPad label="Empty" value={empty} onChange={setEmpty} />
      <PinPad label="Partly typed" value={partly} onChange={setPartly} />
      <PinPad label="Full" value={full} onChange={setFull} />
      <PinPad label="Digits shown" value={shown} onChange={setShown} secure={false} length={6} />
      <PinPad label="Wrong" value={bad} onChange={setBad} error="That PIN is not right." />
      <PinPad label="Disabled" value="12" onChange={() => {}} disabled />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
