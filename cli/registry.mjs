// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one registry (docs/product/SPEC-AGENT-NATIVE-CLI.md): the per-component manifest, the export reader and the closure walker.
// The CLI, the MCP server and scripts/gen-llms.mjs all read buildManifest(); nothing else parses the export file.
// Node only, offline, no child process.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKAGE_NAME } from './brand.mjs';
import { validatePrivacy } from './privacy.mjs';

export const PKG_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SRC = path.join(PKG_ROOT, 'src');
export const MANIFEST_VERSION = 1;
const SKIP = /(__tests__|\.stories\.|\.test\.|\.spec\.|fixtures|__mocks__)/;
const TWINS = ['web', 'native', 'ios', 'android'];
const EXTS = ['.ts', '.tsx'];
const PROVIDED = new Set(['react', 'react-native', 'react/jsx-runtime']);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** A problem the person can fix; its message is shown as is. */
export class Fail extends Error {}
export const fail = (msg) => { throw new Fail(msg); };

export const posix = (p) => p.split(path.sep).join('/');
export const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

/**
 * hook, component, constant or token. A capitalized name is a component; an ALL-CAPS name is a constant, unless it has no underscore
 * and lives in a .tsx file (FAB, FAQ): constants live in plain .ts files.
 */
export const classify = (name, source = '') => (/^use[A-Z]/.test(name) ? 'hook'
  : /^[A-Z][A-Za-z0-9]*$/.test(name) && !/^[A-Z0-9_]+$/.test(name) ? 'component'
    : /^[A-Z][A-Z0-9]*$/.test(name) && source.endsWith('.tsx') ? 'component'
      : /^[A-Z0-9_]+$/.test(name) ? 'constant' : 'token');

export const docsPath = (name) => (isFile(path.join(PKG_ROOT, 'docs', 'components', `${name}.md`)) ? `docs/components/${name}.md` : null);

/** kebab-case: DatePicker -> date-picker, a run of capitals stays one word (FAQ -> faq, FAQList -> faq-list). */
export const slugOf = (name) => name
  .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
  .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
  .replace(/[^A-Za-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .toLowerCase();

export const editDistance = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};

// ---- source tree --------------------------------------------------------------------------------------------------------------

/** Resolves a path or specifier base to a source file: exact, .ts, .tsx, /index.ts, /index.tsx. */
export function resolveFile(base) {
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

/** name -> source file (relative to src), read from the export lines of the native layer's entry file. Types are not components. */
export function readRegistry() {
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

/**
 * Everything the entry files need: relative imports followed transitively, platform twins, never tests/stories/fixtures/mocks.
 * Returns { files, packages, selfImports, errors }; errors are the fatal problems in the order they were met (see closureOrFail).
 */
export function closure(entries) {
  const files = new Set();
  const packages = new Set();
  const selfImports = [];
  const errors = [];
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
          if (rel2 === '..' || rel2.startsWith('../') || path.isAbsolute(rel2)) errors.push(`${rel} imports ${spec}, which is outside the source folder; refusing to copy it. Nothing was written.`);
          else add(rel2);
        } else if (!SKIP.test(spec)) errors.push(`${rel} imports ${spec}, which is not in the source; cannot copy a broken file.`);
      } else if (spec.startsWith(PACKAGE_NAME)) {
        selfImports.push(rel);
      } else if (!spec.startsWith('node:') && !PROVIDED.has(spec)) {
        packages.add(pkgOf(spec));
      }
    }
  }
  return { files: [...files].sort(), packages: [...packages].sort(), selfImports: [...new Set(selfImports)], errors };
}

/** The closure for copying: any problem is a refusal (same messages as before the manifest existed). */
export function closureOrFail(entries) {
  const c = closure(entries);
  if (c.errors.length) fail(c.errors[0]);
  if (c.selfImports.length) fail(`${c.selfImports.join(', ')} imports ${PACKAGE_NAME} itself, so it cannot be copied on its own. Nothing was written.`);
  return c;
}

// ---- names ----------------------------------------------------------------------------------------------------------------------

/**
 * Matches a given name against known names: exact, then case-insensitive, then slug (button, date-picker, DATE-PICKER).
 * Returns { name } or { collision: [names] } (two names that clash after lowering are refused, never guessed) or { unknown, suggestions }.
 */
export function resolveName(given, known) {
  if (known.includes(given)) return { name: given };
  const low = String(given).toLowerCase();
  const hits = known.filter((k) => k.toLowerCase() === low || slugOf(k) === low);
  if (hits.length === 1) return { name: hits[0] };
  if (hits.length > 1) return { collision: hits.sort() };
  return { unknown: given, suggestions: suggest(given, known) };
}

export function suggest(name, known) {
  const n = name.toLowerCase();
  return known
    .map((k) => ({ k, d: editDistance(n, k.toLowerCase()) - (k.toLowerCase().includes(n) || n.includes(k.toLowerCase()) ? 1 : 0) }))
    .filter((x) => x.d <= Math.max(2, Math.floor(n.length / 3)))
    .sort((x, y) => x.d - y.d || x.k.localeCompare(y.k))
    .slice(0, 3)
    .map((x) => x.k);
}

