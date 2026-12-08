// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AN-1 (registry shape), AN-2 (registry command), AN-3 (lowercase and slug names), AN-4 (collisions), AN-17 (empty registry, CLI side)
// (docs/product/SPEC-AGENT-NATIVE-CLI.md). Written first (red) by qa-tdd, M1.1: cli/registry.mjs and the `registry` command do not exist yet.
import fs from 'fs';
import path from 'path';
import { entries, listNames, makeApp, pkgVersion, ROOT, run, SKIP, SRC, tmp, tree } from './helpers';
import { pkgBin, plantPkg, requireCommand, type Json } from './mcp-helpers';

const registry = (cwd: string, bin?: string): { status: number | null; stdout: string; stderr: string; json: Json } => {
  requireCommand('registry', bin);
  const r = run(['registry'], cwd, { bin });
  let json: Json = {};
  try { json = JSON.parse(r.stdout) as Json; } catch { /* AN-2 reports it */ }
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json };
};
type Comp = { name: string; slug: string; source: string; files: string[]; packages: string[]; docs: string | null };
const comps = (j: Json): Comp[] => (j.components ?? []) as Comp[];
const cwd = () => tmp('an-cwd-'); // a folder that is not an app: registry and list need none

describe('AN-1 every exported component has a registry entry', () => {
  it('AN-1 each entry has name, kebab slug, source, files, packages and docs; slugs are unique; names equal what `list` shows', () => {
    const list = run(['list'], cwd());
    const r = registry(cwd());
    const all = comps(r.json);
    expect(all.length).toBeGreaterThan(10);
    expect(all.map((c) => c.name).sort()).toEqual(listNames(list.out).sort());
    for (const c of all) {
      expect({ name: c.name, slugOk: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug ?? '') }).toEqual({ name: c.name, slugOk: true });
      expect({ name: c.name, sourceExists: fs.existsSync(path.join(SRC, c.source ?? '/nope')) }).toEqual({ name: c.name, sourceExists: true });
      expect(c.files.length).toBeGreaterThan(0);
      expect(c.files).toContain(c.source);
      expect({ name: c.name, bad: c.files.filter((f) => SKIP.test(f) || !fs.existsSync(path.join(SRC, f))) }).toEqual({ name: c.name, bad: [] });
      expect({ name: c.name, bad: c.packages.filter((p) => ['react', 'react-native', 'react/jsx-runtime'].includes(p)) }).toEqual({ name: c.name, bad: [] });
      const page = path.join(ROOT, 'docs', 'components', `${c.name}.md`);
      expect({ name: c.name, docs: c.docs }).toEqual({ name: c.name, docs: fs.existsSync(page) ? `docs/components/${c.name}.md` : null });
    }
    const slugs = all.map((c) => c.slug);
    expect(slugs.length).toBe(new Set(slugs).size);
  });
  it('AN-1 DatePicker has slug date-picker and its packages exclude react; Badge and Button share kit.tsx as their source', () => {
    const by = Object.fromEntries(comps(registry(cwd()).json).map((c) => [c.name, c]));
    expect(by.DatePicker?.slug).toBe('date-picker');
    expect(by.DatePicker?.packages).not.toContain('react');
    expect(by.DatePicker?.files.some((f) => f.endsWith('app-kit/dateMath.ts'))).toBe(true);
    expect(by.Badge?.source).toBe('native/kit.tsx');
    expect(by.Button?.source).toBe('native/kit.tsx');
  });
  it('AN-1 a run of capitals stays one word (FAQ -> faq) and a camel name splits at the capital (IconButton -> icon-button)', () => {
    const pkg = plantPkg({ files: { 'native/FAQ.tsx': 'export const FAQ = () => null;\n' }, indexAppend: "export { FAQ } from './FAQ';" });
    const by = Object.fromEntries(comps(registry(cwd(), pkgBin(pkg)).json).map((c) => [c.name, c]));
    expect(by.FAQ?.slug).toBe('faq');
    expect(by.IconButton?.slug).toBe('icon-button');
  });
});

describe('AN-2 `registry` prints JSON and nothing else', () => {
  it('AN-2 exit 0, stdout is one JSON document {version, components}, version equals package.json, count equals `list`, no stderr', () => {
    const list = run(['list'], cwd());
    const r = registry(cwd());
    expect(r.status).toBe(0);
    expect(r.stderr).toBe('');
    expect(() => JSON.parse(r.stdout)).not.toThrow();
    expect(r.json.version).toBe(pkgVersion());
    expect(r.json.version).toBe('0.2.0');
    expect(Array.isArray(r.json.components)).toBe(true);
    expect(comps(r.json).length).toBe(Number(/^(\d+) components$/m.exec(list.out)![1]));
  });
  it('AN-2 the new commands are in --help, and a one-letter typo of one is caught as a mistyped command, not made into an app (QA-R1)', () => {
    const help = run(['--help'], cwd());
    expect(help.out).toMatch(/\bregistry\b/);
    expect(help.out).toMatch(/\bmcp\b/);
    requireCommand('registry');
    const dir = cwd();
    const typo = run(['registr'], dir);
    expect(typo.status).toBe(1);
    expect(typo.out).toMatch(/Did you mean: registry/);
    expect(entries(dir)).toEqual([]);
  });
});

