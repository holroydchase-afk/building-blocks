// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared by the story files: the mode global each story sets (the toolbar in .storybook/preview.tsx reads them).
import React, { type ReactNode } from 'react';
import { View } from 'react-native';

export const LIGHT = { mode: 'light' } as const;
export const DARK = { mode: 'dark' } as const;
export const noop = () => {};

/** Gives a full-screen component (Screen) a height to fill inside the canvas. `height` is 420 by default; PHONE_HEIGHT is the capture phone's. */
export const PHONE_HEIGHT = 700;
export function Frame({ children, height = 420 }: { children: ReactNode; height?: number }) {
  return <View style={{ height }}>{children}</View>;
}
