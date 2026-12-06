// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The copy-in commands (docs/product/SPEC-COPY-IN-CLI.md): init, add, list. The registry is derived from src/native/index.ts, so it
// cannot drift. Node only, offline, no prompts, nothing installed; writes only inside the app's chosen folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCreate } from './create.mjs';

const PKG_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(PKG_ROOT, 'src');
const CONFIG = 'building-blocks.json';
const SKIP = /(__tests__|\.stories\.|\.test\.|\.spec\.|fixtures|__mocks__)/;
const TWINS = ['web', 'native', 'ios', 'android'];
const EXTS = ['.ts', '.tsx'];
const FOUNDATION = ['native/tokens', 'native/tokensExtra', 'native/theme', 'native/preset', 'native/semantic', 'native/systemAccessibility', 'native/ThemeProvider', 'native/IconProvider', 'easy-view/index'];
const PROVIDED = new Set(['react', 'react-native', 'react/jsx-runtime']);
const CREATE_FLAGS = ['--out-dir', '--slug', '--lib-dependency', '--no-lockfile'];

const USAGE = `Usage: building-blocks <command> [options]

Commands:
  init                  copy the theme foundation into your Expo app and write building-blocks.json
  add <component...>    copy components (and what they need) into your app
  list                  list the components you can add
  create <name> [--out-dir <folder>] [--slug <slug>] [--lib-dependency <spec>] [--no-lockfile]
                        make a new app (a bare name works too: building-blocks "My App")

Options:
  --dir <folder>        where the source goes (default: src/building-blocks when src/ exists, else building-blocks)
  --dry-run             show what would be written, write nothing
  --overwrite           replace files that differ from the source (your edits are kept otherwise)
  --help                show this help

Examples:
  building-blocks init
  building-blocks add Button Field
  building-blocks add Select --dry-run

An app named init, add, list or create needs: building-blocks create <name>.`;

class Fail extends Error {}
const fail = (msg) => { throw new Fail(msg); };
const out = (s = '') => process.stdout.write(`${s}\n`);
const COMMANDS = ['init', 'add', 'list', 'create'];
const editDistance = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
/** The command a bare first argument was probably meant to be (1 edit, or 2 for names of 4+ letters). */
const mistypedCommand = (name) => COMMANDS.find((c) => { const d = editDistance(name.toLowerCase(), c); return d <= 1 || (d <= 2 && name.length >= 4); });
const classify = (name) => (/^use[A-Z]/.test(name) ? 'hook' : /^[A-Z][A-Za-z0-9]*$/.test(name) && !/^[A-Z0-9_]+$/.test(name) ? 'component' : /^[A-Z0-9_]+$/.test(name) ? 'constant' : 'token');
const posix = (p) => p.split(path.sep).join('/');

// ---- source tree --------------------------------------------------------------------------------------------------------------

const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

/** Resolves a path or specifier base to a source file: exact, .ts, .tsx, /index.ts, /index.tsx. */
function resolveFile(base) {
  for (const c of [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => path.join(base, `index${e}`))]) if (isFile(c)) return c;
  return undefined;
}

/** Import and export-from specifiers of a source text. */
function specifiers(text) {
  const re = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  const found = [];
  let m;
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  while ((m = re.exec(code))) found.push(m[1] ?? m[2] ?? m[3] ?? m[4]);
  return found;
}

const pkgOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);

/** name -> source file (relative to src), read from the export lines of src/native/index.ts. Types are not components. */
function readRegistry() {
  const index = path.join(SRC, 'native', 'index.ts');
  const text = isFile(index) ? fs.readFileSync(index, 'utf8') : '';
  const names = new Map();
  for (const m of text.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const file = resolveFile(path.resolve(path.dirname(index), m[2]));
    if (!file) continue;
    const rel = posix(path.relative(SRC, file));
    for (const part of m[1].replace(/\/\/[^\n]*/g, '').split(',')) {
      const item = part.trim();
      if (!item || /^type\s/.test(item)) continue;
      names.set(item.split(/\s+as\s+/).pop().trim(), rel);
    }
  }
  return names;
}

