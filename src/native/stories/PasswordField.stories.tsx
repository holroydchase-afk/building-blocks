// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, PasswordField } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/PasswordField', component: PasswordField };

function Demo() {
  const [pw, setPw] = useState('correct horse');
  return (
    <Card>
      <PasswordField label="Password" value={pw} onChangeText={setPw} />
      <PasswordField label="Confirm password" value="" onChangeText={() => {}} error="The two passwords do not match." />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
