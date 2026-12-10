// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AN-18 (manifest schema), AN-19 (one name constant), AN-20 (drift, one test per consumer), AN-21 (the manifest is the only source)
// (docs/product/SPEC-AGENT-NATIVE-CLI.md, Chase's showcase plan step 3). Written first (red) by qa-tdd, M1.1.
// API named by the spec and assumed here: cli/registry.mjs exports buildManifest() and checkManifest(m) -> string[]; cli/brand.mjs exports PACKAGE_NAME.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { makeApp, pkgVersion, ROOT, run, tmp } from './helpers';
import { pkgBin, plantPkg, requireCommand, textOf, tool, type Json } from './mcp-helpers';

const CLI_DIR = path.join(ROOT, 'cli');
const cliFiles = (dir = CLI_DIR): string[] => (fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.(mjs|js|cjs|ts)$/.test(f)).map((f) => path.join(dir, f)) : []);
const text = (f: string) => fs.readFileSync(f, 'utf8');

/** Runs ESM code in a child node with cwd = pkg dir; the code prints one JSON value. Fails first when cli/registry.mjs is missing. */
function evalIn(pkg: string, body: string): Json {
  expect({ registry: fs.existsSync(path.join(pkg, 'cli', 'registry.mjs')), brand: fs.existsSync(path.join(pkg, 'cli', 'brand.mjs')) }).toEqual({ registry: true, brand: true });
  // The registry and brand paths arrive as argv (never spliced into the code); `body` is a literal written in this file.
  const code = `const reg = await import(process.argv[1]); const brand = await import(process.argv[2]);
    const out = await (async () => { ${body} })(); process.stdout.write(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code, pathToFileURL(path.join(pkg, 'cli', 'registry.mjs')).href, pathToFileURL(path.join(pkg, 'cli', 'brand.mjs')).href], { cwd: pkg, encoding: 'utf8', timeout: 30000 });
  expect({ status: r.status, stderr: r.stderr }).toEqual({ status: 0, stderr: '' });
  return JSON.parse(r.stdout) as Json;
}

describe('AN-18 the manifest schema', () => {
  it('AN-18 buildManifest() has manifestVersion 1, package = PACKAGE_NAME, the package version, and entries with exactly name, slug, summary, source, files, packages, docs and privacy (a label or null)', () => {
    const m = evalIn(ROOT, 'return { m: reg.buildManifest(), name: brand.PACKAGE_NAME };');
    expect(m.m.manifestVersion).toBe(1);
    expect(m.m.package).toBe(m.name);
    expect(m.m.version).toBe(pkgVersion());
    expect(m.m.components.length).toBeGreaterThan(10);
    for (const c of m.m.components as Json[]) {
      expect({ name: c.name, keys: Object.keys(c).sort() }).toEqual({ name: c.name, keys: ['docs', 'files', 'name', 'packages', 'privacy', 'slug', 'source', 'summary'] });
      expect({ name: c.name, privacy: c.privacy === null || typeof c.privacy === 'object' }).toEqual({ name: c.name, privacy: true });
    }
  });
  it('AN-18 the `registry` command prints the same schema: manifestVersion 1 (a number), package, privacy (a label or null) on every entry', () => {
    requireCommand('registry');
    const r = run(['registry'], tmp('an-cwd-'));
    const j = JSON.parse(r.stdout) as Json;
    expect(j.manifestVersion).toBe(1);
    expect(typeof j.package).toBe('string');
    expect((j.components as Json[]).every((c) => 'privacy' in c)).toBe(true);
  });
  it('AN-18 checkManifest passes the manifest, rejects a malformed privacy value (PRV-1 validates it now) and leaves the manifest untouched', () => {
    const r = evalIn(ROOT, `
      const base = reg.buildManifest();
      const shapes = [{ audience: ['owner'], retention: { days: 30 } }, 'text', [1, 2], 5, { deep: { er: { still: true } } }];
      const results = shapes.map((p) => { const m = structuredClone(base); m.components[0].privacy = p; const before = JSON.stringify(m); const problems = reg.checkManifest(m); return { problems, untouched: JSON.stringify(m) === before }; });
      return { plain: reg.checkManifest(structuredClone(base)), results };`);
    expect(r.plain).toEqual([]);
    expect((r.results as Json[]).map((x) => (x.problems as string[]).length > 0)).toEqual([true, true, true, true, true]);
    expect((r.results as Json[]).every((x) => x.untouched)).toBe(true);
  });
  it('AN-18 checkManifest reports a missing slug, a duplicate slug and manifestVersion 2, each as at least one problem', () => {
    const r = evalIn(ROOT, `
      const base = reg.buildManifest();
      const noSlug = structuredClone(base); delete noSlug.components[0].slug;
      const dup = structuredClone(base); dup.components[1].slug = dup.components[0].slug;
      const v2 = structuredClone(base); v2.manifestVersion = 2;
      return { noSlug: reg.checkManifest(noSlug).length, dup: reg.checkManifest(dup).length, v2: reg.checkManifest(v2).length };`);
    expect(r.noSlug).toBeGreaterThan(0);
    expect(r.dup).toBeGreaterThan(0);
    expect(r.v2).toBeGreaterThan(0);
  });
});

describe('AN-19 the package name lives in one constant', () => {
  it('AN-19 cli/brand.mjs exports PACKAGE_NAME equal to the name in package.json', () => {
    const f = path.join(CLI_DIR, 'brand.mjs');
    expect(fs.existsSync(f)).toBe(true);
    expect(text(f)).toMatch(/export\s+const\s+PACKAGE_NAME\s*=/);
    const pkg = JSON.parse(text(path.join(ROOT, 'package.json'))) as { name: string };
    const name = evalIn(ROOT, 'return brand.PACKAGE_NAME;');
    expect(name).toBe(pkg.name);
  });
  it('AN-19 no other file in cli/ contains the string @holroyd, so a rename is one edit', () => {
    const others = cliFiles().filter((f) => path.basename(f) !== 'brand.mjs');
    expect(others.length).toBeGreaterThan(0);
    expect(others.filter((f) => text(f).includes('@holroyd')).map((f) => path.relative(ROOT, f))).toEqual([]);
    expect(fs.existsSync(path.join(CLI_DIR, 'brand.mjs'))).toBe(true);
  });
  it('AN-19 editing only brand.mjs in a temp copy changes the registry package field and the self-import refusal message', () => {
    const pkg = plantPkg({
      files: { 'native/Selfy.tsx': "import { Txt } from '@acme/blocks/native';\nexport const Selfy = () => Txt;\n" },
      indexAppend: "export { Selfy } from './Selfy';",
    });
    const brand = path.join(pkg, 'cli', 'brand.mjs');
    expect(fs.existsSync(brand)).toBe(true);
    const before = text(brand);
    fs.writeFileSync(brand, before.replace(/@holroyd\/building-blocks/g, '@acme/blocks'));
    expect(text(brand)).not.toBe(before);
    const bin = pkgBin(pkg);
    requireCommand('registry', bin);
    const reg = JSON.parse(run(['registry'], tmp('an-cwd-'), { bin }).stdout) as Json;
    expect(reg.package).toBe('@acme/blocks');
    const app = makeApp();
    expect(run(['init'], app, { bin }).status).toBe(0);
    const r = run(['add', 'Selfy'], app, { bin });
    expect(r.status).toBe(1);
    expect(r.out).toContain('@acme/blocks');
    expect(r.out).not.toContain('@holroyd');
  });
});

describe('AN-20 every consumer equals the manifest (one test each)', () => {
  const manifest = (): Json => evalIn(ROOT, 'return reg.buildManifest();');
  it('AN-20 llms.txt: the names in its Components section equal the manifest entries that have docs', () => {
    const m = manifest();
    const llms = text(path.join(ROOT, 'llms.txt'));
    const section = /^## Components\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(llms)?.[1] ?? '';
    const listed = [...section.matchAll(/^- \[([^\]]+)\]\(/gm)].map((x) => x[1]!).sort();
    const expected = (m.components as Json[]).filter((c) => c.docs !== null).map((c) => c.name as string).sort();
    expect(listed.length).toBeGreaterThan(10);
    expect(listed).toEqual(expected);
  });
  it('AN-20 the registry command: its output equals buildManifest()', () => {
    const m = manifest();
    requireCommand('registry');
    const r = run(['registry'], tmp('an-cwd-'));
    expect(JSON.parse(r.stdout)).toEqual(m);
  });
  it('AN-20 MCP list_components: every manifest name and slug appears and the count line equals the manifest count', async () => {
    const m = manifest();
    const r = await tool(makeApp(), 'list_components', {});
    expect(r.isError).not.toBe(true);
    const t = textOf(r);
    const comps = m.components as Json[];
    expect(comps.filter((c) => !new RegExp(`\\b${c.name}\\b`).test(t) || !t.includes(c.slug as string)).map((c) => c.name)).toEqual([]);
    expect(t).toMatch(new RegExp(`\\b${comps.length} components\\b`));
  });
  it('AN-20 drift tests ignore privacy: a manifest whose entries carry no privacy (null) still equals itself through checkManifest and the same docs-filter', () => {
    const r = evalIn(ROOT, `const m = reg.buildManifest(); m.components.forEach((c, i) => { c.privacy = null; }); return { problems: reg.checkManifest(m), names: m.components.map((c) => c.name) };`);
    expect(r.problems).toEqual([]);
    expect((r.names as string[]).length).toBeGreaterThan(10);
  });
  it('AN-20 scripts/gen-llms.mjs reads the manifest (imports cli/registry.mjs) and does not parse index.ts itself', () => {
    const src = text(path.join(ROOT, 'scripts', 'gen-llms.mjs'));
    expect(src).toMatch(/cli\/registry\.mjs/);
    expect(src).not.toMatch(/native\/index|index\.ts/);
  });
});

describe('AN-21 the manifest is the only source', () => {
  it('AN-21 no cli file except registry.mjs reads native/index.ts or defines the closure walker', () => {
    const others = cliFiles().filter((f) => path.basename(f) !== 'registry.mjs');
    expect(fs.existsSync(path.join(CLI_DIR, 'registry.mjs'))).toBe(true);
    expect(others.filter((f) => /index\.ts|function\s+closure\b|function\s+readRegistry\b/.test(text(f))).map((f) => path.relative(ROOT, f))).toEqual([]);
  });
  it('AN-21 the file that answers tools/call imports ./registry.mjs', () => {
    const mcp = cliFiles().filter((f) => /tools\/call/.test(text(f)));
    expect(mcp.length).toBeGreaterThan(0);
    expect(mcp.filter((f) => !/from\s+['"]\.\/registry\.mjs['"]/.test(text(f))).map((f) => path.relative(ROOT, f))).toEqual([]);
  });
  it('AN-21 with extra planted exports, the CLI registry and the MCP list_components agree on the same list', async () => {
    const pkg = plantPkg({
      files: { 'native/chapA.tsx': 'export const Chap = () => null;\n', 'native/FAQ.tsx': 'export const FAQ = () => null;\n' },
      indexAppend: "export { Chap } from './chapA';\nexport { FAQ } from './FAQ';",
    });
    const bin = pkgBin(pkg);
    requireCommand('registry', bin);
    const reg = JSON.parse(run(['registry'], tmp('an-cwd-'), { bin }).stdout) as Json;
    const names = (reg.components as Json[]).map((c) => c.name as string);
    expect(names).toEqual(expect.arrayContaining(['Chap', 'FAQ']));
    const r = await tool(makeApp(), 'list_components', {}, { bin });
    const t = textOf(r);
    expect(names.filter((n) => !new RegExp(`\\b${n}\\b`).test(t))).toEqual([]);
    expect(t).toMatch(new RegExp(`\\b${names.length} components\\b`));
  });
});
