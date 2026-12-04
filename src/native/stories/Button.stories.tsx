// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Card, Button } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Button', component: Button };

// The docs site shows the first story as its live example: one button (SITE-19). The full set follows in Light and Dark.
export const Default = {
  render: () => (
    <Button label="Save changes" text="Save" onPress={() => {}} />
  ),
  globals: LIGHT,
};

const render = () => (
  <Card>
    <Button label="Save changes" text="Save" onPress={() => {}} />
    <Button label="Edit details" text="Edit" variant="tinted" icon={{ sf: 'plus', md: 'add' }} onPress={() => {}} />
    <Button label="Cancel" variant="secondary" onPress={() => {}} />
    <Button label="Delete item" text="Delete" variant="danger" onPress={() => {}} />
    <Button label="Learn more" variant="quiet" role="link" onPress={() => {}} />
    <Button label="Not ready yet" disabled onPress={() => {}} />
    <Button label="Saving" busy onPress={() => {}} />
  </Card>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
