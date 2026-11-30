// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-17a: a generated app boots from a real install (library copied into node_modules, not symlinked). Written first (red) by qa-tdd.
import path from 'path';
import { gen, linkNodeModules, tmp, writeTo } from './helpers';

describe('CA-17a generated jest config', () => {
  it('transforms the library when it sits in node_modules (a github: or file: --install-links install)', () => {
    const dir = writeTo(gen(), tmp('ca17a-'));
    linkNodeModules(dir);
    const cfg = require(path.join(dir, 'jest.config.cjs')) as { transformIgnorePatterns: string[] };
    const ignore = new RegExp(cfg.transformIgnorePatterns[0] ?? '');
    expect(ignore.test(`${dir}/node_modules/@holroyd/building-blocks/src/native/index.ts`)).toBe(false);
    expect(ignore.test(`${dir}/node_modules/some-untransformed-package/index.js`)).toBe(true);
  });
});
