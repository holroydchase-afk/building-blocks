// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Switch } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Switch', component: Switch };

function Demo() {
  const [on, setOn] = useState(true);
  return <Switch label="Reminders" value={on} onValueChange={setOn} />;
}
const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
