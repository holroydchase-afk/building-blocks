// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-10..CL-14 (docs/product/SPEC-LEAN-CORE-WAVE2.md, PR 2, item 2: one bin). Written first (red) by qa-tdd, 2026-12-06.
// CL-11 compares against tests/fixtures/create-app-smoke-golden.json, recorded from the old create-app bin at 003af96
// ("Smoke App", --slug smoke, --no-lockfile; 21 files, sha256 each). CL-12 and parts of CL-11 pin behaviour that already works (regression guards).
import { spawnSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { CLI, ROOT, run, tmp, tree } from './helpers';

const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const pkg = JSON.parse(read('package.json')) as { bin: Record<string, string> };

describe('CL-10 one bin', () => {
  it('CL-10 package.json bin is exactly {building-blocks} and its target is in the packed tarball', () => {
    expect(pkg.bin).toEqual({ 'building-blocks': 'cli/bin.mjs' });
    const p = spawnSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
    expect(p.status).toBe(0);
    const files = (JSON.parse(p.stdout) as { files: { path: string }[] }[])[0]!.files.map((f) => f.path);
    for (const target of Object.values(pkg.bin)) expect(files).toContain(target);
    expect(files.filter((f) => f.startsWith('create-app/bin'))).toEqual([]);
    expect(files).toContain('src/create-app/createApp.ts');
    expect(files.some((f) => f.startsWith('create-app/template/'))).toBe(true);
  });
  it('CL-10 create-app/bin is gone from the tree; the generator and the template stay', () => {
    expect(fs.existsSync(path.join(ROOT, 'create-app', 'bin'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src', 'create-app', 'createApp.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'create-app', 'template', 'package.json'))).toBe(true);
  });
});

const golden = JSON.parse(read('tests/fixtures/create-app-smoke-golden.json')) as Record<string, string>;
const sha = (s: string | Buffer) => crypto.createHash('sha256').update(s).digest('hex');

describe('CL-11 create gives the old output', () => {
  it('CL-11 create "Smoke App" writes the recorded 21 files with the recorded bytes', () => {
    const out = path.join(tmp('cl11-'), 'smoke');
    const r = run(['create', 'Smoke App', '--out-dir', out, '--slug', 'smoke', '--no-lockfile'], tmp('cl11-cwd-'));
    expect(r.status).toBe(0);
    const got = Object.fromEntries(Object.entries(tree(out)).map(([k, v]) => [k, sha(v)]).sort(([a], [b]) => (a! < b! ? -1 : 1)));
    expect(Object.keys(golden)).toHaveLength(21);
    expect(got).toEqual(golden);
  });
  it('CL-11 a non-empty target exits 1, names the folder and writes 0 files', () => {
    const out = tmp('cl11-taken-');
    fs.writeFileSync(path.join(out, 'keep.txt'), 'mine');
    const before = tree(out);
    const r = run(['create', 'Smoke App', '--out-dir', out, '--no-lockfile'], tmp('cl11-cwd-'));
    expect(r.status).toBe(1);
    expect(r.out).toContain(out);
    expect(tree(out)).toEqual(before);
  });
  it('CL-11 no name exits 1 with usage and writes nothing', () => {
    const cwd = tmp('cl11-noname-');
    const r = run(['create'], cwd);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/Usage/i);
    expect(fs.readdirSync(cwd)).toEqual([]);
  });
  it('CL-11 runs the generator in-process: cli/create.mjs no longer starts the old create-app script', () => {
    expect(read('cli/create.mjs')).not.toMatch(/create-app['"/,\s]+bin|create-app\.mjs/);
  });
  it('CL-11 the help text no longer sends people to "create-app --help"', () => {
    const r = run(['--help'], tmp('cl11-help-'));
    expect(r.out).not.toMatch(/create-app/);
  });
});

describe('CL-12 bare name and reserved names', () => {
  const made = (cwd: string) => fs.readdirSync(cwd);
  it('CL-12 the bare form "My App" creates the app', () => {
    const out = path.join(tmp('cl12-'), 'my');
    const r = run(['My App', '--out-dir', out, '--no-lockfile'], tmp('cl12-cwd-'));
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(out, 'package.json'))).toBe(true);
  });
  it('CL-12 "list" and "add" are commands; only "create list" and "create add" make apps with those names', () => {
    const cwd = tmp('cl12-list-');
    expect(run(['list'], cwd).status).toBe(0);
    expect(made(cwd)).toEqual([]);
    for (const name of ['list', 'add']) {
      const out = path.join(tmp('cl12-n-'), name);
      const r = run(['create', name, '--out-dir', out, '--no-lockfile'], tmp('cl12-cwd-'));
      expect(r.status).toBe(0);
      expect(fs.existsSync(path.join(out, 'package.json'))).toBe(true);
    }
  });
  it('CL-12 "ad" exits 1, suggests "add" and writes nothing', () => {
    const cwd = tmp('cl12-ad-');
    const r = run(['ad'], cwd);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/Did you mean: add/);
    expect(made(cwd)).toEqual([]);
  });
});

