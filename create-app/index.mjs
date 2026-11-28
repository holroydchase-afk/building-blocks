// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// create-app: copies the standard-stack Expo template into an empty folder (SPEC-CREATE-APP).
//   node create-app/index.mjs <target-dir> --name "Display Name" [--slug my-app] [--bundle-id com.example.myapp] [--supabase]
// Node built-ins only. Nothing is written until every input has been checked.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.join(HERE, 'template');
const TEMPLATE_SUPABASE = path.join(HERE, 'template-supabase');

/** Until the library is published, apps pull it from git at a commit. The owner part is a placeholder to replace. */
export const DEFAULT_BUILDING_BLOCKS_URL = 'git+https://github.com/example-org/building-blocks.git#REPLACE_WITH_COMMIT_SHA';
const SUPABASE_JS_VERSION = '^2.119.2';

const SLUG_RE = /^[a-z][a-z0-9-]*$/;
const BUNDLE_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
const URL_RE = /^git\+https:\/\/[^#\s]+#([0-9a-f]{40}|REPLACE_WITH_COMMIT_SHA)$/;
const RENAMED = { _gitignore: '.gitignore' };

export const USAGE = `Usage: node create-app/index.mjs <target-dir> --name "Display Name" [options]

Copies the standard-stack Expo app into <target-dir> (missing or empty).

Options:
  --name <text>                 Display name of the app (required)
  --slug <slug>                 Package and Expo slug: lowercase letters, digits, dashes (default: from the name)
  --bundle-id <com.example.app> iOS bundle id and Android package (default: com.example.<slug without dashes>)
  --supabase                    Add the optional Supabase client stub and RLS test folder
  --building-blocks-url <url>   git+https URL of the library, pinned to a 40-hex commit
  --help                        Show this help
`;

const toSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Checks every input and returns the resolved values; throws an Error that names the field. */
function resolveOptions(opts) {
  const name = typeof opts.name === 'string' ? opts.name.trim() : '';
  if (!name) throw new Error('Invalid name: give the app a display name.');
  if (name.includes('\n') || name.includes('\r')) throw new Error('Invalid name: use a single line.');
  const derivedSlug = opts.slug === undefined;
  const slug = derivedSlug ? toSlug(name) : opts.slug;
  if (typeof slug !== 'string' || !SLUG_RE.test(slug)) {
    const hint = derivedSlug ? ' (derived from the name; pass --slug)' : '';
    throw new Error(`Invalid slug "${slug}"${hint}: use lowercase letters, digits and dashes, starting with a letter.`);
  }
  const bundleId = opts.bundleId === undefined ? `com.example.${slug.replace(/-/g, '')}` : opts.bundleId;
  if (typeof bundleId !== 'string' || !BUNDLE_RE.test(bundleId)) {
    throw new Error(`Invalid bundleId "${bundleId}": use reverse-DNS segments such as com.example.app.`);
  }
  const buildingBlocksUrl = opts.buildingBlocksUrl === undefined ? DEFAULT_BUILDING_BLOCKS_URL : opts.buildingBlocksUrl;
  if (typeof buildingBlocksUrl !== 'string' || !URL_RE.test(buildingBlocksUrl)) {
    throw new Error('Invalid buildingBlocksUrl: use git+https://<host>/<repo>.git#<40-hex commit sha>.');
  }
  return { name, slug, bundleId, buildingBlocksUrl, supabase: opts.supabase === true };
}

/** The target must be missing or an empty real directory; anything else is refused untouched. */
function checkTarget(target) {
  let stat;
  try {
    stat = fs.lstatSync(target);
  } catch (e) {
    if (e?.code === 'ENOENT') return;
    throw e;
  }
  if (stat.isSymbolicLink()) throw new Error('Target is a symbolic link; give a real folder path.');
  if (!stat.isDirectory()) throw new Error('Target already exists and is a file.');
  if (fs.readdirSync(target).length > 0) throw new Error('Target folder is not empty; nothing was written.');
}

function listFiles(root, rel = '') {
  const out = [];
  for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const next = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(root, next));
    else out.push(next);
  }
  return out;
}

const finalPath = (rel) => rel.split('/').map((part) => RENAMED[part] ?? part).join('/');

