// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { FAB, Txt } from '..';
import { DARK, Frame, LIGHT, noop, PHONE_HEIGHT } from './helpers';

export default { title: 'Native/FAB', component: FAB };

const ADD = { sf: 'plus', md: 'add' };
const render = () => (
  <Frame height={PHONE_HEIGHT}>
    <Txt>The main action floats at the bottom edge, above any tab bar space.</Txt>
    <FAB label="Add item" icon={ADD} onPress={noop} />
  </Frame>
);
const renderCollapsed = () => (
  <Frame height={PHONE_HEIGHT}>
    <Txt>Collapsed: the icon alone with its word as a caption, centered.</Txt>
    <FAB label="Add item" icon={ADD} onPress={noop} extended={false} position="center" />
  </Frame>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const CollapsedLight = { render: renderCollapsed, globals: LIGHT };
