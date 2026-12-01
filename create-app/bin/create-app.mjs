#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// create-app <name> [--out-dir <dir>] [--slug <slug>] [--lib-dependency <spec>]
// Thin CLI over createApp (src/create-app/createApp.ts, run by Node's type stripping; Node 22.18 or newer). No prompts.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Node refuses to run TypeScript from inside node_modules, which is where `npx github:...` puts this package.
// So import the generator directly (a clone), and when Node refuses, strip its types ourselves and import that.
async function loadGenerator() {
  const src = new URL('../../src/create-app/createApp.ts', import.meta.url);
  try {
    return await import(src.href);
  } catch (e) {
    if (e?.code !== 'ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING') throw e;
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
const { createApp, writeApp } = await loadGenerator();

const USAGE = 'Usage: create-app <name> [--out-dir <dir>] [--slug <slug>] [--lib-dependency <spec>] [--no-lockfile]';
const fail = (msg) => { process.stderr.write(`${msg}\n`); process.exit(1); };

const flags = { '--out-dir': 'outDir', '--slug': 'slug', '--lib-dependency': 'libDependency' };
const opts = {};
let name;
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--help' || a === '-h') { process.stdout.write(`${USAGE}\n`); process.exit(0); }
  if (a === '--no-lockfile') { opts.noLockfile = true; continue; }
  if (a in flags) {
    const v = args[++i];
    if (v === undefined || v.startsWith('--')) fail(`Missing value for ${a}. ${USAGE}`);
    opts[flags[a]] = v;
  } else if (a.startsWith('--')) fail(`Unknown option ${a}. ${USAGE}`);
  else if (name === undefined) name = a;
  else fail(`Unexpected argument ${JSON.stringify(a)}. ${USAGE}`);
}
if (name === undefined) fail(`Missing the app name. ${USAGE}`);

const templateDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'template');
try {
  const { noLockfile, ...appOpts } = opts;
  const result = createApp({ name, ...appOpts, templateDir });
  const slug = result.files['app.json'] ? JSON.parse(result.files['app.json']).expo.slug : '';
  const outDir = path.resolve(opts.outDir ?? slug);
  writeApp(result, outDir);
  if (!noLockfile) {
    // A lockfile makes the generated CI's `npm ci` reproducible. Failure (offline) is a warning, never fatal.
    const r = spawnSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: outDir, encoding: 'utf8', shell: process.platform === 'win32' });
    if (r.status !== 0) process.stderr.write(`Warning: could not write package-lock.json (${(r.stderr || '').split('\n').find((l) => l.trim()) ?? 'npm failed'}). Run "npm install" and commit the lockfile before pushing; CI uses "npm ci".\n`);
  }
  process.stdout.write(`Created ${name} in ${outDir}\n\nNext steps:\n  cd ${JSON.stringify(outDir)}\n  npm install\n  npx expo start\nThen scan the code with Expo Go on your phone.\n`);
} catch (e) {
  fail(e instanceof Error ? e.message : String(e));
}
