// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Tabs, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Tabs', component: Tabs };

const TABS = [{ key: 'inbox', label: 'Inbox', badge: 3 }, { key: 'sent', label: 'Sent' }, { key: 'drafts', label: 'Drafts' }, { key: 'archive', label: 'Archive' }];

function Demo({ variant }: { variant: 'underline' | 'segmented' }) {
  const [value, setValue] = useState('inbox');
  return <Tabs tabs={TABS} value={value} onChange={setValue} variant={variant} renderPanel={(k) => <Txt>{`The ${k} panel`}</Txt>} />;
}

const render = () => (
  <>
    <Demo variant="underline" />
    <Demo variant="segmented" />
  </>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
