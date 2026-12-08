// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The copy-in commands (docs/product/SPEC-COPY-IN-CLI.md, SPEC-AGENT-NATIVE-CLI.md): init, add, list, registry, mcp. The registry itself
// lives in registry.mjs, so it cannot drift. Node only, offline, no prompts, nothing installed; writes only inside the app's chosen folder.
import fs from 'node:fs';
import path from 'node:path';
import { runCreate } from './create.mjs';
import { runMcp } from './mcp.mjs';
import { buildManifest, classify, closureOrFail, describeMiss, editDistance, Fail, fail, isFile, posix, readRegistry, resolveFile, resolveName, SRC, PKG_ROOT } from './registry.mjs';

const CONFIG = 'building-blocks.json';
const FOUNDATION = ['native/tokens', 'native/tokensExtra', 'native/theme', 'native/preset', 'native/semantic', 'native/systemAccessibility', 'native/ThemeProvider', 'native/IconProvider', 'easy-view/index'];
const CREATE_FLAGS = ['--out-dir', '--slug', '--lib-dependency', '--no-lockfile'];

const USAGE = `Usage: building-blocks <command> [options]

Commands:
  init                  copy the theme foundation into your Expo app and write building-blocks.json
  add <component...>    copy components (and what they need) into your app
  list                  list the components you can add
  registry              print the component manifest as JSON (names, slugs, summaries, files, packages, docs)
  mcp                   run the MCP server on stdio for an agent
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
  building-blocks add date-picker      (names are not case-sensitive; slugs work too)
  building-blocks add Select --dry-run
  building-blocks registry
  building-blocks mcp

An app named init, add, list, registry, mcp or create needs: building-blocks create <name>.`;

const print = (s = '') => process.stdout.write(`${s}\n`);
const COMMANDS = ['init', 'add', 'list', 'registry', 'mcp', 'create'];
/** The command a bare first argument was probably meant to be (1 edit, or 2 for names of 4+ letters). */
const mistypedCommand = (name) => COMMANDS.find((c) => { const d = editDistance(name.toLowerCase(), c); return d <= 1 || (d <= 2 && name.length >= 4); });

// ---- the app --------------------------------------------------------------------------------------------------------------------