describe('AN-3 lowercase and slug names work like the exported name', () => {
  const added = (name: string, dir = 'src/building-blocks') => {
    const app = makeApp();
    expect(run(['init'], app).status).toBe(0);
    const r = run(['add', name], app);
    return { r, files: tree(path.join(app, dir)) };
  };
  it.each([['button', 'Button'], ['BUTTON', 'Button'], ['date-picker', 'DatePicker'], ['DATE-PICKER', 'DatePicker']])('AN-3 add %s writes exactly what add %s writes, exit 0', (given, exact) => {
    const a = added(given);
    const b = added(exact);
    expect({ given, status: a.r.status, out: a.r.status === 0 ? '' : a.r.out }).toEqual({ given, status: 0, out: '' });
    expect(b.r.status).toBe(0);
    expect(Object.keys(a.files).length).toBeGreaterThan(0);
    expect(a.files).toEqual(b.files);
  });
  it('AN-3 add Buton still exits 1 and suggests Button; add date_picker exits 1 with a suggestion (regression guard, green before the build)', () => {
    const app = makeApp();
    run(['init'], app);
    const typo = run(['add', 'Buton'], app);
    expect(typo.status).toBe(1);
    expect(typo.out).toMatch(/Did you mean: .*Button/);
    const under = run(['add', 'date_picker'], app);
    expect(under.status).toBe(1);
    expect(under.out).toMatch(/Did you mean: .*(DatePicker|date-picker)/);
    expect(Object.keys(tree(path.join(app, 'src', 'building-blocks'))).some((f) => /Button|DatePicker/.test(f) && !/foundation/.test(f))).toBe(false);
  });
});

describe('AN-4 two names that collide when lowered are refused, never guessed', () => {
  const planted = () => plantPkg({
    files: { 'native/chapA.tsx': 'export const Chap = () => null;\n', 'native/chapB.tsx': 'export const CHap = () => null;\n' },
    indexAppend: "export { Chap } from './chapA';\nexport { CHap } from './chapB';",
  });
  it.each(['chap', 'CHAP'])('AN-4 add %s exits 1 naming both Chap and CHap and writes 0 files', (given) => {
    const pkg = planted();
    const bin = pkgBin(pkg);
    const app = makeApp();
    expect(run(['init'], app, { bin }).status).toBe(0);
    const before = tree(app);
    const r = run(['add', given], app, { bin });
    expect(r.status).toBe(1);
    expect(r.out).not.toMatch(/Unknown component/); // a collision is not "unknown": it says which names clash
    expect(r.out).toMatch(/\bChap\b/);
    expect(r.out).toMatch(/\bCHap\b/);
    expect(tree(app)).toEqual(before);
  });
  it('AN-4 an exact name always wins: add Chap and add CHap each work and copy only their own file (regression guard, green before the build)', () => {
    const pkg = planted();
    const bin = pkgBin(pkg);
    const app = makeApp();
    run(['init'], app, { bin });
    expect(run(['add', 'Chap'], app, { bin }).status).toBe(0);
    const dir = path.join(app, 'src', 'building-blocks', 'native');
    expect(fs.existsSync(path.join(dir, 'chapA.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'chapB.tsx'))).toBe(false);
    expect(run(['add', 'CHap'], app, { bin }).status).toBe(0);
    expect(fs.existsSync(path.join(dir, 'chapB.tsx'))).toBe(true);
  });
});

describe('AN-17 an empty registry is an answer, not an error (CLI side)', () => {
  const empty = () => plantPkg({ indexReplace: 'export {};\n' });
  it('AN-17 `registry` prints {version, components: []} and exits 0', () => {
    const pkg = empty();
    const r = registry(cwd(), pkgBin(pkg));
    expect(r.status).toBe(0);
    expect(r.json.components).toEqual([]);
    expect(r.json.version).toBe(pkgVersion());
  });
  it('AN-17 `list` still exits 0 with 0 components, and add of any name exits 1, writing nothing (regression guard, green before the build)', () => {
    const pkg = empty();
    const bin = pkgBin(pkg);
    const list = run(['list'], cwd(), { bin });
    expect(list.status).toBe(0);
    expect(list.out).toMatch(/^0 components$/m);
    const app = makeApp();
    run(['init'], app, { bin });
    const before = tree(app);
    const r = run(['add', 'Button'], app, { bin });
    expect(r.status).toBe(1);
    expect(tree(app)).toEqual(before);
  });
});
