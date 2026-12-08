// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, SwipeableRow, Txt } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/SwipeableRow', component: SwipeableRow };

function Demo() {
  return (
    <Card>
      <SwipeableRow showMore actions={[{ label: 'Archive', onPress: noop }, { label: 'Delete', onPress: noop, tone: 'danger' }]}>
        <Txt>Swipe left, or press More</Txt>
      </SwipeableRow>
      <SwipeableRow actions={[{ label: 'Mark read', onPress: noop }]}>
        <Txt>One action, swipe left</Txt>
      </SwipeableRow>
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
