// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-16 (docs/product/SPEC-CREATE-APP.md): this repo's CI runs the create-app tests, the privacy check passes on them,
// and the template folder never runs as this repo's own code. Written first (red) by qa-tdd, M1.1.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { ROOT, TEMPLATE_DIR } from './helpers';

const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

describe('CA-16 this repo', () => {
  it('CA-16 ci.yml runs the create-app tests', () => {
    // Either a dedicated step naming tests/create-app, or the full `npm test` (jest testMatch picks tests/create-app).
    const ci = read('.github', 'workflows', 'ci.yml');
    expect(/create-app/.test(ci) || /npm (run )?test\b/.test(ci)).toBe(true);
    const cfg = require('../../jest.config.cjs') as { testMatch: string[] };
    expect(cfg.testMatch.some((g) => g.includes('tests/**'))).toBe(true);
  });
  it('CA-16 the create-app template exists and is NOT matched by the library jest testMatch', () => {
    expect(fs.existsSync(TEMPLATE_DIR)).toBe(true);
    const cfg = require('../../jest.config.cjs') as { testMatch: string[]; testPathIgnorePatterns?: string[] };
    const tpl = fs.existsSync(TEMPLATE_DIR) ? fs.readdirSync(TEMPLATE_DIR, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)) : [];
    const mm = require('micromatch') as { isMatch: (f: string, g: string[]) => boolean };
    const globs = cfg.testMatch.map((g) => g.replace('<rootDir>/', ''));
    for (const f of tpl) {
      const rel = path.relative(ROOT, f);
      const matched = mm.isMatch(rel, globs) && !(cfg.testPathIgnorePatterns ?? []).some((p) => new RegExp(p.replace('<rootDir>', ROOT)).test(f));
      expect({ rel, matched }).toEqual({ rel, matched: false });
    }
  });
  it('CA-16 the template folder is ignored by this repo lint (eslint ignores create-app/template)', () => {
    const cfg = `${read('eslint.config.mjs')}\n${read('eslint.studio-local.mjs')}`;
    expect(cfg).toMatch(/create-app\/template/);
  });
  it('CA-16 tsconfig does not include the template folder', () => {
    const t = JSON.parse(read('tsconfig.json')) as { include?: string[] };
    expect((t.include ?? []).some((i) => /create-app/.test(i))).toBe(false);
    expect(fs.existsSync(TEMPLATE_DIR)).toBe(true);
  });
  it('CA-16 check-private.mjs exits 0 with create-app and src/create-app present', () => {
    expect(fs.existsSync(path.join(ROOT, 'src', 'create-app', 'createApp.ts'))).toBe(true);
    expect(fs.existsSync(TEMPLATE_DIR)).toBe(true);
    const r = spawnSync(process.execPath, ['scripts/check-private.mjs'], { cwd: ROOT, encoding: 'utf8' });
    expect({ status: r.status, out: r.stdout.slice(0, 500) }).toEqual({ status: 0, out: expect.any(String) });
  });
});
