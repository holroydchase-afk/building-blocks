// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Strict ESLint: every rule is an error, so a finding always fails `npm run lint`.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// The react-hooks preset ships some rules below error level; raise every one of them.
const hooksPreset = reactHooks.configs.flat.recommended;
const hooksRules = Object.fromEntries(
  Object.keys(hooksPreset.rules).map((name) => [name, 'error']),
);

// Keep the TypeScript presets on TypeScript files, so plain config files are linted by the core rules only.
const tsFiles = ['**/*.{ts,tsx}'];
const typescript = tseslint.configs.recommended.map((config) => ({
  ...config,
  files: config.files ?? tsFiles,
}));

export default [
  { ignores: ['node_modules/**', '.expo/**', 'dist/**', 'coverage/**'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  ...typescript,
  { ...hooksPreset, files: ['**/*.{ts,tsx}'], rules: hooksRules },
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly' },
    },
  },
];