/** The refusal text for a resolveName result that is not a match. */
export function describeMiss(r) {
  if (r.collision) return `"${r.collision.join('" and "')}" are different names that match when case is ignored; use the exact name. Nothing was written.`;
  return `Unknown component "${r.unknown}".${r.suggestions.length ? ` Did you mean: ${r.suggestions.join(', ')}?` : ''}`;
}

// ---- the manifest ---------------------------------------------------------------------------------------------------------------

/** First sentence of a docs page's "What it is for" paragraph ('' when there is none). */
export function docSummary(text) {
  const m = text.match(/## What it is for\n+([\s\S]*?)(?:\n\s*\n|\n## |$)/);
  const para = (m ? m[1] : '').replace(/\s+/g, ' ').trim();
  return para.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? para;
}

/** Declared privacy labels by component name, read from cli/privacy-labels.json. Fails closed: a missing or corrupt file, a non-object `labels` or an invalid label throws (a label that vanishes must never read as "touches no data"). */
export function readPrivacyLabels() {
  const file = path.join(PKG_ROOT, 'cli', 'privacy-labels.json');
  let parsed;
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Fail(`cli/privacy-labels.json is missing or not valid JSON (${e.code ?? e.name}); refusing to continue without privacy labels.`); }
  const labels = parsed?.labels;
  if (labels === null || typeof labels !== 'object' || Array.isArray(labels)) throw new Fail('cli/privacy-labels.json has no "labels" object.');
  for (const [name, label] of Object.entries(labels)) {
    const problems = validatePrivacy(label);
    if (problems.length) throw new Fail(`Invalid privacy label for ${name}: ${problems.join('; ')}`);
  }
  return labels;
}

/** The manifest: {manifestVersion, package, version, components: [{name, slug, summary, source, files, packages, docs, privacy}]}. */
export function buildManifest() {
  const version = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;
  const labels = readPrivacyLabels();
  const components = [...readRegistry().entries()]
    .filter(([name, source]) => classify(name, source) === 'component')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, source]) => {
      const c = closure([source]);
      const docs = docsPath(name);
      const summary = (docs ? docSummary(fs.readFileSync(path.join(PKG_ROOT, docs), 'utf8')) : '') || `${name} (no docs summary yet).`;
      return { name, slug: slugOf(name), summary, source, files: c.files, packages: c.packages, docs, privacy: Object.hasOwn(labels, name) ? labels[name] : null };
    });
  return { manifestVersion: MANIFEST_VERSION, package: PACKAGE_NAME, version, components };
}

/** Every exported name with its kind (component, hook, constant, token), cheap: no files are read beyond the entry file. */
export function namedExports() {
  return [...readRegistry().entries()].map(([name, source]) => ({ name, slug: slugOf(name), source, kind: classify(name, source) })).sort((a, b) => a.name.localeCompare(b.name));
}

/** A manifest-shaped entry for any exported name (hooks and tokens included), computed on demand. */
export function entryFor({ name, slug, source }) {
  const c = closure([source]);
  return { name, slug, source, files: c.files, packages: c.packages, docs: docsPath(name), privacy: null };
}

/** Problems with a manifest (empty when fine). A non-null `privacy` label is checked by validatePrivacy; null means no label. Also reports any label in cli/privacy-labels.json keyed to a name that is not a component of `m` (a misspelt or renamed component must not lose its label silently). */
export function checkManifest(m) {
  const problems = [];
  if (!m || typeof m !== 'object') return ['manifest is not an object'];
  if (m.manifestVersion !== MANIFEST_VERSION) problems.push(`manifestVersion ${JSON.stringify(m.manifestVersion)} is not supported (expected ${MANIFEST_VERSION})`);
  if (typeof m.package !== 'string' || !m.package) problems.push('package is missing');
  if (typeof m.version !== 'string' || !m.version) problems.push('version is missing');
  if (!Array.isArray(m.components)) return [...problems, 'components is not a list'];
  try {
    const names = new Set(m.components.map((c) => c && c.name));
    for (const name of Object.keys(readPrivacyLabels())) if (!names.has(name)) problems.push(`cli/privacy-labels.json has a label for ${name}, which is not a component in the manifest`);
  } catch (e) { problems.push(e.message); }
  const seen = new Map();
  m.components.forEach((c, i) => {
    const label = c && typeof c.name === 'string' ? c.name : `components[${i}]`;
    if (!c || typeof c !== 'object') { problems.push(`${label} is not an object`); return; }
    if (typeof c.name !== 'string' || !c.name) problems.push(`${label}: name is missing`);
    if (typeof c.slug !== 'string' || !SLUG.test(c.slug)) problems.push(`${label}: slug is missing or not kebab-case`);
    else if (seen.has(c.slug)) problems.push(`${label}: slug "${c.slug}" is already used by ${seen.get(c.slug)}`);
    else seen.set(c.slug, label);
    if (typeof c.source !== 'string' || !c.source) problems.push(`${label}: source is missing`);
    if (!Array.isArray(c.files) || c.files.length === 0) problems.push(`${label}: files is missing or empty`);
    if (!Array.isArray(c.packages)) problems.push(`${label}: packages is not a list`);
    if (c.docs !== null && typeof c.docs !== 'string') problems.push(`${label}: docs must be a path or null`);
    if (c.privacy !== undefined && c.privacy !== null) for (const p of validatePrivacy(c.privacy)) problems.push(`${label}: ${p}`);
  });
  return problems;
}
