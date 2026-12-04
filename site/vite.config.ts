// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The docs site (docs/eng/ADR-001-docs-site-base.md): a static Vite site that renders our components through
// react-native-web, served under /building-blocks/ (SITE-8). The react-native-web plugin is the one Storybook's
// framework already ships (`@storybook/react-native-web-vite/vite-plugin`), so this adds no dependency.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { storybookReactNativeWeb } from '@storybook/react-native-web-vite/vite-plugin';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('.'),
  base: '/building-blocks/',
  plugins: [storybookReactNativeWeb()],
  // expo-symbols reaches the browser with a bare require(); the same stand-in Storybook uses.
  resolve: { alias: { 'expo-symbols': here('../.storybook/expo-symbols-web.tsx') } },
  build: { outDir: here('../site-dist'), emptyOutDir: true },
});
