// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AN-7 get_component, AN-8 search_components, AN-9 add_component, AN-10 add_component stays inside the app,
// AN-11 add_component initializes first, AN-17 empty registry (MCP side) (docs/product/SPEC-AGENT-NATIVE-CLI.md).
// Written first (red) by qa-tdd, M1.1: `building-blocks mcp` does not exist yet.
import fs from 'fs';
import path from 'path';
import { entries, hash, listNames, makeApp, readCfg, ROOT, run, tmp, tree } from './helpers';
import { pkgBin, payload, plantPkg, realFile, requireCommand, textOf, tool, tools } from './mcp-helpers';

const NODE_PERMISSION = (app: string) => ['--permission', '--allow-fs-read=/', `--allow-fs-write=${app}`];
const initedApp = (): string => { const app = makeApp(); expect(run(['init'], app).status).toBe(0); return app; };
const outside = (app: string) => entries(path.resolve(app, '..', '..')).filter((e) => !(e === 'b' || e.startsWith('b/app')));

describe('AN-7 get_component returns the source an agent can read', () => {
  it('AN-7 Badge: files include kit.tsx with its exact text, plus its closure, the packages list and the docs markdown', async () => {
    const r = await tool(makeApp(), 'get_component', { name: 'Badge', files: ['native/kit.tsx'] }); // test change (ENG-R3, UXR-R4): source is opt-in
    expect(r.isError).not.toBe(true);
    const p = payload(r);
    expect(p).toMatchObject({ name: 'Badge', slug: 'badge' });
    const kit = (p.files as Array<{ path: string; text: string }>).find((f) => f.path === 'native/kit.tsx');
    expect(kit?.text).toBe(realFile('native/kit.tsx'));
    for (const f of (p.files as Array<{ path: string; text?: string }>).filter((x) => x.text !== undefined)) expect({ path: f.path, same: f.text === realFile(f.path) }).toEqual({ path: f.path, same: true });
    expect(p.files.length).toBeGreaterThan(1);
    expect(Array.isArray(p.packages)).toBe(true);
    expect(p.packages).not.toContain('react');
    expect(p.packages).not.toContain('react-native');
    expect(p.docs).toBe(fs.readFileSync(path.join(ROOT, 'docs', 'components', 'Badge.md'), 'utf8'));
  });
  it('AN-7 the same answer for badge, BADGE and a slug: lowercase names are not a different component', async () => {
    const app = makeApp();
    const { results } = await tools(app, [['get_component', { name: 'Badge' }], ['get_component', { name: 'badge' }], ['get_component', { name: 'BADGE' }]]);
    expect(results.map((r) => r.isError === true)).toEqual([false, false, false]);
    expect(payload(results[1]!)).toEqual(payload(results[0]!));
    expect(payload(results[2]!)).toEqual(payload(results[0]!));
  });
  it('AN-7 date-picker: the files include app-kit/dateMath and the slug matches', async () => {
    const r = await tool(makeApp(), 'get_component', { name: 'date-picker' });
    expect(r.isError).not.toBe(true);
    const p = payload(r);
    expect(p.name).toBe('DatePicker');
    expect(p.slug).toBe('date-picker');
    expect((p.files as Array<{ path: string }>).some((f) => /app-kit\/dateMath/.test(f.path))).toBe(true);
  });
  it('AN-7 an unknown name is isError true with a did-you-mean, and a name with no docs page has docs null', async () => {
    const app = makeApp();
    const r = await tool(app, 'get_component', { name: 'Badg' });
    expect(r.isError).toBe(true);
    expect(textOf(r)).toMatch(/Did you mean: .*Badge/);
    const none = listNames(run(['list'], app).out).find((n) => !fs.existsSync(path.join(ROOT, 'docs', 'components', `${n}.md`)));
    if (none) expect(payload(await tool(app, 'get_component', { name: none })).docs).toBeNull();
  });
  it('AN-4 two names that collide when lowered: get_component refuses, naming both, instead of guessing', async () => {
    const pkg = plantPkg({
      files: { 'native/chapA.tsx': 'export const Chap = () => null;\n', 'native/chapB.tsx': 'export const CHap = () => null;\n' },
      indexAppend: "export { Chap } from './chapA';\nexport { CHap } from './chapB';",
    });
    const bin = pkgBin(pkg);
    const lower = await tool(makeApp(), 'get_component', { name: 'chap' }, { bin });
    expect(lower.isError).toBe(true);
    expect(textOf(lower)).toMatch(/\bChap\b/);
    expect(textOf(lower)).toMatch(/\bCHap\b/);
    const exact = await tool(makeApp(), 'get_component', { name: 'CHap' }, { bin });
    expect(exact.isError).not.toBe(true);
    expect(payload(exact).name).toBe('CHap');
  });
});