describe('CL-13 npx from the installed tarball, no type stripping', () => {
  it('CL-13 npx --no-install building-blocks create "X" --no-lockfile exits 0 and writes the app', () => {
    const base = tmp('cl13-');
    const dest = path.join(base, 'pack');
    fs.mkdirSync(dest);
    const p = spawnSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', dest], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
    expect(p.status).toBe(0);
    const file = path.join(dest, (JSON.parse(p.stdout) as { filename: string }[])[0]!.filename);
    const target = path.join(base, 'node_modules', '@holroyd', 'building-blocks');
    fs.mkdirSync(target, { recursive: true });
    expect(spawnSync('tar', ['-xzf', file, '-C', target, '--strip-components=1']).status).toBe(0);
    fs.mkdirSync(path.join(base, 'node_modules', '.bin'), { recursive: true });
    fs.symlinkSync(path.join(target, 'cli', 'bin.mjs'), path.join(base, 'node_modules', '.bin', 'building-blocks'));
    fs.chmodSync(path.join(target, 'cli', 'bin.mjs'), 0o755);
    const work = path.join(base, 'work');
    fs.mkdirSync(work);
    const env = { ...process.env, NODE_OPTIONS: '--no-experimental-strip-types', npm_config_offline: 'true' };
    const r = spawnSync('npx', ['--no-install', 'building-blocks', 'create', 'X', '--no-lockfile'], { cwd: base, encoding: 'utf8', env, timeout: 120000 });
    expect({ status: r.status, err: r.stderr.slice(0, 400) }).toEqual({ status: 0, err: expect.not.stringMatching(/ERR_UNKNOWN_FILE_EXTENSION|TYPE_STRIPPING/) });
    expect(fs.existsSync(path.join(base, 'x', 'package.json')) || fs.existsSync(path.join(base, 'X', 'package.json'))).toBe(true);
    expect(CLI).toBeTruthy();
  });
});

describe('CL-14 docs name the one bin', () => {
  const docs = ['README.md', 'AGENT.md', 'docs/GETTING-STARTED.md', 'src/docs/GettingStarted.mdx', 'scripts/smoke-create-app.sh', '.github/workflows/smoke-create-app.yml'];
  const stale = /create-app\.mjs|create-app\/bin|npx[^\n]*\bcreate-app\b|--package[ =]\S+\s+create-app|run create-app\b/;
  it.each(docs)('CL-14 %s has 0 hits for the old create-app bin', (f) => {
    expect(read(f).split('\n').filter((l) => stale.test(l))).toEqual([]);
  });
  it.each(docs.filter((f) => !f.endsWith('.yml')))('CL-14 %s names "building-blocks create" or the bare npx form', (f) => {
    expect(read(f)).toMatch(/building-blocks create|npx[^\n]*building-blocks[^\n]*["'][^"']+["']/);
  });
});
