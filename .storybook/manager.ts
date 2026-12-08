// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The Storybook chrome: black and white like the docs site (SITE-15), greys only, system fonts (nothing fetched from a CDN).
import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

const fontBase = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'Building Blocks',
    colorPrimary: '#171717',
    colorSecondary: '#171717',
    appBg: '#FFFFFF',
    appContentBg: '#FFFFFF',
    appPreviewBg: '#FFFFFF',
    appBorderColor: '#E5E5E5',
    appBorderRadius: 8,
    textColor: '#0A0A0A',
    textInverseColor: '#FFFFFF',
    barBg: '#FFFFFF',
    barTextColor: '#525252',
    barSelectedColor: '#171717',
    inputBorder: '#A3A3A3',
    fontBase,
  }),
});
