// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// createApp (docs/product/SPEC-CREATE-APP.md): the new-app generator. Pure: reads the template folder, replaces the
// {{name}}, {{slug}} and {{libDependency}} tokens, returns the files. No network, clock or randomness.
// Kept to syntax Node can run with type stripping, because create-app/bin/create-app.mjs imports this file directly.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface CreateAppOptions { name: string; slug?: string; outDir?: string; libDependency?: string; templateDir?: string }
export interface CreateAppResult { files: Record<string, string> }

/** The library version this generator ships with (single source: this repo's package.json). */
const LIB_VERSION = (JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json'), 'utf8')) as { version: string }).version;
/** New apps pin the library to the tag of the version that generated them, never the moving main branch. */
export const DEFAULT_LIB_DEPENDENCY = `github:holroydchase-afk/building-blocks#v${LIB_VERSION}`;
const NAME_OK = /^[\p{L}\p{N}][\p{L}\p{N} .-]*$/u;
const SLUG_OK = /^[a-z][a-z0-9-]*$/;

/** "Sample App" -> "sample-app"; a leading digit gets an "app-" prefix so the slug always starts with a letter. */
function slugFrom(name: string): string {
  const s = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return /^[a-z]/.test(s) ? s : `app-${s}`.replace(/-+$/, '');
}

function walk(dir: string, base = ''): string[] {
  return fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]));
}

function unknownToken(k: string, rel: string): string {
  throw new Error(`Unknown token {{${k}}} in template file ${rel}. Known tokens: name, slug, libDependency.`);
}

/** Validates every option first and throws an error naming the bad one, so a bad call returns (and writes) nothing. */
export function createApp(opts: CreateAppOptions): CreateAppResult {
  const name = typeof opts?.name === 'string' ? opts.name.trim() : '';
  if (!name) throw new Error('Bad option "name": give the app a name, for example "My App".');
  if (name.length > 60 || !NAME_OK.test(name)) throw new Error(`Bad option "name" (${JSON.stringify(name)}): use letters, digits, spaces, "." and "-" only, starting with a letter or digit, no slashes.`);
  const slug = opts.slug ?? slugFrom(name);
  if (!SLUG_OK.test(slug) || slug.endsWith('-') || slug.length > 50) throw new Error(`Bad option "slug" (${JSON.stringify(slug)}): lowercase letters, digits and "-" only, starting with a letter.`);
  const libDependency = opts.libDependency ?? DEFAULT_LIB_DEPENDENCY;
  if (!libDependency.trim() || /["\\\n\r]/.test(libDependency)) throw new Error('Bad option "libDependency": give a path, a version or a git spec.');

  const dir = opts.templateDir ?? (path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'create-app', 'template'));
  if (!dir || !fs.existsSync(dir)) throw new Error('The create-app template folder was not found. Pass templateDir.');
  const tokens: Record<string, string> = { name, slug, libDependency };
  const files: Record<string, string> = {};
  for (const rel of walk(dir)) {
    files[rel] = fs.readFileSync(path.join(dir, rel), 'utf8').replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k: string) => tokens[k] ?? unknownToken(k, rel));
  }
  return { files };
}

/** Writes the files into a new or empty folder. Refuses a folder that already holds anything and leaves it untouched. */
export function writeApp(result: CreateAppResult, outDir: string): void {
  if (Object.keys(result.files).length === 0) throw new Error('Nothing to write: the file list is empty.');
  if (fs.existsSync(outDir) && (!fs.statSync(outDir).isDirectory() || fs.readdirSync(outDir).length > 0)) {
    throw new Error(`The folder ${outDir} already exists and is not empty. Pick a new folder; nothing was changed.`);
  }
  for (const [rel, content] of Object.entries(result.files)) {
    const full = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
    if (rel.endsWith('.sh')) fs.chmodSync(full, 0o755); // shell scripts keep their executable bit (files are plain strings)
  }
}
