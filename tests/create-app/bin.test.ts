// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-14, CA-18 (empty input), CA-2 via the bin (docs/product/SPEC-CREATE-APP.md). Written first (red) by qa-tdd, M1.1.
// Assumed flags: <name> --out-dir <dir> --lib-dependency <spec> (see helpers.ts).
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { BIN, FLAG_LIB, FLAG_OUT, tmp } from './helpers';

const bin = (args: string[]) => spawnSync(process.execPath, [BIN, ...args, '--no-lockfile'], { encoding: 'utf8', timeout: 30000 });
const snapshot = (d: string): Record<string, string> => Object.fromEntries(fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => { const p = path.join(e.parentPath, e.name); return [path.relative(d, p), fs.readFileSync(p, 'utf8')]; }));

describe('CA-14 existing folder', () => {
  it('CA-14 the bin script exists at cli/bin.mjs and create-app/bin is gone (CL-10)', () => {
    expect(fs.existsSync(BIN)).toBe(true);
    expect(fs.existsSync(path.join(path.dirname(BIN), '..', 'create-app', 'bin'))).toBe(false);
  });
  it('CA-14 a non-empty outDir: exit 1, names the folder, 0 files changed, and the second run does the same', () => {
    const out = path.join(tmp('ca14-'), 'taken');
    fs.mkdirSync(out); fs.writeFileSync(path.join(out, 'keep.txt'), 'mine'); fs.writeFileSync(path.join(out, 'package.json'), '{"keep":true}');
    const before = snapshot(out);
    const a = bin(['Sample App', FLAG_OUT, out]);
    const b = bin(['Sample App', FLAG_OUT, out]);
    for (const r of [a, b]) {
      expect(r.status).toBe(1);
      expect(r.stderr + r.stdout).toContain(out);
      expect(snapshot(out)).toEqual(before);
    }
    expect(b.stderr).toBe(a.stderr);
  });
  it('CA-14 an empty existing outDir is allowed, and running the bin again on the result refuses and never overwrites', () => {
    const out = path.join(tmp('ca14-'), 'fresh'); fs.mkdirSync(out);
    expect(bin(['Sample App', FLAG_OUT, out]).status).toBe(0);
    expect(fs.existsSync(path.join(out, 'package.json'))).toBe(true);
    fs.appendFileSync(path.join(out, 'README.md'), '\nedited');
    const before = snapshot(out);
    expect(bin(['Sample App', FLAG_OUT, out]).status).toBe(1);
    expect(snapshot(out)).toEqual(before);
  });
  it('CA-14 a new outDir is created, prints the next steps and takes --lib-dependency', () => {
    const out = path.join(tmp('ca14-'), 'new');
    const r = bin(['Sample App', FLAG_OUT, out, FLAG_LIB, 'file:../bb']);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/npm install|npx expo start/);
    expect((JSON.parse(fs.readFileSync(path.join(out, 'package.json'), 'utf8')) as { dependencies: Record<string, string> }).dependencies['@holroyd/building-blocks']).toBe('file:../bb');
  });
  it('CA-14 Windows path separators in outDir are normalized', () => {
    const base = tmp('ca14-'); const out = `${base}\\win\\app`.replace(/\//g, '\\');
    const r = bin(['Sample App', FLAG_OUT, process.platform === 'win32' ? out : path.join(base, 'win', 'app')]);
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(base, 'win', 'app', 'package.json'))).toBe(true);
  });
});

describe('CA-18 empty input writes 0 files', () => {
  it('CA-18 no arguments: exit non-zero, no prompt (returns in time), 0 files written', () => {
    const cwd = tmp('ca18-');
    const r = spawnSync(process.execPath, [BIN], { cwd, encoding: 'utf8', timeout: 30000, input: '' });
    expect(fs.existsSync(BIN)).toBe(true);
    expect(r.status).not.toBe(0);
    expect(r.stderr).not.toMatch(/Cannot find module/);
    expect(r.error).toBeUndefined();
    expect(fs.readdirSync(cwd)).toEqual([]);
  });
  it('CA-18 an empty name: exit non-zero naming name, 0 files written', () => {
    const out = path.join(tmp('ca18-'), 'o');
    const r = bin(['', FLAG_OUT, out]);
    expect(fs.existsSync(BIN)).toBe(true);
    expect(r.status).not.toBe(0);
    expect(r.stderr).not.toMatch(/Cannot find module/);
    expect(r.stderr + r.stdout).toMatch(/name/i);
    expect(fs.existsSync(out)).toBe(false);
  });
});
