// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The 20 components with visual baselines (tests/visual/baselines/<Name>-<mode>.png), how they are shot, and how a
// difference is judged. The list is the top 20 of `node tests/visual/rank-components.mjs` on Dec 20: uses of each
// Native component in src (other components, blocks and other stories; tests and the component's own story left
// out), ties broken by name. Changing the list means new baselines: see docs/eng/VISUAL-BASELINES.md.

export const VISUAL_COMPONENTS = [
  'Txt', 'Button', 'Card', 'Field', 'Stack', 'Row', 'MenuRow', 'GroupedSection', 'Modal', 'AvatarTile',
  'BottomSheet', 'MenuLine', 'Switch', 'Choice', 'Screen', 'AddTile', 'ButtonGroup', 'ListRow', 'Loading', 'PasswordField',
];

/** Each component is shot in its Light story (light) and its Dark story (dark). */
export const MODES = ['light', 'dark'];

/** A phone-width window; deviceScaleFactor 1 keeps each image small. */
export const VIEWPORT = { width: 390, height: 844 };

/** Taller stories are cut at this height. */
export const MAX_HEIGHT = 1600;

/** A pixel differs when any channel moves by more than this (anti-aliasing noise stays under it). */
export const CHANNEL_TOLERANCE = 24;

/** A shot passes when at most this share of its pixels differ (0.1%). */
export const MAX_DIFF_RATIO = 0.001;
