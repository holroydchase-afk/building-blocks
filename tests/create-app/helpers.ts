// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared helpers for the create-app tests (SPEC-CREATE-APP.md). Written first (red) by qa-tdd, M1.1.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createApp } from '../../src/create-app/createApp';

export const ROOT = path.join(__dirname, '..', '..');
/** The one bin (CL-10): `building-blocks`; the bare-name form makes an app, so tests pass the name first as before. */
export const BIN = path.join(ROOT, 'cli', 'bin.mjs');
export const TEMPLATE_DIR = path.join(ROOT, 'create-app', 'template');
/** Assumed CLI flags (the spec says "reads args" without naming them); change here only if M1.2 names them differently. */
export const FLAG_OUT = '--out-dir';
export const FLAG_LIB = '--lib-dependency';

export const SAMPLE = { name: 'Sample App' };
export const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as Record<string, Record<string, string>>;
export const rootPkg = () => readJson('package.json');

export type Files = Record<string, string>;
export const gen = (opts: Parameters<typeof createApp>[0] = SAMPLE): Files => createApp(opts).files;
export const sourceFiles = (f: Files) => Object.entries(f).filter(([p]) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(p));
export const tsFiles = (f: Files) => Object.entries(f).filter(([p]) => /\.(ts|tsx)$/.test(p));
export const workflows = (f: Files) => Object.entries(f).filter(([p]) => /^\.github\/workflows\/.+\.ya?ml$/.test(p));

/** Writes a files map to a new temp dir. */
export function writeTo(files: Files, dir: string) {
  for (const [p, c] of Object.entries(files)) {
    const full = path.join(dir, p);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, c);
  }
  return dir;
}
export const tmp = (prefix = 'ca-') => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

/** A project dir whose node_modules are symlinks to this repo's, plus @holroyd/building-blocks -> this repo (the `file:` install, without the network). */
export function linkNodeModules(dir: string) {
  const nm = path.join(dir, 'node_modules');
  fs.mkdirSync(nm, { recursive: true });
  for (const e of fs.readdirSync(path.join(ROOT, 'node_modules'))) {
    if (e === '.bin' || e === '@holroyd') continue;
    fs.symlinkSync(path.join(ROOT, 'node_modules', e), path.join(nm, e));
  }
  fs.mkdirSync(path.join(nm, '@holroyd'), { recursive: true });
  fs.symlinkSync(ROOT, path.join(nm, '@holroyd', 'building-blocks'));
}
