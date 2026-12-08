// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Accordion, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Accordion', component: Accordion };

const items = [
  { key: 'a', title: 'What is included', detail: 'Three short answers', children: <Txt>Everything you see on the page, in any theme and in light or dark.</Txt> },
  { key: 'b', title: 'How long it takes', children: <Txt>A few minutes. The words wrap onto as many lines as they need, at any text size.</Txt> },
  { key: 'c', title: 'Who can change it', children: <Txt>Anyone with the link can read it. Only you can edit it.</Txt> },
];

const render = () => <Accordion items={items} defaultOpen={['a']} />;
const several = () => <Accordion items={items} multiple defaultOpen={['a', 'b']} />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const SeveralOpenLight = { render: several, globals: LIGHT };
