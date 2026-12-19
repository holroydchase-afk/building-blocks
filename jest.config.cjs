// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
const base = require('jest-expo/jest-preset');
module.exports = {
  preset: 'jest-expo',
  // @noble/ciphers ships ESM only; transform it like the other packages.
  transformIgnorePatterns: [base.transformIgnorePatterns[0].replace('standard-navigation))', 'standard-navigation|@noble|@hpke|ts-mls))'), ...base.transformIgnorePatterns.slice(1)],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}', '<rootDir>/src/**/__tests__/**/*.test.{ts,tsx}'],
  // Coverage (npm run test:coverage, scripts/check-coverage.mjs): every library source file under src/ counts, so a file
  // no test imports shows as 0% instead of being left out. Only tests, stories (the catalog) and type declarations are
  // not library code. Do not add exclusions to raise the number; add tests.
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/__tests__/**', '!src/**/stories/**', '!src/**/*.stories.{ts,tsx}', '!src/**/*.d.ts'],
};
