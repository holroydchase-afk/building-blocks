// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, SPACE, ToastProvider, useToast } from '..';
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

// The docs site's live example (SITE-22, B2): one trigger whose toast goes away on its own, so every press shows one.
function ShowToast() {
  const toast = useToast();
  return <Button label="Show toast" onPress={() => toast.show({ text: 'Saved.' })} />;
}

// The page height comes from a decorator, so the first story's code (the site's Usage) is only what an app writes.
const decorators = [(Story: () => React.ReactNode) => <Frame><Story /></Frame>];
// The live example fills its box (layout fullscreen): the trigger sits in the middle and the toast spans the box's width
// (at most 420) with its bottom 16 px above the box's edge (SPACE.xs here plus the layer's SPACE.md). UXR-R1, UXR-R2.
const styles = StyleSheet.create({ fill: { flex: 1, minHeight: 440, marginVertical: SPACE.xs, alignItems: 'center', justifyContent: 'center' } });
const fill = [(Story: () => React.ReactNode) => <View style={styles.fill}><Story /></View>];

export const Default = {
  render: () => (
    <ToastProvider><ShowToast /></ToastProvider>
  ),
  globals: LIGHT,
  decorators: fill,
  parameters: { layout: 'fullscreen' },
};

const render = () => (
  <ToastProvider><Buttons /></ToastProvider>
);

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
