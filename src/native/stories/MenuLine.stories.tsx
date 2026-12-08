// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { GroupedSection, MenuLine, MenuRow } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/MenuLine', component: MenuLine };

const render = () => (
  <GroupedSection>
    <MenuRow text="Help" icon={{ sf: 'questionmark', md: 'help' }} onPress={noop} />
    <MenuLine />
    <MenuRow text="Language" value="English" icon={{ sf: 'globe', md: 'language' }} onPress={noop} />
  </GroupedSection>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
