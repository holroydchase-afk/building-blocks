// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
/* global jest */
// Node-backed stand-in: expo-crypto's native getRandomValues is a no-op under Jest, which would make every key and nonce zeros.
jest.mock('expo-crypto', () => ({
  getRandomValues: (a) => { require('crypto').randomFillSync(a); return a; },
  randomUUID: () => require('crypto').randomUUID(),
}));
// The RN jest preset reports a font scale of 2; a real phone at default size reports 1 (the theme reads it).
require('react-native').PixelRatio.getFontScale = () => 1;
