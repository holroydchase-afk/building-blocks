// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { View } from 'react-native';
import { Card, Carousel, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Carousel', component: Carousel };

const TIPS = [
  { id: 'one', title: 'Pick a date', body: 'Tap a day on the calendar.' },
  { id: 'two', title: 'Choose a time', body: 'Slide to the hour that suits you.' },
  { id: 'three', title: 'Add a note', body: 'A few words help everyone remember.' },
  { id: 'four', title: 'Save it', body: 'You can change it later.' },
];

const render = () => (
  <Card>
    <Carousel
      label="Tips"
      items={TIPS}
      keyExtractor={(tip) => tip.id}
      renderItem={(tip) => (
        <View style={{ padding: 16, gap: 8 }}>{/* eslint-disable-line react-native/no-inline-styles */}
          <Txt variant="title3">{tip.title}</Txt>
          <Txt>{tip.body}</Txt>
        </View>
      )}
    />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
