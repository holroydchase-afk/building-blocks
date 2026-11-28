// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared helpers for the create-app tests (SPEC-CREATE-APP). Generated apps live in temp dirs only.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createRequire } from 'node:module';

export const REPO = path.resolve(__dirname, '..', '..');
export const CREATE_APP_ENTRY = path.join(REPO, 'create-app', 'index.mjs');
export const PLACEHOLDER_REF = 'REPLACE_WITH_COMMIT_SHA';

export type CreateAppOpts = {
  target: string;
  name: string;
  slug?: string;
  bundleId?: string;
  supabase?: boolean;
  buildingBlocksUrl?: string;
};
export type CreateApp = (opts: CreateAppOpts) => Promise<string[]> | string[];

// Node 22.12+ can require() an ES module; jest cannot load .mjs without vm-modules, so go through the real Node require.
const nodeRequire = createRequire(__filename);

/** Loads create-app/index.mjs at call time, so a missing module fails each test with "Cannot find module". */
export async function loadCreateApp(): Promise<CreateApp> {
  const mod = nodeRequire(CREATE_APP_ENTRY) as { createApp?: CreateApp };
  if (typeof mod.createApp !== 'function') throw new Error('create-app/index.mjs does not export createApp');
  return mod.createApp;
}

const made: string[] = [];
export function tmpDir(prefix = 'create-app-'): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(d);
  return d;
}
export function cleanTmp(): void {
  for (const d of made.splice(0)) fs.rmSync(d, { recursive: true, force: true });
}

export async function generate(opts: Partial<CreateAppOpts> = {}): Promise<{ dir: string; written: string[] }> {
  const createApp = await loadCreateApp();
  const dir = path.join(tmpDir(), 'app');
  const written = await createApp({ target: dir, name: 'Sample Notes', ...opts });
  return { dir, written };
}

// Generated trees are cached per variant, so the template tests share one generation.
const cache = new Map<string, Promise<{ dir: string; written: string[] }>>();
export function generated(variant: 'default' | 'supabase') {
  let p = cache.get(variant);
  if (!p) {
    p = generate({ supabase: variant === 'supabase' });
    cache.set(variant, p);
  }
  return p;
}

export function walk(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out.sort();
}
export const read = (dir: string, rel: string) => fs.readFileSync(path.join(dir, rel), 'utf8');
export const readJson = (dir: string, rel: string) => JSON.parse(read(dir, rel));
export const exists = (dir: string, rel: string) => fs.existsSync(path.join(dir, rel));

export function allTextFiles(dir: string): { rel: string; text: string }[] {
  return walk(dir).map((rel) => ({ rel, text: read(dir, rel) }));
}
export function sources(dir: string) {
  return allTextFiles(dir).filter((f) => /\.(ts|tsx)$/.test(f.rel));
}

/** Runs fn and returns what it threw; fails the test if it did not throw. Load the module first, outside this call. */
export async function failure(fn: () => unknown): Promise<Error> {
  try {
    await fn();
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
  throw new Error('expected createApp to throw, but it returned');
}

export function snapshotDir(dir: string): Record<string, string> {
  return Object.fromEntries(walk(dir).map((rel) => [rel, fs.readFileSync(path.join(dir, rel)).toString('base64')]));
}

/** Compiles one generated .ts file to CommonJS and runs it (used for src/env.ts; it must import nothing but itself). */
export function loadGeneratedTs(dir: string, rel: string): Record<string, unknown> {
  const ts = require('typescript') as typeof import('typescript');
  const out = ts.transpileModule(read(dir, rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const mod = { exports: {} as Record<string, unknown> };
  new Function('module', 'exports', 'require', out.outputText)(mod, mod.exports, (id: string) => {
    throw new Error(`src/env.ts must not import anything (it imported ${id})`);
  });
  return mod.exports;
}
