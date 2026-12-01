// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Button, Card, ToastProvider, useToast } from '..';
import { Frame } from './helpers';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/Toast', component: ToastProvider };

function Buttons() {
  const toast = useToast();
  return (
    <Card>
      <Button label="Show a message" onPress={() => toast.show({ text: 'Saved.' })} />
      <Button label="Show with an action" variant="secondary" onPress={() => toast.show({ text: 'Item removed.', action: { label: 'Undo', onPress: noop }, durationMs: 0 })} />
      <Button label="Show a problem" variant="secondary" onPress={() => toast.show({ text: 'Could not save. Try again.', tone: 'danger', durationMs: 0 })} />
    </Card>
  );
}

const render = () => (
  <Frame>
    <ToastProvider><Buttons /></ToastProvider>
  </Frame>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
