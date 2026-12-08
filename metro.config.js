// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// No telemetry, ever (library rule).
process.env.STORYBOOK_DISABLE_TELEMETRY = '1';

const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');

// Regenerates .rnstorybook/storybook.requires.ts (the list of story files) each time Metro starts.
module.exports = withStorybook(getDefaultConfig(__dirname), { configPath: './.rnstorybook' });
