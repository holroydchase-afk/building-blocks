// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA review gaps for create-app (BUG-CA1, BUG-CA2). Written red; the engineer fixes the product code.
import { cleanTmp, exists, generate, generated, read } from './helpers';

afterAll(cleanTmp);

describe('BUG-CA1 generated CI can run on a fresh generated app', () => {
  test('BUG-CA1 ci.yml uses `npm ci` or `cache: npm` only if the app ships a package-lock.json', async () => {
    const { dir } = await generated('default');
    const ci = read(dir, '.github/workflows/ci.yml');
    const needsLock = /\bnpm ci\b/.test(ci) || /cache:\s*npm\b/.test(ci);
    if (needsLock) expect(exists(dir, 'package-lock.json')).toBe(true);
  });
});

describe('BUG-CA2 substitution is single-pass', () => {
  test('BUG-CA2 a name that contains a placeholder token is written verbatim, not re-substituted', async () => {
    const { dir } = await generate({ name: 'Acme __APP_SLUG__ Notes', slug: 'zed' });
    expect(read(dir, 'README.md').split('\n')[0]).toBe('# Acme __APP_SLUG__ Notes');
    expect(JSON.parse(read(dir, 'app.json')).expo.name).toBe('Acme __APP_SLUG__ Notes');
  });
});
