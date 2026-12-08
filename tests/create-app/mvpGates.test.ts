// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MV-1..MV-4: the create-app gaps from MVP-o-matic's first run (finding EF-MV-8): npx entry, web export, web deps, Expo Go check.
// Written first (red) by qa-tdd. Versions are Expo SDK 58's bundledNativeModules.json (node_modules/expo/bundledNativeModules.json).
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { BIN, FLAG_OUT, ROOT, gen, tmp } from './helpers';

const FIX = path.join(__dirname, 'fixtures');
const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { bin?: Record<string, string> | string; name: string };
type Pkg = { scripts: Record<string, string>; dependencies: Record<string, string>; devDependencies: Record<string, string> };
const appPkg = (): Pkg => JSON.parse(gen()['package.json'] ?? '{}') as Pkg;
const sh = (cmd: string, args: string[], cwd: string, env: Record<string, string> = {}) =>
  spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 120000, env: { ...process.env, ...env } });

describe('MV-1 npx entry', () => {
  jest.setTimeout(150000);
  it('MV-1 root package.json has the one building-blocks bin pointing at the CLI (CL-10)', () => {
    const bin = typeof rootPkg.bin === 'string' ? { 'building-blocks': rootPkg.bin } : (rootPkg.bin ?? {});
    expect(Object.keys(bin)).toEqual(['building-blocks']);
    expect(path.resolve(ROOT, bin['building-blocks'] ?? '')).toBe(BIN);
  });
  it('MV-1 the packed tarball ships the bin, its source and the template, and the bin runs from node_modules in an empty dir', () => {
    const packDir = tmp('mv1-pack-');
    const p = sh('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', packDir], ROOT);
    expect(p.status).toBe(0);
    const tgz = path.join(packDir, (JSON.parse(p.stdout) as { filename: string }[])[0]?.filename ?? 'missing.tgz');
    const proj = tmp('mv1-proj-');
    const pkgDir = path.join(proj, 'node_modules', ...rootPkg.name.split('/'));
    fs.mkdirSync(pkgDir, { recursive: true });
    expect(sh('tar', ['-xzf', tgz, '-C', pkgDir, '--strip-components=1'], proj).status).toBe(0);
    const shipped = (rel: string) => fs.existsSync(path.join(pkgDir, rel));
    expect({ bin: shipped('cli/bin.mjs'), generator: shipped('src/create-app/createApp.ts'), tpl: shipped('create-app/template/package.json'), script: shipped('create-app/template/scripts/check-expo-go.sh') }).toEqual({ bin: true, generator: true, tpl: true, script: true });
    const rel = typeof rootPkg.bin === 'string' ? rootPkg.bin : (rootPkg.bin?.['building-blocks'] ?? 'cli/bin.mjs');
    const out = path.join(proj, 'my-app');
    // npx runs the bin from inside node_modules, where Node refuses to strip types: the bin must not depend on that.
    const r = sh(process.execPath, [path.join(pkgDir, rel), 'Sample App', FLAG_OUT, out, '--no-lockfile'], proj);
    expect({ status: r.status, err: r.stderr.slice(0, 400) }).toEqual({ status: 0, err: '' });
    expect(fs.existsSync(path.join(out, 'package.json'))).toBe(true);
  });
});

describe('MV-2 web export script', () => {
  it('MV-2 the template has export:web that runs expo export for the web into dist/', () => {
    expect(appPkg().scripts['export:web']).toBe('expo export --platform web');
  });
  it('MV-2 dist/ is git-ignored and prettier-ignored in the generated app', () => {
    expect(gen()['.gitignore']).toMatch(/^dist\/$/m);
    expect(gen()['.prettierignore']).toMatch(/^dist$/m);
  });
});

describe('MV-3 web dependencies at the SDK 58 versions', () => {
  const bundled = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', 'expo', 'bundledNativeModules.json'), 'utf8')) as Record<string, string>;
  it.each(['react-dom', 'react-native-web', '@expo/metro-runtime'])('MV-3 %s is a dependency (next to react and react-native) at the version Expo SDK 58 bundles', (n) => {
    const p = appPkg();
    expect(p.devDependencies[n]).toBeUndefined();
    expect(p.dependencies[n]).toBe(bundled[n]);
  });
});

describe('MV-4 check-expo-go.sh', () => {
  jest.setTimeout(60000);
  const script = 'scripts/check-expo-go.sh';
  const project = () => {
    const out = path.join(tmp('mv4-'), 'app');
    const r = sh(process.execPath, [BIN, 'Sample App', FLAG_OUT, out, '--no-lockfile'], ROOT);
    expect(r.status).toBe(0);
    return out;
  };
  const check = (out: string, env: Record<string, string>) => sh('bash', [script], out, env);
  it('MV-4 package.json has a check:expo-go script, and the generated workflows never run it (it needs the network)', () => {
    expect(appPkg().scripts['check:expo-go']).toBe('bash scripts/check-expo-go.sh');
    for (const [p, c] of Object.entries(gen())) if (/^\.github\//.test(p)) expect({ p, ran: /check[-:]expo-go/.test(c) }).toEqual({ p, ran: false });
  });
  it('MV-4 the written app has the script and it is executable', () => {
    const out = project();
    expect(fs.statSync(path.join(out, script)).mode & 0o111).not.toBe(0);
  });
  it('MV-4 matching SDK: exit 0 and says so (reads expo from the app root package.json, no network)', () => {
    const r = check(project(), { EXPO_VERSIONS_FILE: path.join(FIX, 'expo-versions-58.json') });
    expect({ status: r.status, out: r.stdout }).toEqual({ status: 0, out: expect.stringContaining('SDK 58') });
  });
  it('MV-4 a newer Expo Go than the app: exit 1 with a message naming both SDKs', () => {
    const r = check(project(), { EXPO_VERSIONS_FILE: path.join(FIX, 'expo-versions-59.json') });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/SDK 58/);
    expect(r.stderr).toMatch(/SDK 59/);
  });
  it('MV-4 no network: exit 1 with a clear message, not a stack trace', () => {
    const r = check(project(), { EXPO_VERSIONS_URL: 'http://127.0.0.1:9/versions' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/could not reach/i);
  });
  it('MV-4 an answer with no Expo Go version: exit 1 with a message', () => {
    const r = check(project(), { EXPO_VERSIONS_FILE: path.join(FIX, 'expo-versions-empty.json') });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/expoGoSdkVersion/);
  });
});
