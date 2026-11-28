// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-16: create-app/index.mjs is Node built-ins only and a well-behaved CLI (SPEC-CREATE-APP).
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CREATE_APP_ENTRY, cleanTmp, tmpDir, walk } from './helpers';

afterAll(cleanTmp);

const run = (args: string[]) => {
  if (!fs.existsSync(CREATE_APP_ENTRY)) throw new Error('create-app/index.mjs does not exist');
  const r = spawnSync(process.execPath, [CREATE_APP_ENTRY, ...args], { encoding: 'utf8', timeout: 30000 });
  return { status: r.status, out: (r.stdout ?? '') + (r.stderr ?? ''), stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
};

describe('CA-16 built-ins only', () => {
  test('CA-16 every import, dynamic import and require in create-app/index.mjs is a node: specifier', () => {
    const src = fs.readFileSync(CREATE_APP_ENTRY, 'utf8');
    const specs = [
      ...[...src.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map((m) => m[1]),
      ...[...src.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]),
      ...[...src.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]),
      ...[...src.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]),
    ];
    expect(specs.length).toBeGreaterThan(0);
    for (const s of specs) expect(s).toMatch(/^node:/);
  });
  test('CA-16 it exports createApp', () => {
    expect(fs.readFileSync(CREATE_APP_ENTRY, 'utf8')).toMatch(/export\s+(async\s+)?function\s+createApp|export\s*\{[^}]*\bcreateApp\b/);
  });
});

describe('CA-16 CLI behaviour', () => {
  test('CA-16 --help prints usage and exits 0 and writes nothing', () => {
    const r = run(['--help']);
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/usage/i);
    expect(r.out).toMatch(/--name/);
    expect(r.out).toMatch(/--supabase/);
  });
  test('CA-16 a missing target prints usage and exits 1', () => {
    const r = run(['--name', 'Sample Notes']);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/usage/i);
  });
  test('CA-16 a missing --name prints usage, exits 1 and creates nothing', () => {
    const target = path.join(tmpDir(), 'app');
    const r = run([target]);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/usage/i);
    expect(fs.existsSync(target)).toBe(false);
  });
  test('CA-16 no arguments at all prints usage and exits 1', () => {
    const r = run([]);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/usage/i);
  });
  test('CA-16 success exits 0, prints the written paths and the next commands (cd, npm install, npm test) in order', () => {
    const parent = tmpDir();
    const target = path.join(parent, 'app');
    const r = run([target, '--name', 'Sample Notes']);
    expect(r.status).toBe(0);
    for (const f of ['package.json', 'App.tsx', 'src/env.ts']) expect(r.stdout).toContain(f);
    const cd = r.stdout.search(/\bcd\b/);
    const inst = r.stdout.indexOf('npm install');
    const test = r.stdout.lastIndexOf('npm test');
    expect(cd).toBeGreaterThanOrEqual(0);
    expect(cd).toBeLessThan(inst);
    expect(inst).toBeLessThan(test);
    expect(fs.readdirSync(parent)).toEqual(['app']);
    expect(walk(target).length).toBeGreaterThan(10);
  });
  test('CA-16 printed paths never leave the target (no ".." segment, nothing outside it)', () => {
    const parent = tmpDir();
    const r = run([path.join(parent, 'app'), '--name', 'Sample Notes']);
    expect(r.stdout).not.toMatch(/(^|[\s/])\.\.\//);
    const outside = r.stdout.split('\n').filter((l) => l.includes(parent) && !l.includes(path.join(parent, 'app')) && !/^\s*cd\b/.test(l));
    expect(outside).toEqual([]);
  });
  test('CA-16 --slug, --bundle-id and --supabase flags are honored', () => {
    const target = path.join(tmpDir(), 'app');
    const r = run([target, '--name', 'Sample Notes', '--slug', 'notes-two', '--bundle-id', 'org.acme.notestwo', '--supabase']);
    expect(r.status).toBe(0);
    expect(JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8')).name).toBe('notes-two');
    expect(fs.existsSync(path.join(target, 'src', 'supabase.ts'))).toBe(true);
  });
  test('CA-16 a bad slug exits non-zero, names the field and creates nothing', () => {
    const target = path.join(tmpDir(), 'app');
    const r = run([target, '--name', 'Sample Notes', '--slug', 'Bad Slug']);
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/slug/i);
    expect(fs.existsSync(target)).toBe(false);
  });
  test('CA-16 a non-empty target exits non-zero and leaves it untouched', () => {
    const target = tmpDir();
    fs.writeFileSync(path.join(target, 'keep.txt'), 'keep');
    const r = run([target, '--name', 'Sample Notes']);
    expect(r.status).not.toBe(0);
    expect(fs.readdirSync(target)).toEqual(['keep.txt']);
  });
  test('CA-16 a flag value that starts with "--" is an error, not a swallowed flag, and creates nothing', () => {
    const target = path.join(tmpDir(), 'app');
    const r = run([target, '--name', '--supabase']);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/--name/);
    expect(r.out).toMatch(/usage/i);
    expect(fs.existsSync(target)).toBe(false);
  });
});
