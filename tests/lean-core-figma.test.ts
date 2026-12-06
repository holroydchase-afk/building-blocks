// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-15..CL-17 build side (docs/product/SPEC-LEAN-CORE-WAVE2.md, PR 1, item 4). Written first (red) by qa-tdd, 2026-12-06.
// The git and byte-count checks are in scripts/tests/lean-core-wave2.test.mjs.
import { spawnSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { figmaVariables } from '../src/native';

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'docs', 'design', 'figma-variables.json');
const sha = () => crypto.createHash('sha256').update(fs.readFileSync(FILE)).digest('hex');
const build = () => spawnSync('npm', ['run', 'build:figma', '--silent'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });

describe('CL-15 npm run build:figma', () => {
  it('CL-15 the generator stays exported from the index', () => {
    expect(typeof figmaVariables).toBe('function');
  });
  it('CL-15 build:figma writes figma-variables.json byte-equal to figmaVariables(); a second run changes 0 bytes', () => {
    const a = build();
    expect({ status: a.status, err: a.stderr.slice(0, 200) }).toEqual({ status: 0, err: '' });
    expect(fs.readFileSync(FILE, 'utf8')).toBe(JSON.stringify(figmaVariables(), null, 2) + '\n');
    const first = sha();
    expect(build().status).toBe(0);
    expect(sha()).toBe(first);
  });
});
