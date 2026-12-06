// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// `building-blocks create <name> ...` makes a new app: the generator (src/create-app/createApp.ts) runs in this process.
// Node refuses to run TypeScript from inside node_modules, which is where `npx github:...` puts this package, so the loader below
// strips the types itself when Node refuses. Needs Node 22.18 or newer. No prompts.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE_DIR = path.join(PKG_ROOT, 'create-app', 'template');
export const CREATE_USAGE = 'Usage: building-blocks create <name> [--out-dir <dir>] [--slug <slug>] [--lib-dependency <spec>] [--no-lockfile]';
const FLAGS = { '--out-dir': 'outDir', '--slug': 'slug', '--lib-dependency': 'libDependency' };

// Import the generator directly (a clone, or a Node that strips types); when Node refuses, strip its types ourselves and import that.
async function loadGenerator() {
  const src = new URL('../src/create-app/createApp.ts', import.meta.url);
  try {
    return await import(src.href);
  } catch (e) {
    if (e?.code !== 'ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING' && e?.code !== 'ERR_UNKNOWN_FILE_EXTENSION') throw e;
    const emit = process.emitWarning;
    process.emitWarning = () => {}; // stripTypeScriptTypes prints an ExperimentalWarning that only confuses a first run
    try {
      const js = stripTypeScriptTypes(fs.readFileSync(src, 'utf8')).replaceAll('import.meta.url', JSON.stringify(src.href));
      return await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
    } finally {
      process.emitWarning = emit;
    }
  }
}

const fail = (msg) => { process.stderr.write(`${msg}\n`); return 1; };

/** Runs create for the arguments after the command name and returns the exit code. */
export async function runCreate(args) {
  const opts = {};
  let name;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') { process.stdout.write(`${CREATE_USAGE}\n`); return 0; }
    if (a === '--no-lockfile') { opts.noLockfile = true; continue; }
    if (a in FLAGS) {
      const v = args[++i];
      if (v === undefined || v.startsWith('--')) return fail(`Missing value for ${a}. ${CREATE_USAGE}`);
      opts[FLAGS[a]] = v;
    } else if (a.startsWith('--')) return fail(`Unknown option ${a}. ${CREATE_USAGE}`);
    else if (name === undefined) name = a;
    else return fail(`Unexpected argument ${JSON.stringify(a)}. ${CREATE_USAGE}`);
  }
  if (name === undefined) return fail(`Missing the app name. ${CREATE_USAGE}`);
  try {
    const { createApp, writeApp } = await loadGenerator();
    const { noLockfile, ...appOpts } = opts;
    const result = createApp({ name, ...appOpts, templateDir: TEMPLATE_DIR });
    const slug = result.files['app.json'] ? JSON.parse(result.files['app.json']).expo.slug : '';
    const outDir = path.resolve(opts.outDir ?? slug);
    writeApp(result, outDir);
    if (!noLockfile) {
      // A lockfile makes the generated CI's `npm ci` reproducible. Failure (offline) is a warning, never fatal.
      const r = spawnSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: outDir, encoding: 'utf8', shell: process.platform === 'win32' });
      if (r.status !== 0) process.stderr.write(`Warning: could not write package-lock.json (${(r.stderr || '').split('\n').find((l) => l.trim()) ?? 'npm failed'}). Run "npm install" and commit the lockfile before pushing; CI uses "npm ci".\n`);
    }
    process.stdout.write(`Created ${name} in ${outDir}\n\nNext steps:\n  cd ${JSON.stringify(outDir)}\n  npm install\n  npx expo start\nThen scan the code with Expo Go on your phone.\n`);
    return 0;
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
}
