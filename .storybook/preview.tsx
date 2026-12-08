// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The toolbar: one light/dark switch (SITE-1). The site uses the default palette and normal sizing; a story can set its
// own starting mode with `globals` (the Light and Dark stories do). The phone's Increase Contrast still applies.
import React, { useEffect, type ComponentType, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../src/native';

const item = (value: string, title: string) => ({ value, title });

function Backdrop({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  // The canvas page itself takes the theme's page color, so dark mode is dark all the way to the edges.
  useEffect(() => {
    if (typeof document !== 'undefined') document.body.style.backgroundColor = c.bg;
  }, [c.bg]);
  return <View style={{ padding: 16, backgroundColor: c.bg }}>{children}</View>; // eslint-disable-line react-native/no-inline-styles
}

type Globals = Partial<Record<'mode', string>>;

export default {
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    options: { storySort: { order: ['Introduction', 'Getting started', 'Native', 'Chat', '*'] } },
  },
  initialGlobals: { mode: 'light' },
  globalTypes: {
    mode: { description: 'Light or dark', toolbar: { title: 'Mode', icon: 'contrast', dynamicTitle: true, items: [item('light', 'Light'), item('dark', 'Dark')] } },
  },
  decorators: [
    (Story: ComponentType, { globals }: { globals: Globals }) => (
      // Components that read the safe area (FAB, Modal, Screen, tab bar, sheets) throw without a provider; the web canvas has no notch.
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <ThemeProvider dark={globals.mode === 'dark'} os="web">
          <Backdrop><Story /></Backdrop>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  ],
};
