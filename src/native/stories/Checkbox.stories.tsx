// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The checkbox kind of Choice on its own docs page (SITE-9, SPEC-SITE-REUSABLES PR 4); same code as Choice's checkbox story.
import React, { useState } from 'react';
import { Choice } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Checkbox', component: Choice };

function RemindMe() {
  const [box, setBox] = useState(false);
  return <Choice kind="checkbox" label="Remind me" title="Remind me" checked={box} onPress={() => setBox(!box)} />;
}
const render = () => <RemindMe />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
