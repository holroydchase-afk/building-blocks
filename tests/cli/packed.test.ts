// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CLI-15 (the packed tarball under node_modules runs init and add, no TypeScript executed)
// (docs/product/SPEC-COPY-IN-CLI.md). Written first (red) by qa-tdd, M1.1: cli/ does not exist yet.
// PK-1 / PK-3 expectations for cli/ and the bin names live in tests/packaging.test.ts.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { entries, makeApp, ROOT, run, tmp, tree } from './helpers';

let installed: string | undefined;
/** `npm pack` for real, then extract under <tmp>/node_modules/@holroyd/building-blocks, the place `npx github:` puts it. */
const install = (): string => {
  if (installed) return installed;
  const base = tmp('cli-packed-');
  const dest = path.join(base, 'pack');
  fs.mkdirSync(dest);
  const p = spawnSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', dest], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  expect({ status: p.status, err: p.status === 0 ? '' : p.stderr.slice(0, 300) }).toEqual({ status: 0, err: '' });
  const file = path.join(dest, (JSON.parse(p.stdout) as { filename: string }[])[0]!.filename);
  const target = path.join(base, 'node_modules', '@holroyd', 'building-blocks');
  fs.mkdirSync(target, { recursive: true });
  const x = spawnSync('tar', ['-xzf', file, '-C', target, '--strip-components=1'], { encoding: 'utf8' });
  expect(x.status).toBe(0);
  installed = target;
  return target;
};

describe('CLI-15 the packed tarball works from under node_modules', () => {
  it('CLI-15 the tarball holds cli/bin.mjs and cli/index.mjs and the extracted path is under node_modules', () => {
    const pkg = install();
    expect(pkg).toContain(`${path.sep}node_modules${path.sep}`);
    expect(fs.existsSync(path.join(pkg, 'cli', 'bin.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(pkg, 'cli', 'index.mjs'))).toBe(true);
  });
  it('CLI-15 init then add Badge exit 0 from the packed copy (no TypeScript is executed), and write what the repo copy writes', () => {
    const pkg = install();
    const bin = path.join(pkg, 'cli', 'bin.mjs');
    const app = makeApp();
    const a = run(['init'], app, { bin });
    expect(a.status).toBe(0);
    const b = run(['add', 'Badge'], app, { bin });
    expect(b.status).toBe(0);
    expect(a.out + b.out).not.toMatch(/ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING|ExperimentalWarning|\.tsx?:\d+/);
    const files = tree(path.join(app, 'src', 'building-blocks'));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(['native/kit.tsx', 'native/tokens.ts']));
    expect(files['native/kit.tsx']).toBe(fs.readFileSync(path.join(ROOT, 'src', 'native', 'kit.tsx'), 'utf8'));
  });
  it('CLI-15 the packed copy copies no tests, stories or fixtures (the tarball does not have them to copy)', () => {
    const pkg = install();
    const bin = path.join(pkg, 'cli', 'bin.mjs');
    const app = makeApp();
    run(['init'], app, { bin });
    expect(run(['add', 'DatePicker', 'Select'], app, { bin }).status).toBe(0);
    const files = Object.keys(tree(path.join(app, 'src', 'building-blocks')));
    expect(files.length).toBeGreaterThan(8);
    expect(files.filter((f) => /(__tests__|\.stories\.|\.test\.|\.spec\.|fixtures|__mocks__)/.test(f))).toEqual([]);
  });
  it('CLI-15 the packed `list` works and `create` runs the packed generator in-process (bare name)', () => {
    const pkg = install();
    const bin = path.join(pkg, 'cli', 'bin.mjs');
    const listed = run(['list'], tmp('cli-l-'), { bin });
    expect(listed.status).toBe(0);
    expect(listed.out).toMatch(/\bBadge\b/);
    const cwd = tmp('cli-c-');
    const out = path.join(cwd, 'out');
    const r = run(['My App', '--out-dir', out, '--no-lockfile'], cwd, { bin, timeout: 120000 });
    expect(r.status).toBe(0);
    expect(entries(out)).toContain('package.json');
  });
});
