// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, OtpInput } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/OtpInput', component: OtpInput };

function Demo() {
  const [code, setCode] = useState('123');
  const [short, setShort] = useState('48');
  return (
    <Card>
      <OtpInput label="Sign-in code" value={code} onChange={setCode} />
      <OtpInput label="PIN" length={4} value={short} onChange={setShort} error="That PIN is not right." />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
