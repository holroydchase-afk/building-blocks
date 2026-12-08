// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { BatchReview } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/BatchReview', component: BatchReview };

const render = () => (
  <BatchReview
    summary="48 items from 3 days"
    notes={['2 videos were left out.']}
    destinations={[{ id: 'a', name: 'Everyone', detail: '5 people: Ana, Ben, Cy, Di, Eli' }, { id: 'b', name: 'Cousins', detail: '2 people: Fay, Gus' }]}
    chosen={['a']}
    onToggle={noop}
    onSend={noop}
    onCancel={noop}
    busy={false}
    sendLabel="Send 48 items"
    onTitle={noop}
    title=""
    titlePlaceholder="Give them a name, like Beach week"
    aside={{ lines: [{ text: '3 look blurry and were left out.', action: { label: 'Send those too', onPress: noop } }], items: [], showLabel: 'Show what we left out', hideLabel: 'Hide what we left out' }}
  />
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
