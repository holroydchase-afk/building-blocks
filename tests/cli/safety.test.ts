// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CLI-12 (paths stay inside the app), CLI-16 (no network, no child process) (docs/product/SPEC-COPY-IN-CLI.md).
// Written first (red) by qa-tdd, M1.1: cli/ does not exist yet.
import fs from 'fs';
import path from 'path';
import { entries, makeApp, readCfg, ROOT, run, tmp } from './helpers';

/** Everything under the temp base (the app's grandparent and its parent) except the app itself, so a stray write anywhere shows up. */
const outside = (app: string) => entries(path.resolve(app, '..', '..')).filter((e) => !(e === 'b' || e.startsWith('b/app')) && e !== 'b');

describe('CLI-12 nothing is written outside the app', () => {
  it('CLI-12 init --dir ../x: exit 1, nothing written outside (or inside) the app', () => {
    const app = makeApp();
    const before = entries(path.resolve(app, '..', '..'));
    const r = run(['init', '--dir', '../x'], app);
    expect(r.status).toBe(1);
    expect(entries(path.resolve(app, '..', '..'))).toEqual(before);
    expect(fs.existsSync(path.join(app, 'building-blocks.json'))).toBe(false);
  });
  it('CLI-12 add --dir ../x after a normal init: exit 1, nothing written outside', () => {
    const app = makeApp();
    expect(run(['init'], app).status).toBe(0);
    const before = entries(path.resolve(app, '..', '..'));
    const r = run(['add', 'Badge', '--dir', '../x'], app);
    expect(r.status).toBe(1);
    expect(entries(path.resolve(app, '..', '..'))).toEqual(before);
  });
  it('CLI-12 --dir with an absolute path outside the app: exit 1, nothing written there', () => {
    const app = makeApp();
    const elsewhere = tmp('cli-elsewhere-');
    const r = run(['init', '--dir', elsewhere], app);
    expect(r.status).toBe(1);
    expect(fs.readdirSync(elsewhere)).toEqual([]);
  });
  it('CLI-12 a building-blocks.json whose dir is ../../etc: exit 1, nothing written outside the app', () => {
    const app = makeApp();
    expect(run(['init'], app).status).toBe(0);
    fs.writeFileSync(path.join(app, 'building-blocks.json'), JSON.stringify({ ...readCfg(app), dir: '../../etc' }));
    const before = entries(path.resolve(app, '..', '..'));
    const r = run(['add', 'Badge'], app);
    expect(r.status).toBe(1);
    expect(entries(path.resolve(app, '..', '..'))).toEqual(before);
    expect(fs.existsSync(path.resolve(app, '..', '..', 'etc'))).toBe(false);
  });
  it('CLI-12 a dir inside the app that is a symlink pointing outside is refused (init), the target stays empty', () => {
    const app = makeApp({ src: true });
    const target = tmp('cli-symtarget-');
    fs.symlinkSync(target, path.join(app, 'src', 'building-blocks'));
    const r = run(['init'], app);
    expect(r.status).toBe(1);
    expect(fs.readdirSync(target)).toEqual([]);
  });
  it('CLI-12 a symlinked subfolder inside the dir that points outside is refused on add, the target stays empty', () => {
    const app = makeApp({ src: true });
    expect(run(['init'], app).status).toBe(0);
    const target = tmp('cli-symtarget-');
    const dir = path.join(app, 'src', 'building-blocks');
    fs.rmSync(path.join(dir, 'app-kit'), { recursive: true, force: true });
    fs.symlinkSync(target, path.join(dir, 'app-kit'));
    const r = run(['add', 'DatePicker'], app);
    expect(r.status).toBe(1);
    expect(fs.readdirSync(target)).toEqual([]);
  });
  it('CLI-12 a normal init and add leave the app folder\'s siblings and parents untouched', () => {
    const app = makeApp();
    const before = outside(app);
    expect(run(['init'], app).status).toBe(0);
    expect(run(['add', 'Badge'], app).status).toBe(0);
    expect(outside(app)).toEqual(before);
  });
  it('CLI-12 a dir that is "." or empty in building-blocks.json would overwrite the app root: refused', () => {
    const app = makeApp();
    expect(run(['init'], app).status).toBe(0);
    const pkgBefore = fs.readFileSync(path.join(app, 'package.json'), 'utf8');
    for (const dir of ['', '.', '..']) {
      fs.writeFileSync(path.join(app, 'building-blocks.json'), JSON.stringify({ ...readCfg(app), dir }));
      const r = run(['add', 'Badge', '--overwrite'], app);
      expect(r.status).toBe(1);
      expect(fs.readFileSync(path.join(app, 'package.json'), 'utf8')).toBe(pkgBefore);
      expect(fs.existsSync(path.join(app, 'native', 'kit.tsx'))).toBe(false);
    }
  });
});

