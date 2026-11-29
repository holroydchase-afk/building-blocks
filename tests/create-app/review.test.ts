// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Review findings on PR #27 (docs/product/SPEC-CREATE-APP.md). Written first (red) by qa-tdd.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createApp } from '../../src/create-app/createApp';
import { BIN, FLAG_LIB, FLAG_OUT, ROOT, TEMPLATE_DIR, rootPkg, tmp } from './helpers';

describe('architect-R1 peer dependencies', () => {
  it('architect-R1 every peerDependency of this repo appears in the template package.json', () => {
    const root = rootPkg() as { peerDependencies?: Record<string, string>; peerDependenciesMeta?: Record<string, { optional?: boolean }> };
    // optional peers (media, notifications, constants) are opt-in pieces; a starter only needs the required ones
    const peers = Object.keys(root.peerDependencies ?? {}).filter((k) => root.peerDependenciesMeta?.[k]?.optional !== true);
    expect(peers.length).toBeGreaterThan(0);
    const t = JSON.parse(fs.readFileSync(path.join(TEMPLATE_DIR, 'package.json'), 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const have = { ...t.devDependencies, ...t.dependencies };
    for (const p of peers) expect({ p, has: p in have }).toEqual({ p, has: true });
  });
});

describe('architect-R4 default template path', () => {
  it('architect-R4 createApp without templateDir works from another cwd under Node type stripping', () => {
    const cwd = tmp('r4-');
    const src = path.join(ROOT, 'src', 'create-app', 'createApp.ts');
    const code = `import(${JSON.stringify(src)}).then((m) => { const r = m.createApp({ name: 'Sample App' }); process.stdout.write(String(Object.keys(r.files).length)); }).catch((e) => { process.stderr.write(String(e.message)); process.exit(1); });`;
    const r = spawnSync(process.execPath, ['-e', code], { cwd, encoding: 'utf8', timeout: 30000 });
    expect({ status: r.status, err: r.stderr }).toEqual({ status: 0, err: '' });
    expect(Number(r.stdout)).toBeGreaterThanOrEqual(14);
  });
});

describe('privacy-security-R3 template .gitignore', () => {
  it('privacy-security-R3 ignores env files, keys, certificates and service files', () => {
    const lines = fs.readFileSync(path.join(TEMPLATE_DIR, '.gitignore'), 'utf8').split('\n').map((l) => l.trim());
    for (const e of ['.env*', '*.p8', '*.pem', '*.jks', '*.keystore', 'google-services.json']) expect({ e, has: lines.includes(e) }).toEqual({ e, has: true });
  });
});

describe('privacy-security-R4 unknown tokens', () => {
  it('privacy-security-R4 an unknown {{token}} in a template file throws naming the token', () => {
    const dir = tmp('r4t-');
    fs.writeFileSync(path.join(dir, 'a.txt'), 'hello {{name}} and {{bogusToken}}');
    expect(() => createApp({ name: 'Sample App', templateDir: dir })).toThrow(/bogusToken/);
  });
});

describe('UXR1 flag values', () => {
  it('UXR1 a flag value starting with "--" is rejected, names the flag, writes 0 files', () => {
    const cwd = tmp('uxr1-');
    for (const [flag, other] of [[FLAG_OUT, FLAG_LIB], [FLAG_LIB, FLAG_OUT]] as const) {
      const r = spawnSync(process.execPath, [BIN, 'Sample App', flag, other], { cwd, encoding: 'utf8', timeout: 30000 });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain(flag);
      expect(fs.readdirSync(cwd)).toEqual([]);
    }
  });
});