/** Reads a template folder into { relative path: text }. */
function readTemplate(root, into) {
  for (const rel of listFiles(root)) into.set(finalPath(rel), fs.readFileSync(path.join(root, rel), 'utf8'));
}

const PLACEHOLDER_RE = /__APP_NAME__|\{\{APP_NAME\}\}|__APP_SLUG__|\{\{APP_SLUG\}\}|__BUNDLE_ID__|__BUILDING_BLOCKS_URL__/g;

/** Single pass: one regex over every placeholder, so placeholder text inside a value is never substituted again. */
function substitute(rel, text, values) {
  const name = rel.endsWith('.json') ? JSON.stringify(values.name).slice(1, -1) : values.name;
  const byToken = {
    __APP_NAME__: name,
    '{{APP_NAME}}': name,
    __APP_SLUG__: values.slug,
    '{{APP_SLUG}}': values.slug,
    __BUNDLE_ID__: values.bundleId,
    __BUILDING_BLOCKS_URL__: values.buildingBlocksUrl,
  };
  return text.replace(PLACEHOLDER_RE, (token) => byToken[token]);
}

function withSupabaseDependency(text) {
  const pkg = JSON.parse(text);
  pkg.dependencies = { ...pkg.dependencies, '@supabase/supabase-js': SUPABASE_JS_VERSION };
  pkg.dependencies = Object.fromEntries(Object.entries(pkg.dependencies).sort(([a], [b]) => (a < b ? -1 : 1)));
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

/**
 * Writes the app into opts.target. Returns the written paths, relative to the target, "/"-separated, sorted.
 * opts: { target, name, slug?, bundleId?, supabase?, buildingBlocksUrl? }
 */
export function createApp(opts) {
  const values = resolveOptions(opts);
  if (typeof opts.target !== 'string' || !opts.target) throw new Error('Invalid target: give a folder path.');
  const target = path.resolve(opts.target);
  checkTarget(target);

  const files = new Map();
  readTemplate(TEMPLATE, files);
  if (values.supabase) readTemplate(TEMPLATE_SUPABASE, files);

  const out = new Map();
  for (const [rel, text] of files) out.set(rel, substitute(rel, text, values));
  if (values.supabase) out.set('package.json', withSupabaseDependency(out.get('package.json')));

  const written = [...out.keys()].sort();
  fs.mkdirSync(target, { recursive: true });
  for (const rel of written) {
    const file = path.join(target, ...rel.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, out.get(rel), { flag: 'wx' });
  }
  return written;
}

const VALUE_FLAGS = { '--name': 'name', '--slug': 'slug', '--bundle-id': 'bundleId', '--building-blocks-url': 'buildingBlocksUrl' };

/** Turns argv into createApp options, or { help: true }, or { error } with a message to print above the usage. */
export function parseArgs(argv) {
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--supabase') opts.supabase = true;
    else if (arg in VALUE_FLAGS) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) return { error: `Missing value for ${arg}.` };
      opts[VALUE_FLAGS[arg]] = value;
      i++;
    } else if (arg.startsWith('--')) return { error: `Unknown option ${arg}.` };
    else positional.push(arg);
  }
  if (positional.length !== 1) return { error: 'Give exactly one target folder.' };
  if (opts.name === undefined) return { error: 'Missing --name.' };
  return { opts: { ...opts, target: positional[0] } };
}

function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (parsed.error) {
    process.stderr.write(`${parsed.error}\n\n${USAGE}`);
    return 1;
  }
  try {
    const written = createApp(parsed.opts);
    const target = path.resolve(parsed.opts.target);
    const lines = [`Created ${parsed.opts.name.trim()} in ${target}`, '', ...written.map((p) => `  ${p}`), '', 'Next:', `  cd ${JSON.stringify(target)}`, '  npm install', '  npm test', ''];
    process.stdout.write(lines.join('\n'));
    return 0;
  } catch (e) {
    process.stderr.write(`Error: ${e instanceof Error ? e.message : String(e)}\n`);
    return 1;
  }
}

function isMain() {
  try {
    return fs.realpathSync(path.resolve(process.argv[1] ?? '')) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}
if (isMain()) process.exitCode = main(process.argv.slice(2));
