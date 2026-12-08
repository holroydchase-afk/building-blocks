// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, Textarea } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Textarea', component: Textarea };

function Demo() {
  const [text, setText] = useState('A few words about the day.');
  return (
    <Card>
      <Textarea label="Notes" value={text} onChangeText={setText} rows={3} maxRows={6} maxLength={120} />
      <Textarea label="Message" value="" onChangeText={() => {}} error="Write at least one word." />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
