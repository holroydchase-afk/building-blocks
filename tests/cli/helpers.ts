// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared helpers for tests/cli (docs/product/SPEC-COPY-IN-CLI.md). Written first (red) by qa-tdd, M1.1.
// Assumptions the spec leaves open (change here only, if M1.2 names them differently):
//  - the CLI finds the source to copy relative to its own location (cli/bin.mjs -> ../src), so a "temp copy of src" is a
//    temp copy of the package (package.json + cli + src) run from there; no env var or flag is needed;
//  - `list` prints one component name per line, the name being the first word of the line, plus a "<n> components" line;
//  - `list` needs no init and no Expo app; `add` and `init` write under the current directory (the app).
import { spawnSync, type SpawnSyncReturns } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

export const ROOT = path.join(__dirname, '..', '..');
export const CLI = path.join(ROOT, 'cli', 'bin.mjs');
export const SRC = path.join(ROOT, 'src');

const made: string[] = [];
export const tmp = (prefix = 'cli-'): string => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(d);
  return d;
};
afterAll(() => {
  for (const d of made) fs.rmSync(d, { recursive: true, force: true });
});

/** A fake minimal Expo app at <tmp>/a/b/app (two parents, so "../../etc" has a known, checkable place). */
export function makeApp(opts: { src?: boolean; expo?: boolean } = {}): string {
  const { src = true, expo = true } = opts;
  const base = tmp('cli-app-');
  const app = path.join(base, 'a', 'b', 'app');
  fs.mkdirSync(app, { recursive: true });
  const deps: Record<string, string> = { react: '19.3.0', 'react-native': '0.88.0' };
  if (expo) deps.expo = '~58.0.19';
  fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'fake-app', version: '1.0.0', main: 'index.js', dependencies: deps }, null, 2));
  fs.writeFileSync(path.join(app, 'app.json'), JSON.stringify({ expo: { name: 'fake', slug: 'fake' } }));
  if (src) fs.mkdirSync(path.join(app, 'src'));
  return app;
}

/** Copy of the package (package.json, cli, src) in a temp dir, so tests can plant files in "src" without touching the repo. */
export function makePkg(): string {
  const dir = tmp('cli-pkg-');
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(dir, 'package.json'));
  if (fs.existsSync(path.join(ROOT, 'cli'))) fs.cpSync(path.join(ROOT, 'cli'), path.join(dir, 'cli'), { recursive: true });
  fs.cpSync(SRC, path.join(dir, 'src'), { recursive: true });
  return dir;
}

export type Run = SpawnSyncReturns<string> & { out: string };
/** Runs `node <bin> ...args` in cwd. Fails first, with a clear message, when the CLI file does not exist (the red reason). */
export function run(args: string[], cwd: string, opts: { bin?: string; env?: NodeJS.ProcessEnv; timeout?: number } = {}): Run {
  const bin = opts.bin ?? CLI;
  expect({ binExists: fs.existsSync(bin), bin: path.relative(ROOT, bin) }).toEqual({ binExists: true, bin: path.relative(ROOT, bin) });
  const r = spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', timeout: opts.timeout ?? 60000, env: opts.env ?? process.env, input: '' });
  expect(r.error).toBeUndefined();
  expect(r.stderr).not.toMatch(/Cannot find module|ERR_UNKNOWN_FILE_EXTENSION|ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING/);
  return Object.assign(r, { out: `${r.stdout}\n${r.stderr}` });
}

/** Every file under dir (relative posix path -> content), symlinks not followed. Empty when dir is missing. */
export function tree(dir: string): Record<string, string> {
  if (!fs.existsSync(dir)) return {};
  const out: Record<string, string> = {};
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(dir, p).split(path.sep).join('/')] = e.isSymbolicLink() ? `->${fs.readlinkSync(p)}` : fs.readFileSync(p, 'utf8');
    }
  };
  walk(dir);
  return out;
}
export const hash = (dir: string): string => {
  const h = crypto.createHash('sha256');
  const t = tree(dir);
  for (const k of Object.keys(t).sort()) h.update(k).update('\0').update(t[k]!).update('\0');
  return h.digest('hex');
};
/** Directories (also empty ones) and files, so a stray mkdir shows up. */
export const entries = (dir: string): string[] =>
  fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]).map((e) => e.split(path.sep).join('/')).sort() : [];

export const readCfg = (app: string): { dir: string; version: string } => JSON.parse(fs.readFileSync(path.join(app, 'building-blocks.json'), 'utf8')) as { dir: string; version: string };
export const pkgVersion = (): string => (JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string }).version;

/** Component names from `list` output: the indented lines of the "Components" section (first word). Group headers, count lines and the "Hooks and tokens" section drop out. */
export const listNames = (out: string): string[] => {
  const names: string[] = [];
  let inComponents = false;
  for (const line of out.split('\n')) {
    if (/^\S/.test(line)) { inComponents = line.trim() === 'Components'; continue; }
    if (!inComponents) continue;
    const w = line.trim().split(/\s+/)[0] ?? '';
    if (/^[A-Za-z_$][\w$]*$/.test(w)) names.push(w);
  }
  return names;
};

/** Specifiers of import/export-from statements in a source text. */
export const specifiers = (text: string): string[] => {
  const re = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  const found: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) found.push((m[1] ?? m[2] ?? m[3] ?? m[4])!);
  return found;
};
export const pkgOf = (spec: string): string => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]!);
export const BUILTIN = new Set(['react', 'react-native', 'react/jsx-runtime']);

/** Resolves a relative specifier from file `from` inside root; returns the resolved relative path or undefined. */
export function resolveRel(root: string, from: string, spec: string): string | undefined {
  const base = path.resolve(path.dirname(path.join(root, from)), spec);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.json`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return path.relative(root, c);
  }
  return undefined;
}

export const SKIP = /(__tests__|\.stories\.|\.test\.|\.spec\.|fixtures|__mocks__)/;