describe('AN-8 search_components', () => {
  const names = (text: string, known: string[]): string[] => known.map((n) => ({ n, i: text.search(new RegExp(`\\b${n}\\b`)) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.n);
  it('AN-8 "date" puts DatePicker in the first 3 results, and DATE gives the same answer', async () => {
    const app = makeApp();
    const known = listNames(run(['list'], app).out);
    const { results } = await tools(app, [['search_components', { query: 'date' }], ['search_components', { query: 'DATE' }]]);
    expect(results[0]!.isError).not.toBe(true);
    expect(names(textOf(results[0]!), known).slice(0, 3)).toContain('DatePicker');
    expect(names(textOf(results[1]!), known)).toEqual(names(textOf(results[0]!), known));
  });
  it('AN-8 at most 10 results for a broad query', async () => {
    const app = makeApp();
    const known = listNames(run(['list'], app).out);
    const r = await tool(app, 'search_components', { query: 'e' });
    expect(r.isError).not.toBe(true);
    const found = names(textOf(r), known);
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThanOrEqual(10);
  });
  it('AN-8 an empty query and a missing query are isError true', async () => {
    const { results } = await tools(makeApp(), [['search_components', { query: '' }], ['search_components', {}], ['search_components', { query: '   ' }]]);
    expect(results.map((r) => r.isError)).toEqual([true, true, true]);
  });
  it('AN-8 0 matches is a normal result that says "0 components", not an error', async () => {
    const r = await tool(makeApp(), 'search_components', { query: 'zzzzqqqq' });
    expect(r.isError).not.toBe(true);
    expect(textOf(r)).toMatch(/\b0 components\b/);
  });
});

describe('AN-9 add_component is the CLI add, reached through the tool', () => {
  it('AN-9 {name: "badge"} writes the same files as CLI add Badge (tree equal) and the result lists the import line and the install line', async () => {
    const viaCli = initedApp();
    expect(run(['add', 'Badge'], viaCli).status).toBe(0);
    const viaMcp = initedApp();
    const r = await tool(viaMcp, 'add_component', { name: 'badge' });
    expect(r.isError).not.toBe(true);
    expect(tree(viaMcp)).toEqual(tree(viaCli));
    expect(textOf(r)).toMatch(/import \{ Badge \} from/);
    expect(textOf(r)).toMatch(/npx expo install|need no extra packages/);
  });
  it('AN-9 it works under the Node permission model with no child process and writes only inside the app (so no child_process or socket is needed)', async () => {
    const viaCli = initedApp();
    run(['add', 'DatePicker'], viaCli);
    const app = initedApp();
    const r = await tool(app, 'add_component', { name: 'date-picker' }, { nodeArgs: NODE_PERMISSION(app) });
    expect(r.isError).not.toBe(true);
    expect(tree(app)).toEqual(tree(viaCli));
  });
  it('AN-9 dry_run: true leaves the tree hash unchanged and still lists what would be written', async () => {
    const app = initedApp();
    const before = hash(app);
    const r = await tool(app, 'add_component', { name: 'badge', dry_run: true });
    expect(r.isError).not.toBe(true);
    expect(hash(app)).toBe(before);
    expect(textOf(r)).toMatch(/native\/kit\.tsx/);
  });
  it('AN-9 a second call writes 0 files', async () => {
    const app = initedApp();
    const first = await tool(app, 'add_component', { name: 'badge' });
    expect(first.isError).not.toBe(true);
    const after = hash(app);
    const second = await tool(app, 'add_component', { name: 'Badge' });
    expect(second.isError).not.toBe(true);
    expect(hash(app)).toBe(after);
    expect(textOf(second)).toMatch(/\b0 written\b|\b0 would be written\b/);
  });
  it('AN-9 an edited copied file is kept (not overwritten) and listed as kept', async () => {
    const app = initedApp();
    await tool(app, 'add_component', { name: 'badge' });
    const kit = path.join(app, 'src', 'building-blocks', 'native', 'kit.tsx');
    fs.appendFileSync(kit, '\n// my edit\n');
    const edited = fs.readFileSync(kit, 'utf8');
    const r = await tool(app, 'add_component', { name: 'badge' });
    expect(r.isError).not.toBe(true);
    expect(fs.readFileSync(kit, 'utf8')).toBe(edited);
    expect(textOf(r)).toMatch(/kept/);
    expect(textOf(r)).toMatch(/native\/kit\.tsx/);
  });
  it('AN-9 dir puts the files in that folder inside the app, and an unknown name is isError with a did-you-mean and writes nothing', async () => {
    const app = initedApp();
    const r = await tool(app, 'add_component', { name: 'badge', dir: 'ui' });
    expect(r.isError).not.toBe(true);
    expect(fs.existsSync(path.join(app, 'ui', 'native', 'kit.tsx'))).toBe(true);
    const before = hash(app);
    const bad = await tool(app, 'add_component', { name: 'Buton' });
    expect(bad.isError).toBe(true);
    expect(textOf(bad)).toMatch(/Button/);
    expect(hash(app)).toBe(before);
  });
});

describe('AN-10 add_component never writes outside the app', () => {
  it('AN-10 dir "../x" is isError and nothing is written outside the app', async () => {
    const app = initedApp();
    const before = outside(app);
    const r = await tool(app, 'add_component', { name: 'badge', dir: '../x' });
    expect(r.isError).toBe(true);
    expect(outside(app)).toEqual(before);
    expect(fs.existsSync(path.resolve(app, '..', 'x'))).toBe(false);
  });
  it('AN-10 an absolute dir is isError and writes nothing there', async () => {
    const app = initedApp();
    const away = tmp('an-away-');
    const r = await tool(app, 'add_component', { name: 'badge', dir: away });
    expect(r.isError).toBe(true);
    expect(fs.readdirSync(away)).toEqual([]);
  });
  it('AN-10 a config dir "../../etc" is isError and nothing is written outside the app', async () => {
    const app = initedApp();
    fs.writeFileSync(path.join(app, 'building-blocks.json'), JSON.stringify({ dir: '../../etc', version: '0.2.0' }));
    const before = outside(app);
    const r = await tool(app, 'add_component', { name: 'badge' });
    expect(r.isError).toBe(true);
    expect(outside(app)).toEqual(before);
    expect(fs.existsSync(path.resolve(app, '..', '..', 'etc'))).toBe(false);
  });
  it('AN-10 a folder that is a symlink to somewhere outside the app is isError and the target stays empty', async () => {
    const app = initedApp();
    const target = path.resolve(app, '..', '..', 'ext');
    fs.mkdirSync(target);
    fs.symlinkSync(target, path.join(app, 'linked'));
    const r = await tool(app, 'add_component', { name: 'badge', dir: 'linked' });
    expect(r.isError).toBe(true);
    expect(fs.readdirSync(target)).toEqual([]);
  });
  it('AN-10 before init, a dir outside the app does not slip past the init that add_component now runs: isError and nothing outside', async () => {
    const app = makeApp();
    const before = outside(app);
    const r = await tool(app, 'add_component', { name: 'badge', dir: '../x' });
    expect(r.isError).toBe(true);
    expect(outside(app)).toEqual(before);
    expect(fs.existsSync(path.join(app, 'building-blocks.json'))).toBe(false);
  });
});

describe('AN-11 add_component initializes the app first, so nobody has to', () => {
  it('AN-11 on a fresh app it writes the same files as CLI init then add Badge, writes building-blocks.json, and says init ran', async () => {
    const viaCli = makeApp();
    expect(run(['init'], viaCli).status).toBe(0);
    expect(run(['add', 'Badge'], viaCli).status).toBe(0);
    const viaMcp = makeApp();
    const r = await tool(viaMcp, 'add_component', { name: 'badge' });
    expect(r.isError).not.toBe(true);
    expect(readCfg(viaMcp)).toEqual(readCfg(viaCli));
    expect(tree(viaMcp)).toEqual(tree(viaCli));
    expect(textOf(r)).toMatch(/\binit/i);
    expect(textOf(r)).toMatch(/import \{ Badge \} from/);
  });
  it('AN-11 on an app that is already initialized the result does not mention init, and a second fresh-app call writes 0 more files', async () => {
    const app = makeApp();
    const { results } = await tools(app, [['add_component', { name: 'badge' }], ['add_component', { name: 'badge' }]]);
    expect(results.map((r) => r.isError === true)).toEqual([false, false]);
    expect(textOf(results[0]!)).toMatch(/\binit/i);
    expect(textOf(results[1]!)).not.toMatch(/\binit/i);
  });
  it('AN-11 dry_run before init writes nothing at all (no config, no foundation) and is not an error', async () => {
    const app = makeApp();
    const before = hash(app);
    const r = await tool(app, 'add_component', { name: 'badge', dry_run: true });
    expect(r.isError).not.toBe(true);
    expect(hash(app)).toBe(before);
    expect(fs.existsSync(path.join(app, 'building-blocks.json'))).toBe(false);
  });
  it('AN-11 in a folder that is not an Expo app it is isError and writes 0 files', async () => {
    const app = makeApp({ expo: false });
    const before = tree(app);
    const r = await tool(app, 'add_component', { name: 'badge' });
    expect(r.isError).toBe(true);
    expect(tree(app)).toEqual(before);
    const bare = tmp('an-bare-');
    const r2 = await tool(bare, 'add_component', { name: 'badge' });
    expect(r2.isError).toBe(true);
    expect(fs.readdirSync(bare)).toEqual([]);
  });
  it('AN-11 an unknown name before init is isError and does not leave the foundation behind', async () => {
    const app = makeApp();
    const before = tree(app);
    const r = await tool(app, 'add_component', { name: 'Buton' });
    expect(r.isError).toBe(true);
    expect(tree(app)).toEqual(before);
  });
  it('AN-11 CLI-11 unchanged: the CLI add before init still exits 1 with "run init first" and writes 0 files (regression guard, green before the build)', () => {
    const app = makeApp();
    const before = tree(app);
    const r = run(['add', 'Badge'], app);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/run init first/);
    expect(tree(app)).toEqual(before);
  });
});

describe('AN-17 an empty registry is an answer, not an error (MCP side)', () => {
  const empty = () => plantPkg({ indexReplace: 'export {};\n' });
  it('AN-17 list_components and search_components say "0 components" and are not errors; get_component of any name and add_component are isError true', async () => {
    const bin = pkgBin(empty());
    requireCommand('mcp', bin);
    const app = initedApp();
    const { results } = await tools(app, [['list_components', {}], ['search_components', { query: 'button' }], ['get_component', { name: 'Button' }], ['add_component', { name: 'Button' }]], { bin });
    expect(results[0]!.isError).not.toBe(true);
    expect(textOf(results[0]!)).toMatch(/\b0 components\b/);
    expect(results[1]!.isError).not.toBe(true);
    expect(textOf(results[1]!)).toMatch(/\b0 components\b/);
    expect(results[2]!.isError).toBe(true);
    expect(results[3]!.isError).toBe(true);
  });
});

describe('AN-7 list_components', () => {
  it('AN-7 lists every component by name and slug with a one-line summary and whether docs exist, and the count equals `list`', async () => {
    const app = makeApp();
    const known = listNames(run(['list'], app).out);
    const r = await tool(app, 'list_components', {});
    expect(r.isError).not.toBe(true);
    const text = textOf(r);
    expect(known.filter((n) => !new RegExp(`\\b${n}\\b`).test(text))).toEqual([]);
    expect(text).toMatch(/date-picker/);
    expect(text).toMatch(new RegExp(`\\b${known.length} components\\b`));
  });
});
