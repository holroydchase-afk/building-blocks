// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Easy view: an opt-in preset for larger, roomier screens. Pass it as ThemeProvider's `preset`; the base kit knows nothing of it.
// No import on purpose: this file is copied on its own by the copy-in CLI, and the preset shape is checked where it is used.

// Moving out (docs/eng/THEMES-EXIT.md): Easy view becomes a preset owned by the app that uses it. Still here until the apps that use it have switched.
/** Every text style 17 or more, 48 pt targets, roomy layout. */
export const EASY_VIEW_PRESET = Object.freeze({ name: 'easy-view', type: 'easy', minTarget: 48, roomy: true } as const);
