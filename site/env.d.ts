// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Types for the docs site: CSS side-effect imports, and Storybook's react-native-web Vite plugin (shipped without types).
declare module '*.css';
declare module '@storybook/react-native-web-vite/vite-plugin' {
  import type { PluginOption } from 'vite';
  export function storybookReactNativeWeb(): PluginOption[];
}
// react-dom ships without types and the repo has no @types/react-dom; the site needs only createRoot.
declare module 'react-dom/client' {
  import type { ReactNode } from 'react';
  export function createRoot(container: Element): { render(children: ReactNode): void; unmount(): void };
}