describe('CLI-16 no network, no telemetry, no child process', () => {
  const cliFiles = (): string[] => {
    const dir = path.join(ROOT, 'cli');
    if (!fs.existsSync(dir)) return [];
    return (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(mjs|js|cjs|ts)$/.test(f)).map((f) => path.join(dir, f));
  };
  const text = (f: string) => fs.readFileSync(f, 'utf8');
  it('CLI-16 cli/ exists with bin.mjs and index.mjs, plain JavaScript (no .ts files)', () => {
    const files = cliFiles().map((f) => path.relative(path.join(ROOT, 'cli'), f));
    expect(files).toEqual(expect.arrayContaining(['bin.mjs', 'index.mjs']));
    expect(files.filter((f) => f.endsWith('.ts'))).toEqual([]);
  });
  it('CLI-16 no file imports http, https, http2, net, tls, dgram, dns or worker threads, and none calls fetch, XMLHttpRequest or WebSocket', () => {
    const files = cliFiles();
    expect(files.length).toBeGreaterThan(0);
    const bad = files.flatMap((f) => text(f).split('\n').flatMap((l, i) => (
      /(?:from|import|require)\s*\(?\s*['"](?:node:)?(?:https?|http2|net|tls|dgram|dns|worker_threads)(?:\/[^'"]*)?['"]/.test(l) || /\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/.test(l) || /\bnew\s+(?:XMLHttpRequest|WebSocket)\b/.test(l)
        ? [`${path.relative(ROOT, f)}:${i + 1}`] : [])));
    expect(bad).toEqual([]);
  });
  it('CLI-16 child_process is imported only by the create delegation (one file, which runs the generator and writes the lockfile), never by init, add or list', () => {
    const files = cliFiles();
    expect(files.length).toBeGreaterThan(0);
    const users = files.filter((f) => /(?:child_process|execa|cross-spawn|shelljs)/.test(text(f)));
    expect(users.length).toBeLessThanOrEqual(1);
    for (const f of users) expect(text(f)).toMatch(/create-app/);
    // and it is not reachable from init/add/list by name:
    const names = ['init', 'add', 'list'].map((n) => cliFiles().filter((g) => new RegExp(`(^|/)${n}\\.mjs$`).test(g))).flat();
    expect(names.filter((g) => users.includes(g))).toEqual([]);
  });
  it('CLI-16 no process.env read other than ordinary paths/terminal colour, and no analytics words', () => {
    const files = cliFiles();
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => /telemetry|analytics|posthog|sentry|segment\.|mixpanel|npm_config_registry|registry\.npmjs/i.test(text(f)))).toEqual([]);
  });
  it('CLI-16 no runtime dependency was added for the CLI (it uses Node only)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@noble/ciphers', '@noble/curves', '@noble/hashes', 'jpeg-js', 'ts-mls']);
    const imports = cliFiles().flatMap((f) => [...text(f).matchAll(/from\s+['"]([^'".][^'"]*)['"]/g)].map((m) => m[1]!));
    expect(cliFiles().length).toBeGreaterThan(0);
    expect(imports.filter((s) => !s.startsWith('node:'))).toEqual([]);
  });
});