/** Everything the entry files need: relative imports followed transitively, platform twins, never tests/stories/fixtures/mocks. */
function closure(entries) {
  const files = new Set();
  const packages = new Set();
  const selfImports = [];
  const queue = [...entries];
  const add = (rel) => { if (!SKIP.test(rel) && !files.has(rel)) { files.add(rel); queue.push(rel); } };
  while (queue.length) {
    const rel = queue.shift();
    const abs = path.join(SRC, rel);
    const ext = path.extname(rel);
    const stem = rel.slice(0, -ext.length);
    for (const t of TWINS) for (const e of EXTS) if (isFile(path.join(SRC, `${stem}.${t}${e}`))) add(`${stem}.${t}${e}`);
    if (!files.has(rel)) files.add(rel);
    for (const spec of specifiers(fs.readFileSync(abs, 'utf8'))) {
      if (spec.startsWith('.')) {
        const target = resolveFile(path.resolve(path.dirname(abs), spec));
        if (target) {
          const rel2 = posix(path.relative(SRC, target));
          if (rel2 === '..' || rel2.startsWith('../') || path.isAbsolute(rel2)) fail(`${rel} imports ${spec}, which is outside the source folder; refusing to copy it. Nothing was written.`);
          add(rel2);
        }
        else if (!SKIP.test(spec)) fail(`${rel} imports ${spec}, which is not in the source; cannot copy a broken file.`);
      } else if (spec.startsWith('@holroyd/building-blocks')) {
        selfImports.push(rel);
      } else if (!spec.startsWith('node:') && !PROVIDED.has(spec)) {
        packages.add(pkgOf(spec));
      }
    }
  }
  if (selfImports.length) fail(`${[...new Set(selfImports)].join(', ')} imports @holroyd/building-blocks itself, so it cannot be copied on its own. Nothing was written.`);
  return { files: [...files].sort(), packages: [...packages].sort() };
}

// ---- the app --------------------------------------------------------------------------------------------------------------------

