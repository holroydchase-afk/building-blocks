// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-19..CA-22: the first release (tag pin, peers, lockfile, npm ci). docs/product/SPEC-CREATE-APP.md "Deferred" items closed.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { BIN, FLAG_OUT, ROOT, gen, tmp, workflows } from './helpers';

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string; dependencies: Record<string, string>; peerDependencies: Record<string, string>; devDependencies: Record<string, string> };

describe('CA-19 release pin', () => {
  it('CA-19 this repo has a real version, not 0.0.0', () => {
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.version).not.toBe('0.0.0');
  });
});

describe('CA-20 react, react-native and expo are peers, so an app never gets a second copy', () => {
  const names = ['react', 'react-native', 'expo', 'expo-font', 'expo-symbols', 'react-native-safe-area-context', 'react-dom', 'react-native-web'];
  it.each(names)('CA-20 %s is a peer and a dev dependency with the same range, not a dependency', (n) => {
    expect(pkg.dependencies[n]).toBeUndefined();
    expect(pkg.peerDependencies[n]).toBeDefined();
    expect(pkg.devDependencies[n]).toBe(pkg.peerDependencies[n]);
  });
});

describe('CA-21 generated CI installs from a lockfile', () => {
  it('CA-21 every generated workflow uses npm ci and none uses npm install', () => {
    for (const [p, c] of workflows(gen())) { expect({ p, ci: /npm install/.test(c) }).toEqual({ p, ci: false }); }
    expect(workflows(gen()).some(([, c]) => /npm ci/.test(c))).toBe(true);
  });
});

describe('CA-22 the bin writes package-lock.json', () => {
  const withFakeNpm = (exit: number) => {
    const dir = tmp('ca22-'); const fake = path.join(dir, 'npm');
    fs.writeFileSync(fake, `#!/bin/sh\n${exit === 0 ? 'echo "{}" > package-lock.json' : 'echo "npm ERR! network" >&2'}\nexit ${exit}\n`, { mode: 0o755 });
    return dir;
  };
  const run = (extra: string[], npmDir: string) => {
    const out = path.join(tmp('ca22-'), 'app');
    const r = spawnSync(process.execPath, [BIN, 'Sample App', FLAG_OUT, out, ...extra], { encoding: 'utf8', timeout: 30000, env: { ...process.env, PATH: `${npmDir}:${process.env.PATH}` } });
    return { r, out };
  };
  it('CA-22 by default it runs npm install --package-lock-only in the new folder', () => {
    const { r, out } = run([], withFakeNpm(0));
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(out, 'package-lock.json'))).toBe(true);
  });
  it('CA-22 --no-lockfile skips it', () => {
    const { r, out } = run(['--no-lockfile'], withFakeNpm(0));
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(out, 'package-lock.json'))).toBe(false);
  });
  it('CA-22 a failing npm is a warning, the app is still written, exit 0', () => {
    const { r, out } = run([], withFakeNpm(1));
    expect(r.status).toBe(0);
    expect(r.stderr).toMatch(/package-lock\.json/);
    expect(fs.existsSync(path.join(out, 'package.json'))).toBe(true);
  });
});
