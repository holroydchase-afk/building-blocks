// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Same theme wrapper as ../.storybook/preview.tsx, for the phone. Where a story sets no mode, the phone's own light or dark
// setting decides, so this shows what a person on that phone sees. A story's `globals` (Light, Dark, EasyView) still win.
import React, { type ComponentType, type ReactNode } from 'react';
import { Platform, useColorScheme, View } from 'react-native';
import type { Preview } from '@storybook/react-native';
import { ThemeProvider, THEME_NAMES, useTheme, type OS, type ThemeName } from '../src/native';

function Backdrop({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ padding: 16, backgroundColor: c.bg }}>{children}</View>; // eslint-disable-line react-native/no-inline-styles
}

type Globals = Partial<Record<'theme' | 'mode' | 'easy' | 'contrast', string>>;

const preview: Preview = {
  decorators: [
    (Story: ComponentType, { globals }: { globals: Globals }) => <PhoneTheme globals={globals}><Story /></PhoneTheme>,
  ],
};

function PhoneTheme({ globals, children }: { globals: Globals; children: ReactNode }) {
  const scheme = useColorScheme();
  const theme: ThemeName = (THEME_NAMES as readonly string[]).includes(globals.theme ?? '') ? (globals.theme as ThemeName) : 'paper';
  const dark = globals.mode ? globals.mode === 'dark' : scheme === 'dark';
  return (
    <ThemeProvider theme={theme} dark={dark} easyView={globals.easy === 'on'} highContrast={globals.contrast === 'more'} os={Platform.OS as OS}>
      <Backdrop>{children}</Backdrop>
    </ThemeProvider>
  );
}

export default preview;