function readApp(cwd) {
  const file = path.join(cwd, 'package.json');
  if (!isFile(file)) fail('This folder is not an Expo app (no package.json). Run this from the folder that holds your app\'s package.json.');
  let pkg;
  try { pkg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { fail('package.json is not valid JSON, so this is not an Expo app I can read.'); }
  if (!pkg || !(pkg.dependencies?.expo || pkg.devDependencies?.expo)) fail('This is not an Expo app (no "expo" in package.json dependencies).');
}

/** Validates a folder name from --dir or the config: inside the app, not the app itself. Returns { rel, abs }. */
function resolveDir(cwd, dir) {
  if (typeof dir !== 'string' || dir.trim() === '') fail('The folder is empty. Give --dir a folder inside your app.');
  if (dir.includes('\0')) fail('The folder name has an invalid character; nothing was written.');
  const abs = path.resolve(cwd, dir);
  const rel = path.relative(cwd, abs);
  if (rel === '' || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) fail(`The folder "${dir}" must be a sub-folder of your app; nothing was written.`);
  return { rel: posix(rel), abs };
}

function readConfig(cwd) {
  const file = path.join(cwd, CONFIG);
  if (!isFile(file)) return undefined;
  try {
    const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (cfg && typeof cfg === 'object' && typeof cfg.dir === 'string') return cfg;
  } catch { /* falls through */ }
  return fail(`${CONFIG} is not valid (expected {"dir": "...", "version": "..."}). Fix the file or delete it and run init again.`);
}

/** Refuses a destination whose real location is outside the app (symlinks included). */
function assertInside(cwd, dest) {
  const realApp = fs.realpathSync(cwd);
  let probe = dest;
  for (;;) {
    try {
      fs.lstatSync(probe);
      break;
    } catch {
      const up = path.dirname(probe);
      if (up === probe) break;
      probe = up;
    }
  }
  let real;
  try { real = fs.realpathSync(probe); } catch { fail(`${posix(path.relative(cwd, probe))} is a symlink that points nowhere. Nothing was written.`); }
  if (real !== realApp && !real.startsWith(realApp + path.sep)) fail(`${posix(path.relative(cwd, dest))} would be written outside your app (a symlink points elsewhere). Nothing was written.`);
  try { if (fs.lstatSync(dest).isSymbolicLink()) fail(`${posix(path.relative(cwd, dest))} is a symlink; refusing to write through it.`); } catch (e) { if (e instanceof Fail) throw e; }
}

/** Plans, then (unless dryRun) writes the closure under target. Returns the counts. */
function copyFiles(cwd, target, files, { dryRun, overwrite }, notes = new Map()) {
  const plan = files.map((rel) => {
    const dest = path.join(target, ...rel.split('/'));
    assertInside(cwd, dest);
    const data = fs.readFileSync(path.join(SRC, rel));
    const exists = isFile(dest);
    const status = !exists ? 'new' : fs.readFileSync(dest).equals(data) ? 'identical' : overwrite ? 'replace' : 'kept';
    return { rel, dest, data, status };
  });
  const counts = { written: 0, identical: 0, kept: 0 };
  for (const p of plan) {
    if (p.status === 'identical') { counts.identical++; continue; }
    if (p.status === 'kept') {
      counts.kept++;
      out(`  kept (differs from the source, use --overwrite to replace): ${p.rel}${notes.has(p.rel) ? ` ${notes.get(p.rel)}` : ''}`);
      continue;
    }
    counts.written++;
    out(`  ${dryRun ? 'would write' : 'write'} ${p.rel}${p.status === 'replace' ? ' (replacing your copy)' : ''}${notes.has(p.rel) ? ` ${notes.get(p.rel)}` : ''}`);
    if (!dryRun) {
      fs.mkdirSync(path.dirname(p.dest), { recursive: true });
      assertInside(cwd, p.dest);
      // Write a new file and rename it over the old one, so a hard link to a file outside the app is replaced, never written through.
      const tmpFile = `${p.dest}.bb-tmp-${process.pid}`;
      try {
        fs.writeFileSync(tmpFile, p.data, { flag: 'wx' });
        fs.renameSync(tmpFile, p.dest);
      } finally {
        fs.rmSync(tmpFile, { force: true });
      }
    }
  }
  return counts;
}

const summary = (c, dryRun) => `${c.written} ${dryRun ? 'would be written' : 'written'}, ${c.identical} identical${c.kept ? `, ${c.kept} kept (edited)` : ''}`;
const installLine = (packages) => (packages.length ? `Install what the copied files import:\n  npx expo install ${packages.join(' ')}` : 'The copied files need no extra packages.');

// ---- commands -------------------------------------------------------------------------------------------------------------------

function cmdList() {
  const names = readRegistry();
  const docs = path.join(PKG_ROOT, 'docs', 'components');
  const all = [...names.keys()].sort((a, b) => a.localeCompare(b));
  const comps = all.filter((n) => classify(n) === 'component');
  const rest = all.filter((n) => classify(n) !== 'component');
  const line = (name) => `  ${isFile(path.join(docs, `${name}.md`)) ? name : `${name}  (no docs page)`}`;
  out('Components');
  for (const n of comps) out(line(n));
  out(`${comps.length} components`);
  out('');
  out('Hooks and tokens');
  for (const n of rest) out(line(n));
  out(`${rest.length} names`);
}

/** Import-path prefix and the lead-in line for the file the snippet goes in. */
const hasApp = (cwd) => fs.existsSync(path.join(cwd, 'app'));
const importLine = (name, spec) => `  import { ${name} } from ${`'${spec}'`};`;
const importBase = (cwd) => (fs.existsSync(path.join(cwd, 'app')) ? '../' : './');

function cmdInit(cwd, opts) {
  readApp(cwd);
  const existing = readConfig(cwd);
  const dir = opts.dir ?? existing?.dir ?? (fs.existsSync(path.join(cwd, 'src')) ? 'src/building-blocks' : 'building-blocks');
  const { rel, abs } = resolveDir(cwd, dir);
  const entries = FOUNDATION.map((f) => resolveFile(path.join(SRC, f))).filter(Boolean).map((f) => posix(path.relative(SRC, f)));
  const { files, packages } = closure(entries);
  const version = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;
  assertInside(cwd, path.join(cwd, CONFIG));
  out(`${opts.dryRun ? 'Would copy' : 'Copying'} the theme foundation into ${rel}/`);
  const counts = copyFiles(cwd, abs, files, opts);
  if (!opts.dryRun) fs.writeFileSync(path.join(cwd, CONFIG), `${JSON.stringify({ dir: rel, version }, null, 2)}\n`);
  out(summary(counts, opts.dryRun));
  out('');
  out(hasApp(cwd) ? 'Wrap your app once, in app/_layout.tsx (Expo Router; in App.tsx start the path with ./ instead):' : 'Wrap your app once, in your root file (App.tsx, or app/_layout.tsx with Expo Router, where the path starts with ../ instead):');
  out(importLine('ThemeProvider', `${importBase(cwd)}${rel}/native/ThemeProvider`));
  out('  <ThemeProvider>{/* your screens */}</ThemeProvider>');
  out('');
  out(installLine(packages));
  out('');
  out('Source is MIT, copyright Chase Holroyd; each file keeps its SPDX header.');
  out('Next: building-blocks add <component>');
}

function suggest(name, known) {
  const n = name.toLowerCase();
  return known
    .map((k) => ({ k, d: editDistance(n, k.toLowerCase()) - (k.toLowerCase().includes(n) || n.includes(k.toLowerCase()) ? 1 : 0) }))
    .filter((x) => x.d <= Math.max(2, Math.floor(n.length / 3)))
    .sort((x, y) => x.d - y.d || x.k.localeCompare(y.k))
    .slice(0, 3)
    .map((x) => x.k);
}

function cmdAdd(cwd, opts, names) {
  if (!names.length) fail(`Usage: building-blocks add <component...> [--dir <folder>] [--dry-run] [--overwrite]\nSee the components with: building-blocks list`);
  const config = readConfig(cwd);
  if (!config) fail(`No ${CONFIG} here: run init first (building-blocks init).`);
  const { rel, abs } = resolveDir(cwd, opts.dir ?? config.dir);
  const registry = readRegistry();
  const unknown = names.filter((n) => !registry.has(n));
  if (unknown.length) {
    const lines = unknown.map((n) => {
      const s = suggest(n, [...registry.keys()]);
      return `Unknown component "${n}".${s.length ? ` Did you mean: ${s.join(', ')}?` : ''}`;
    });
    fail(`${lines.join('\n')}\nSee the components with: building-blocks list`);
  }
  const entries = [...new Set(names.map((n) => registry.get(n)))];
  const { files, packages } = closure(entries);
  for (const n of names) {
    const kind = classify(n);
    if (kind !== 'component') out(`${n} is a ${kind}, not a component; copying the file that holds it.`);
  }
  const notes = new Map();
  for (const file of new Set(names.map((n) => registry.get(n)))) {
    const held = [...registry.values()].filter((f) => f === file).length;
    if (held > 1) {
      const mine = names.filter((n) => registry.get(n) === file);
      notes.set(file, `(${path.basename(file)} holds ${held} components, copying all; you asked for ${mine.join(' and ')})`);
    }
  }
  out(`${opts.dryRun ? 'Would copy' : 'Copying'} into ${rel}/`);
  const counts = copyFiles(cwd, abs, files, opts, notes);
  out(summary(counts, opts.dryRun));
  out('');
  out(hasApp(cwd) ? 'Import, written for app/_layout.tsx:' : 'Import, written for your root file (App.tsx):');
  for (const n of names) out(importLine(n, `${importBase(cwd)}${rel}/${registry.get(n).replace(/\.tsx?$/, '')}`));
  out('');
  out(installLine(packages));
}

// ---- entry ----------------------------------------------------------------------------------------------------------------------

function parse(args) {
  const opts = { dryRun: false, overwrite: false, dir: undefined, help: false };
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--overwrite') opts.overwrite = true;
    else if (a === '--dir' || a.startsWith('--dir=')) {
      const v = a === '--dir' ? args[++i] : a.slice(6);
      if (v === undefined || v.startsWith('--')) fail('--dir needs a folder.');
      opts.dir = v;
    } else if (a.startsWith('-')) fail(`Unknown option ${a}. Try: building-blocks --help`);
    else rest.push(a);
  }
  return { opts, rest };
}

