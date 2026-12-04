// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useEffect } from 'react';
import { Button, Card, ToastProvider, useToast } from '..';
import { DARK, Frame, LIGHT, noop } from './helpers';

export default { title: 'Native/Toast', component: ToastProvider };

function Buttons() {
  const toast = useToast();
  return (
    <Card>
      <Button label="Show a message" onPress={() => toast.show({ text: 'Saved.' })} />
      <Button label="Show with an action" variant="secondary" onPress={() => toast.show({ text: 'Item removed.', action: { label: 'Undo', onPress: () => {} }, durationMs: 0 })} />
      <Button label="Show a problem" variant="secondary" onPress={() => toast.show({ text: 'Could not save. Try again.', tone: 'danger', durationMs: 0 })} />
    </Card>
  );
}

function ShowOnMount() {
  const toast = useToast();
  useEffect(() => { toast.show({ text: 'Saved.', action: { label: 'Undo', onPress: noop }, durationMs: 0 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once on mount
  return null;
}

// The page height comes from a decorator, so the first story's code (the site's Usage) is only what an app writes.
const render = () => (
  <ToastProvider><Buttons /></ToastProvider>
);
const decorators = [(Story: () => React.ReactNode) => <Frame><Story /></Frame>];

export const Light = { render, globals: LIGHT, decorators };
export const Dark = { render, globals: DARK, decorators };
// A message already on screen, so the capture shows the toast (otherwise nothing shows until a button is pressed).
export const Open = {
  render: () => (
    <Frame>
      <ToastProvider><Buttons /><ShowOnMount /></ToastProvider>
    </Frame>
  ),
  globals: LIGHT,
};
