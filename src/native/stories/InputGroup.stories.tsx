// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, InputGroup } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/InputGroup', component: InputGroup };

function Demo() {
  const [site, setSite] = useState('example.com');
  const [price, setPrice] = useState('');
  return (
    <Card>
      <InputGroup label="Website" value={site} onChangeText={setSite} start={{ kind: 'text', text: 'https://' }} end={{ kind: 'button', label: 'Paste', onPress: () => setSite('example.com') }} />
      <InputGroup label="Price" value={price} onChangeText={setPrice} start={{ kind: 'text', text: '$' }} end={{ kind: 'text', text: 'USD' }} keyboardType="numeric" />
      <InputGroup label="Search" value="" onChangeText={() => {}} start={{ kind: 'icon', name: 'search' }} error="Type at least two letters." />
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
