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

/** A disabled tab that is also the selected one: it keeps the selected look in its muted ink and cannot be pressed. */
const renderDisabledSelected = () => (
  <>
    <Tabs tabs={[{ key: 'inbox', label: 'Inbox', disabled: true }, { key: 'sent', label: 'Sent' }, { key: 'drafts', label: 'Drafts' }]} value="inbox" onChange={() => {}} variant="underline" renderPanel={(k) => <Txt>{`The ${k} panel`}</Txt>} />
    <Tabs tabs={[{ key: 'inbox', label: 'Inbox', disabled: true }, { key: 'sent', label: 'Sent' }, { key: 'drafts', label: 'Drafts' }]} value="inbox" onChange={() => {}} variant="segmented" renderPanel={(k) => <Txt>{`The ${k} panel`}</Txt>} />
  </>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const DisabledSelected = { render: renderDisabledSelected, globals: LIGHT };
export const DisabledSelectedDark = { render: renderDisabledSelected, globals: DARK };
