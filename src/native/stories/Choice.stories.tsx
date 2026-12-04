// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Choice, GroupedSection } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/Choice', component: Choice };

function Demo() {
  const [on, setOn] = useState(true);
  const [box, setBox] = useState(false);
  const [pick, setPick] = useState('a');
  return (
    <GroupedSection>
      <Choice kind="switch" label="Bigger text" title="Bigger text" detail="Makes every word larger." checked={on} onPress={() => setOn(!on)} />
      <Choice kind="checkbox" label="Remind me" title="Remind me" checked={box} onPress={() => setBox(!box)} />
      <Choice kind="radio" label="Option A" title="Option A" checked={pick === 'a'} onPress={() => setPick('a')} />
      <Choice kind="radio" label="Option B" title="Option B" checked={pick === 'b'} onPress={() => setPick('b')} />
    </GroupedSection>
  );
}
const render = () => <Demo />;

const renderDisabled = () => (
  <GroupedSection>
    <Choice kind="switch" label="Bigger text" title="Bigger text" detail="Turned off by your administrator." checked disabled onPress={noop} />
    <Choice kind="checkbox" label="Remind me" title="Remind me" detail="Not available right now." checked={false} disabled onPress={noop} />
    <Choice kind="radio" label="Option A" title="Option A" detail="Not available right now." checked disabled onPress={noop} />
  </GroupedSection>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
export const Disabled = { render: renderDisabled, globals: LIGHT };
export const DisabledDark = { render: renderDisabled, globals: DARK };