/** Runs the CLI for the given arguments; returns the exit code. */
export async function main(args) {
  process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); throw e; });
  try {
    const [first] = args;
    if (first === undefined) { process.stderr.write(`${USAGE}\n`); return 1; }
    if (first === '--help' || first === '-h' || first === 'help') { out(USAGE); return 0; }
    if (first === 'create' || !['init', 'add', 'list'].includes(first)) {
      const forCreate = first === 'create' ? args.slice(1) : args;
      if (first !== 'create' && !first.startsWith('-')) {
        const near = mistypedCommand(first);
        if (near) fail(`"${first}" looks like a mistyped command. Did you mean: ${near}? To make an app with that name, run: building-blocks create ${first}\n\n${USAGE}`);
      }
      for (const a of forCreate) {
        const flag = a.split('=')[0];
        if (a.startsWith('-') && !CREATE_FLAGS.includes(flag) && a !== '--help' && a !== '-h') fail(`Unknown option ${a}. Try: building-blocks --help`);
      }
      return await runCreate(forCreate);
    }
    const { opts, rest } = parse(args.slice(1));
    if (opts.help) { out(USAGE); return 0; }
    const cwd = process.cwd();
    if (first === 'list') cmdList();
    else if (first === 'init') {
      if (rest.length) fail('init takes no names. Try: building-blocks --help');
      cmdInit(cwd, opts);
    } else cmdAdd(cwd, opts, rest);
    return 0;
  } catch (e) {
    process.stderr.write(`${e instanceof Fail ? e.message : `Something went wrong: ${e?.message ?? e}. Nothing more was done.`}\n`);
    return 1;
  }
}
