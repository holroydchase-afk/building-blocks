// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CLI-1, CLI-2, CLI-13 (init half) (docs/product/SPEC-COPY-IN-CLI.md). Written first (red) by qa-tdd, M1.1: cli/ does not exist yet.
import fs from 'fs';
import path from 'path';
import { entries, hash, makeApp, pkgVersion, readCfg, run, tmp, tree } from './helpers';

const FOUNDATION = ['tokens', 'tokensExtra', 'theme', 'preset', 'semantic', 'systemAccessibility', 'ThemeProvider', 'IconProvider'];
const hasFile = (app: string, dir: string, rel: string) => ['.ts', '.tsx'].some((e) => fs.existsSync(path.join(app, dir, `${rel}${e}`)) || fs.existsSync(path.join(app, dir, rel, `index${e}`)));

describe('CLI-1 init writes the config and the foundation', () => {
  it('CLI-1 an app with src/: building-blocks.json is {dir: "src/building-blocks", version}, foundation files are copied, exit 0', () => {
    const app = makeApp({ src: true });
    const r = run(['init'], app);
    expect(r.status).toBe(0);
    expect(readCfg(app)).toEqual({ dir: 'src/building-blocks', version: pkgVersion() });
    expect(pkgVersion()).toBe('0.2.0');
    const missing = FOUNDATION.filter((f) => !hasFile(app, 'src/building-blocks/native', f));
    expect({ missing, easyView: hasFile(app, 'src/building-blocks', 'easy-view/index') }).toEqual({ missing: [], easyView: true });
  });
  it('CLI-1 an app without src/: the dir is "building-blocks" at the app root', () => {
    const app = makeApp({ src: false });
    const r = run(['init'], app);
    expect(r.status).toBe(0);
    expect(readCfg(app).dir).toBe('building-blocks');
    expect(hasFile(app, 'building-blocks/native', 'tokens')).toBe(true);
    expect(fs.existsSync(path.join(app, 'src'))).toBe(false);
  });
  it('CLI-1 --dir overrides the default and is what init stores', () => {
    const app = makeApp({ src: true });
    expect(run(['init', '--dir', 'ui/bb'], app).status).toBe(0);
    expect(readCfg(app).dir).toBe('ui/bb');
    expect(hasFile(app, 'ui/bb/native', 'theme')).toBe(true);
  });
  it('CLI-1 init prints the ThemeProvider snippet and one expo install line, and never runs it', () => {
    const r = run(['init'], makeApp());
    expect(r.out).toMatch(/ThemeProvider/);
    expect(r.out.match(/expo install/g)?.length).toBe(1);
  });
  it('CLI-1 running init twice changes nothing (tree hash equal, exit 0)', () => {
    const app = makeApp();
    expect(run(['init'], app).status).toBe(0);
    const before = hash(app);
    const second = run(['init'], app);
    expect(second.status).toBe(0);
    expect(hash(app)).toBe(before);
  });
  it('CLI-1 init does not copy tests, stories, fixtures or mocks', () => {
    const app = makeApp();
    run(['init'], app);
    const bad = Object.keys(tree(app)).filter((f) => /(__tests__|\.stories\.|\.test\.|\.spec\.|fixtures|__mocks__)/.test(f));
    expect(Object.keys(tree(app)).length).toBeGreaterThan(5);
    expect(bad).toEqual([]);
  });
});

describe('CLI-2 init needs an Expo app', () => {
  it('CLI-2 no expo dependency: exit 1, "not an Expo app", 0 files written', () => {
    const app = makeApp({ expo: false });
    const before = entries(app);
    const r = run(['init'], app);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/not an Expo app/i);
    expect(entries(app)).toEqual(before);
  });
  it('CLI-2 no package.json at all: exit 1, "not an Expo app", 0 files written', () => {
    const dir = tmp('cli-empty-');
    const r = run(['init'], dir);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/not an Expo app/i);
    expect(entries(dir)).toEqual([]);
  });
  it('CLI-2 a package.json that is not valid JSON: exit 1 (not a crash trace), 0 files written', () => {
    const app = makeApp();
    fs.writeFileSync(path.join(app, 'package.json'), '{ not json');
    const before = entries(app);
    const r = run(['init'], app);
    expect(r.status).toBe(1);
    expect(r.stderr).not.toMatch(/at .*\(.*:\d+:\d+\)/);
    expect(entries(app)).toEqual(before);
  });
});

describe('CLI-13 init output names the licence', () => {
  it('CLI-13 init prints "MIT" and every file it copied starts with the SPDX and Copyright lines', () => {
    const app = makeApp();
    const r = run(['init'], app);
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/MIT/);
    expect(r.out).toMatch(/Chase Holroyd/);
    const files = Object.entries(tree(path.join(app, 'src', 'building-blocks')));
    expect(files.length).toBeGreaterThan(5);
    const bad = files.filter(([, c]) => { const [a, b] = c.split('\n'); return !/^\/\/ SPDX-License-Identifier: MIT$/.test(a ?? '') || !/^\/\/ Copyright/.test(b ?? ''); }).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