function readApp(cwd, agent = false) {
  const file = path.join(cwd, 'package.json');
  if (!isFile(file)) {
    if (agent) fail(`building-blocks mcp is running in ${cwd}, which has no package.json. Start the server from the app's root (the folder that holds package.json); the server cannot change its own folder, so fix the client's MCP config.`);
    fail('This folder is not an Expo app (no package.json). Run this from the folder that holds your app\'s package.json.');
  }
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

/** The agent chooses `dir`, so it may not point at folders other tools trust: hidden folders (.git, .github, .claude, .husky) and node_modules. */
function assertAgentDir(rel) {
  const bad = rel.split('/').find((seg) => seg.startsWith('.') || seg === 'node_modules');
  if (bad !== undefined) fail('That folder is not allowed: choose a plain folder inside the app (for example src/building-blocks), not a hidden folder or node_modules. Nothing was written.');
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
function copyFiles(cwd, target, files, { dryRun, overwrite }, notes, out) {
  const plan = files.map((rel) => {
    const dest = path.join(target, ...rel.split('/'));
    assertInside(cwd, dest);
    const data = fs.readFileSync(path.join(SRC, rel));
    try { if (fs.statSync(dest).isDirectory()) fail(`${posix(path.relative(cwd, dest))} is a folder where a file should go. Nothing was written.`); } catch (e) { if (e instanceof Fail) throw e; }
    const exists = isFile(dest);
    const status = !exists ? 'new' : fs.readFileSync(dest).equals(data) ? 'identical' : overwrite ? 'replace' : 'kept';
    return { rel, dest, data, status };
  });
  const counts = { written: 0, identical: 0, kept: 0, writtenFiles: [], keptFiles: [] };
  for (const p of plan) {
    if (p.status === 'identical') { counts.identical++; continue; }
    if (p.status === 'kept') {
      counts.kept++;
      counts.keptFiles.push(p.rel);
      out(`  kept (differs from the source, use --overwrite to replace): ${p.rel}${notes.has(p.rel) ? ` ${notes.get(p.rel)}` : ''}`);
      continue;
    }
    counts.written++;
    counts.writtenFiles.push(p.rel);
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

function cmdList(out = print) {
  const names = readRegistry();
  const docs = path.join(PKG_ROOT, 'docs', 'components');
  const all = [...names.keys()].sort((a, b) => a.localeCompare(b));
  const comps = all.filter((n) => classify(n, names.get(n)) === 'component');
  const rest = all.filter((n) => classify(n, names.get(n)) !== 'component');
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

function cmdInit(cwd, opts, out = print) {
  readApp(cwd);
  const existing = readConfig(cwd);
  const dir = opts.dir ?? existing?.dir ?? (fs.existsSync(path.join(cwd, 'src')) ? 'src/building-blocks' : 'building-blocks');
  const { rel, abs } = resolveDir(cwd, dir);
  const entries = FOUNDATION.map((f) => resolveFile(path.join(SRC, f))).filter(Boolean).map((f) => posix(path.relative(SRC, f)));
  const { files, packages } = closureOrFail(entries);
  const version = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;
  assertInside(cwd, path.join(cwd, CONFIG));
  out(`${opts.dryRun ? 'Would copy' : 'Copying'} the theme foundation into ${rel}/`);
  const counts = copyFiles(cwd, abs, files, opts, new Map(), out);
  if (!opts.dryRun) fs.writeFileSync(path.join(cwd, CONFIG), `${JSON.stringify({ dir: rel, version }, null, 2)}\n`);
  out(summary(counts, opts.dryRun));
  out('');
  if (opts.agent) {
    out(`Wrap your app once in ThemeProvider (import it from ${importBase(cwd)}${rel}/native/ThemeProvider): <ThemeProvider>{/* your screens */}</ThemeProvider>`);
    return { packages, counts };
  }
  out(hasApp(cwd) ? 'Wrap your app once, in app/_layout.tsx (Expo Router; in App.tsx start the path with ./ instead):' : 'Wrap your app once, in your root file (App.tsx, or app/_layout.tsx with Expo Router, where the path starts with ../ instead):');
  out(importLine('ThemeProvider', `${importBase(cwd)}${rel}/native/ThemeProvider`));
  out('  <ThemeProvider>{/* your screens */}</ThemeProvider>');
  out('');
  out(installLine(packages));
  out('');
  out('Source is MIT, copyright Chase Holroyd; each file keeps its SPDX header.');
  out('Next: building-blocks add <component>');
  return { packages, counts };
}

/** Resolves each given name (exact, case-insensitive, slug) to an exported name, or refuses with every miss listed. */
function resolveNames(registry, names) {
  const known = [...registry.keys()];
  const results = names.map((n) => resolveName(n, known));
  const misses = results.filter((r) => !r.name);
  if (misses.length) fail(`${misses.map(describeMiss).join('\n')}\nSee the components with: building-blocks list`);
  return [...new Set(results.map((r) => r.name))];
}

/** `config` replaces the one read from building-blocks.json (used when init has just run, or would have, in a dry run). */
function cmdAdd(cwd, opts, names, out = print, config = readConfig(cwd)) {
  if (!names.length) fail(`Usage: building-blocks add <component...> [--dir <folder>] [--dry-run] [--overwrite]\nSee the components with: building-blocks list`);
  if (!config) fail(`No ${CONFIG} here: run init first (building-blocks init).`);
  const { rel, abs } = resolveDir(cwd, opts.dir ?? config.dir);
  const registry = readRegistry();
  const exported = resolveNames(registry, names);
  const entries = [...new Set(exported.map((n) => registry.get(n)))];
  const { files, packages } = closureOrFail(entries);
  for (const n of exported) {
    const kind = classify(n, registry.get(n));
    if (kind !== 'component') out(`${n} is a ${kind}, not a component; copying the file that holds it.`);
  }
  const notes = new Map();
  for (const file of entries) {
    const held = [...registry.values()].filter((f) => f === file).length;
    if (held > 1) {
      const mine = exported.filter((n) => registry.get(n) === file);
      notes.set(file, `(${path.basename(file)} holds ${held} components, copying all; you asked for ${mine.join(' and ')})`);
    }
  }
  out(`${opts.dryRun ? 'Would copy' : 'Copying'} into ${rel}/`);
  const counts = copyFiles(cwd, abs, files, opts, notes, out);
  out(summary(counts, opts.dryRun));
  out('');
  const imports = exported.map((n) => importLine(n, `${importBase(cwd)}${rel}/${registry.get(n).replace(/\.tsx?$/, '')}`));
  if (opts.agent) return { packages, counts, imports: imports.map((l) => l.trim()) };
  out(hasApp(cwd) ? 'Import, written for app/_layout.tsx:' : 'Import, written for your root file (App.tsx):');
  for (const l of imports) out(l);
  out('');
  out(installLine(packages));
  return { packages, counts, imports: imports.map((l) => l.trim()) };
}

/**
 * The agent's add: like add, but when the app has no building-blocks.json it runs init first (same code, same safety: inside the
 * app only, never overwrites an edited file, never installs) and says so, so nobody has to run a second command.
 * Every check that can refuse runs before init writes anything.
 */
function addForAgent(cwd, { name, dir, dryRun = false }, out) {
  const opts = { dryRun, overwrite: false, dir, agent: true };
  const config = readConfig(cwd);
  if (!config) readApp(cwd, true);
  const registry = readRegistry();
  const exported = resolveNames(registry, [name]);
  const entries = [...new Set(exported.map((n) => registry.get(n)))];
  const { files, packages: need } = closureOrFail(entries);
  const target = resolveDir(cwd, dir ?? config?.dir ?? (fs.existsSync(path.join(cwd, 'src')) ? 'src/building-blocks' : 'building-blocks')).rel;
  assertAgentDir(target);
  // Every refusal runs before anything is written: a folder where a file should go stops the whole call.
  const foundation = config ? [] : closureOrFail(FOUNDATION.map((f) => resolveFile(path.join(SRC, f))).filter(Boolean).map((f) => posix(path.relative(SRC, f)))).files;
  for (const rel of new Set([...foundation, ...files])) {
    const dest = path.join(cwd, ...target.split('/'), ...rel.split('/'));
    assertInside(cwd, dest);
    try { if (fs.statSync(dest).isDirectory()) fail(`${posix(path.relative(cwd, dest))} is a folder where a file should go. Nothing was written.`); } catch (e) { if (e instanceof Fail) throw e; }
  }
  const packages = new Set(need);
  const written = [];
  const kept = [];
  let identical = 0;
  const tally = (c) => { written.push(...c.writtenFiles); kept.push(...c.keptFiles); identical += c.identical; };
  if (!config) {
    out(`${CONFIG} was missing, so init ran first (${dryRun ? 'dry run, ' : ''}it copies the theme foundation into ${target}/ and installs nothing).`);
    const init = cmdInit(cwd, { ...opts, dir: target }, out);
    init.packages.forEach((p) => packages.add(p));
    tally(init.counts);
    out('');
  }
  const add = cmdAdd(cwd, { ...opts, dir: target }, [name], out, { dir: target });
  tally(add.counts);
  const install = packages.size ? `npx expo install ${[...packages].sort().join(' ')}` : null;
  out('');
  out('Import where you use it:');
  for (const l of add.imports) out(`  ${l}`);
  out('');
  out(install ? `Install what the copied files import (one command, run it yourself):\n  ${install}` : 'The copied files need no extra packages.');
  return { initRan: !config, written, identical, kept, imports: add.imports, install };
}

function cmdRegistry() {
  process.stdout.write(`${JSON.stringify(buildManifest(), null, 2)}\n`);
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
    else if (a === '--json') opts.json = true;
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
    if (first === '--help' || first === '-h' || first === 'help') { print(USAGE); return 0; }
    if (first === 'create' || !['init', 'add', 'list', 'registry', 'mcp'].includes(first)) {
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
    if (opts.help) { print(USAGE); return 0; }
    const cwd = process.cwd();
    if (first === 'list') cmdList();
    else if (first === 'registry') {
      if (rest.length) fail('registry takes no names. Try: building-blocks --help');
      cmdRegistry();
    } else if (first === 'mcp') {
      if (rest.length) fail('mcp takes no names. Try: building-blocks --help');
      await runMcp({ cwd, addForAgent, interactive: process.stdin.isTTY === true });
    } else if (first === 'init') {
      if (rest.length) fail('init takes no names. Try: building-blocks --help');
      cmdInit(cwd, opts);
    } else cmdAdd(cwd, opts, rest);
    return 0;
  } catch (e) {
    process.stderr.write(`${e instanceof Fail ? e.message : `Something went wrong: ${e?.message ?? e}. Nothing more was done.`}\n`);
    return 1;
  }
}
