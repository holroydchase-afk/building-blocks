// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-native-web-vite';

const config: StorybookConfig = {
  framework: '@storybook/react-native-web-vite',
  stories: ['../src/**/*.stories.@(ts|tsx)', '../src/**/*.mdx'],
  addons: ['@storybook/addon-a11y', '@storybook/addon-docs'],
  core: { disableTelemetry: true },
  // expo-symbols reaches the browser with a bare require() that crashes the preview (see expo-symbols-web.tsx).
  viteFinal: (cfg) => ({
    ...cfg,
    resolve: { ...cfg.resolve, alias: { ...(cfg.resolve?.alias as Record<string, string> | undefined), 'expo-symbols': fileURLToPath(new URL('./expo-symbols-web.tsx', import.meta.url)) } },
  }),
};
export default config;
