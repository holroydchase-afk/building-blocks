// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Select } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Select', component: Select };

const OPTIONS = [
  { value: 'newest', label: 'Newest first', detail: 'Most recent at the top' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name' },
  { value: 'size', label: 'Size', disabled: true },
];

function Demo({ error, searchable }: { error?: string; searchable?: boolean }) {
  const [value, setValue] = useState('');
  return <Select label="Sort by" value={value} options={OPTIONS} onChange={setValue} error={error} searchable={searchable} testID="select" />;
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
