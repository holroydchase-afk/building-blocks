// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The on-device catalog (issue 17): the same stories as the web catalog in ../.storybook, shown on a real phone.
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  deviceAddons: ['@storybook/addon-ondevice-controls', '@storybook/addon-ondevice-actions'],
};

export default main;
