const base = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  // The library (installed into node_modules) ships TypeScript source and an ESM-only dependency; transform them like the other packages.
  transformIgnorePatterns: [
    base.transformIgnorePatterns[0].replace(
      'standard-navigation))',
      'standard-navigation|@noble|@holroyd))',
    ),
    ...base.transformIgnorePatterns.slice(1),
  ],
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
};
