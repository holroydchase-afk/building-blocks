// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The Storybook chrome: white page, ink text, emerald accent, system fonts (nothing fetched from a CDN).
import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

const fontBase = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'Building Blocks',
    colorPrimary: '#0B7A4B',
    colorSecondary: '#0B7A4B',
    appBg: '#FFFFFF',
    appContentBg: '#FFFFFF',
    appPreviewBg: '#FFFFFF',
    appBorderColor: '#D6DDD9',
    appBorderRadius: 8,
    textColor: '#111A15',
    textInverseColor: '#FFFFFF',
    barBg: '#FFFFFF',
    barTextColor: '#4A5A51',
    barSelectedColor: '#0B7A4B',
    inputBorder: '#9AA8A0',
    fontBase,
  }),
});
