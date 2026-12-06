// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Writes docs/design/PEER-MAP.json: for each exported TypeScript subpath, the sorted package names its static imports reach.
//   node scripts/gen-peer-map.mjs [--check]
// Follows relative imports and re-exports from each entry file (and its .web/.native/.ios/.android twins). Lazy `require()` and `import()`
// calls are not followed, and `import type` / `export type` statements are erased, so neither counts. --check writes nothing and exits 1 on drift.
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs/design/PEER-MAP.json');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const EXT = ['.ts', '.tsx'];
const TWINS = ['', '.web', '.native', '.ios', '.android'];
const builtins = new Set(builtinModules);

const entryOf = (v) => (typeof v === 'string' ? v : v.default ?? v.types);
const exists = (f) => fs.existsSync(f) && fs.statSync(f).isFile();

/** Files that a relative specifier may mean: the file itself or its index, plus platform twins. */
function resolveRel(from, spec) {
  const base = path.resolve(path.dirname(from), spec);
  const out = new Set();
  const tryStem = (stem) => {
    for (const t of TWINS) for (const e of EXT) if (exists(stem + t + e)) out.add(stem + t + e);
  };
  if (exists(base) && EXT.includes(path.extname(base))) {
    out.add(base);
    const stem = base.slice(0, -path.extname(base).length);
    for (const t of TWINS.slice(1)) for (const e of EXT) if (exists(stem + t + e)) out.add(stem + t + e);
  } else {
    tryStem(base);
    tryStem(path.join(base, 'index'));
  }
  return [...out];
}

const pkgName = (spec) => {
  const p = spec.split('/');
  return spec.startsWith('@') ? p.slice(0, 2).join('/') : p[0];
};

function staticSpecs(file) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const specs = [];
  for (const n of src.statements) {
    if (ts.isImportDeclaration(n) && n.moduleSpecifier && !n.importClause?.isTypeOnly) specs.push(n.moduleSpecifier.text);
    else if (ts.isExportDeclaration(n) && n.moduleSpecifier && !n.isTypeOnly) specs.push(n.moduleSpecifier.text);
  }
  return specs;
}

function externalsOf(entry) {
  const seen = new Set();
  const ext = new Set();
  const walk = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const s of staticSpecs(f)) {
      if (s.startsWith('.')) resolveRel(f, s).forEach(walk);
      else if (s.startsWith('node:') || builtins.has(s)) continue;
      else if (pkgName(s) === pkg.name) continue;
      else ext.add(pkgName(s));
    }
  };
  walk(entry);
  return [...ext].sort();
}

function build() {
  const subpaths = {};
  for (const [key, val] of Object.entries(pkg.exports)) {
    const target = entryOf(val);
    if (typeof target !== 'string' || !EXT.includes(path.extname(target))) continue;
    subpaths[key] = externalsOf(path.join(ROOT, target));
  }
  return { subpaths };
}

const text = JSON.stringify(build(), null, 2) + '\n';
if (process.argv.includes('--check')) {
  const have = exists(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== text) {
    console.error('docs/design/PEER-MAP.json is out of date. Run: node scripts/gen-peer-map.mjs');
    process.exit(1);
  }
  console.log('PEER-MAP.json is current');
} else {
  fs.writeFileSync(OUT, text);
  console.log('wrote docs/design/PEER-MAP.json');
}
