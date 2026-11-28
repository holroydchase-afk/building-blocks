// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
const base = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  // The library ships TypeScript source and @noble ships ESM only: let both through the transform.
  transformIgnorePatterns: [
    base.transformIgnorePatterns[0].replace(
      'standard-navigation))',
      'standard-navigation|@holroyd|@noble))',
    ),
    ...base.transformIgnorePatterns.slice(1),
  ],
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.{ts,tsx}'],
};
