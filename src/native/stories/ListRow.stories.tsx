// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { GroupedSection, ListRow, MenuLine } from '..';
import { DARK, EASY, LIGHT, noop } from './helpers';

export default { title: 'Native/ListRow', component: ListRow };

const render = () => (
    <GroupedSection>
      <ListRow title="Messages" subtitle="From today" leading={{ sf: 'bubble.left', md: 'chat' }} badge={{ count: 2, label: '2 unread' }} chevron onPress={noop} />
      <MenuLine />
      <ListRow title="Language" value="English" chevron onPress={noop} />
      <MenuLine />
      <ListRow title="A very long title that needs two lines to be read in full at a large text size" selected onPress={noop} />
    </GroupedSection>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
