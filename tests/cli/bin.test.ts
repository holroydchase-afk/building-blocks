// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CLI-14 (bare name and `create` match create-app; --help; unknown flag) (docs/product/SPEC-COPY-IN-CLI.md).
// Written first (red) by qa-tdd, M1.1: cli/ does not exist yet.
import fs from 'fs';
import path from 'path';
import { BIN as CREATE_APP_BIN } from '../create-app/helpers';
import { run, tree, tmp, entries } from './helpers';

const gen = (args: string[], bin?: string) => {
  const cwd = tmp('cli-gen-');
  const out = path.join(cwd, 'out');
  const r = run([...args, '--out-dir', out, '--no-lockfile'], cwd, bin ? { bin } : {});
  return { r, out, cwd };
};

describe('CLI-14 the create path and the bare-name path', () => {
  it('CLI-14 `bin.mjs "My App"` (bare name) generates exactly what create-app generates', () => {
    const ref = gen(['My App'], CREATE_APP_BIN);
    const bare = gen(['My App']);
    expect(ref.r.status).toBe(0);
    expect(bare.r.status).toBe(0);
    const t = tree(bare.out);
    expect(Object.keys(t).length).toBeGreaterThan(10);
    expect(t).toEqual(tree(ref.out));
  });
  it('CLI-14 `bin.mjs create "My App"` generates exactly what create-app generates', () => {
    const ref = gen(['My App'], CREATE_APP_BIN);
    const viaCreate = gen(['create', 'My App']);
    expect(viaCreate.r.status).toBe(0);
    expect(tree(viaCreate.out)).toEqual(tree(ref.out));
  });
  it('CLI-14 the bare-name and create paths agree with each other, and --lib-dependency passes through', () => {
    const a = gen(['My App', '--lib-dependency', 'file:../bb']);
    const b = gen(['create', 'My App', '--lib-dependency', 'file:../bb']);
    expect(a.r.status).toBe(0);
    expect(tree(a.out)).toEqual(tree(b.out));
    expect((JSON.parse(tree(a.out)['package.json']!) as { dependencies: Record<string, string> }).dependencies['@holroyd/building-blocks']).toBe('file:../bb');
  });
  it('CLI-14 an app named like a command needs `create`: `create init` makes an app called init, bare `init` is the command', () => {
    const g = gen(['create', 'init']);
    expect(g.r.status).toBe(0);
    expect(fs.existsSync(path.join(g.out, 'package.json'))).toBe(true);
    const cwd = tmp('cli-bare-');
    const r = run(['init'], cwd);
    expect(r.status).toBe(1); // the command, in a folder that is not an Expo app
    expect(r.out).toMatch(/not an Expo app/i);
    expect(entries(cwd)).toEqual([]);
  });
  it('CLI-14 a non-empty out dir is refused with the same exit code as create-app, and nothing changes', () => {
    const cwd = tmp('cli-gen-');
    const out = path.join(cwd, 'taken');
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out, 'keep.txt'), 'mine');
    const before = tree(out);
    const ref = run(['My App', '--out-dir', out, '--no-lockfile'], cwd, { bin: CREATE_APP_BIN });
    const r = run(['My App', '--out-dir', out, '--no-lockfile'], cwd);
    expect(ref.status).toBe(1);
    expect(r.status).toBe(1);
    expect(tree(out)).toEqual(before);
  });
  it('CLI-14 an empty name (create "") exits non-zero and writes 0 files', () => {
    const cwd = tmp('cli-gen-');
    const r = run(['create', ''], cwd);
    expect(r.status).not.toBe(0);
    expect(entries(cwd)).toEqual([]);
  });
});

describe('CLI-14 help and unknown flags', () => {
  it('CLI-14 --help exits 0 and names init, add, list, create and the flags', () => {
    const r = run(['--help'], tmp('cli-help-'));
    expect(r.status).toBe(0);
    for (const w of ['init', 'add', 'list', 'create', '--dir', '--dry-run', '--overwrite']) expect(r.out).toContain(w);
  });
  it('CLI-14 --help writes nothing and needs no Expo app', () => {
    const cwd = tmp('cli-help-');
    run(['--help'], cwd);
    expect(entries(cwd)).toEqual([]);
  });
  it('CLI-14 an unknown flag exits 1 and writes nothing', () => {
    const cwd = tmp('cli-flag-');
    const r = run(['--bogus'], cwd);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/--bogus/);
    expect(entries(cwd)).toEqual([]);
  });
  it('CLI-14 an unknown flag after a command also exits 1 (init --bogus, add Badge --bogus), writing nothing', () => {
    const cwd = tmp('cli-flag-');
    expect(run(['init', '--bogus'], cwd).status).toBe(1);
    expect(run(['add', 'Badge', '--bogus'], cwd).status).toBe(1);
    expect(entries(cwd)).toEqual([]);
  });
  it('CLI-14 no arguments: exit non-zero with usage, no prompt, 0 files written', () => {
    const cwd = tmp('cli-none-');
    const r = run([], cwd);
    expect(r.status).not.toBe(0);
    expect(r.out).toMatch(/usage/i);
    expect(entries(cwd)).toEqual([]);
  });
});
