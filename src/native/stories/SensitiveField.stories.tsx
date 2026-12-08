// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, SensitiveField } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/SensitiveField', component: SensitiveField };

function Demo() {
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  return (
    <Card>
      <SensitiveField kind="password" label="Password" value={pw} onChangeText={setPw} />
      <SensitiveField kind="code" label="Code from your text message" value={code} onChangeText={setCode} keyboardType="number-pad" />
      <SensitiveField kind="private" label="Private note" value={note} onChangeText={setNote} error="Keep this short." />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
