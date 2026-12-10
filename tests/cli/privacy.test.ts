// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-1 (a data-touching component without a label fails), PRV-2 (closed vocabulary), PRV-6 (labels reach llms.txt and the MCP output, drift test)
// from docs/product/SPEC-PRIVACY-LAYER.md piece 1, narrowed by Chase (Dec 8): only data-touching components carry a label; absent means none.
// Written first (red) by qa-tdd. Assumptions the spec leaves open (change here only):
//  - cli/privacy.mjs exports DATA_TYPES (string[]) and validatePrivacy(obj) -> string[] of problems (never throws, never mutates);
//  - the label shape is { dataTypes: string[], purpose, leavesDevice, retention, consentNeeded } and nothing else; a null/absent label means "none";
//  - llms.txt shows a labelled component's data types on its Components line as `privacy: a, b`; list_components rows contain the data types;
//    get_component's structuredContent carries `privacy` (the label, or null);
//  - the scan attributes a hit to a component by its own source (its own file, or its own block in a shared file such as native/kit.tsx) plus the
//    components it renders (`<Other`), never by the whole import closure, because every closure includes the theme and kit files.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { makeApp, ROOT, run, tmp } from './helpers';
import { plantPkg, textOf, tool, tools, payload, type Json } from './mcp-helpers';

const text = (f: string) => fs.readFileSync(f, 'utf8');
const fixture = (n: string): Json => JSON.parse(text(path.join(ROOT, 'tests', 'fixtures', n))) as Json;

/** Runs ESM code in a child node with cwd = pkg dir; the code prints one JSON value. Fails first when cli/privacy.mjs is missing and the body needs it. */
function evalIn(pkg: string, body: string, needPrivacy = false): Json {
  if (needPrivacy) expect({ privacy: fs.existsSync(path.join(pkg, 'cli', 'privacy.mjs')) }).toEqual({ privacy: true });
  const code = `import * as reg from ${JSON.stringify(path.join(pkg, 'cli', 'registry.mjs'))};
    const priv = ${needPrivacy ? `await import(${JSON.stringify(path.join(pkg, 'cli', 'privacy.mjs'))})` : 'null'};
    const out = await (async () => { ${body} })(); process.stdout.write(JSON.stringify(out === undefined ? null : out));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: pkg, encoding: 'utf8', timeout: 30000 });
  expect({ status: r.status, stderr: r.stderr }).toEqual({ status: 0, stderr: '' });
  return JSON.parse(r.stdout) as Json;
}

const GOOD = { dataTypes: ['text_input'], purpose: 'Type a value', leavesDevice: false, retention: 'none', consentNeeded: false };

describe('PRV-2 the closed vocabulary (cli/privacy.mjs)', () => {
  it('PRV-2 DATA_TYPES is a unique list of lower_snake names that includes the Apple/Google-aligned names', () => {
    const t = evalIn(ROOT, 'return priv.DATA_TYPES;', true) as unknown as string[];
    expect(Array.isArray(t)).toBe(true);
    expect(new Set(t).size).toBe(t.length);
    expect(t.filter((x) => !/^[a-z]+(_[a-z]+)*$/.test(x))).toEqual([]);
    const required = ['contact_info', 'health_fitness', 'financial_info', 'location', 'sensitive_info', 'contacts', 'user_content', 'photos_videos', 'audio', 'search_history', 'identifiers', 'usage_data', 'diagnostics', 'credentials', 'text_input', 'other'];
    expect(required.filter((x) => !t.includes(x))).toEqual([]);
  });
  it('PRV-2 validatePrivacy accepts a well-formed label for every data type (and several types at once)', () => {
    const r = evalIn(ROOT, `return { each: priv.DATA_TYPES.map((d) => priv.validatePrivacy({ dataTypes: [d], purpose: 'p', leavesDevice: true, retention: '30 days', consentNeeded: true })), many: priv.validatePrivacy({ dataTypes: priv.DATA_TYPES.slice(0, 3), purpose: 'p', leavesDevice: false, retention: 'none', consentNeeded: false }) };`, true);
    expect((r.each as unknown[][]).length).toBeGreaterThan(10);
    expect((r.each as unknown[][]).filter((p) => p.length)).toEqual([]);
    expect(r.many).toEqual([]);
  });
  it('PRV-2 validatePrivacy rejects an unknown data type, naming it', () => {
    const r = evalIn(ROOT, `return { unknown: priv.validatePrivacy({ dataTypes: ['text_input', 'blood_type'], purpose: 'p', leavesDevice: false, retention: 'none', consentNeeded: false }), caseVariant: priv.validatePrivacy({ dataTypes: ['Location'], purpose: 'p', leavesDevice: false, retention: 'none', consentNeeded: false }), notStrings: priv.validatePrivacy({ dataTypes: [1, null], purpose: 'p', leavesDevice: false, retention: 'none', consentNeeded: false }) };`, true);
    expect((r.unknown as string[]).length).toBeGreaterThan(0);
    expect((r.unknown as string[]).join('\n')).toContain('blood_type');
    expect((r.caseVariant as string[]).length).toBeGreaterThan(0);
    expect((r.notStrings as string[]).length).toBeGreaterThan(0);
  });
  it('PRV-2 validatePrivacy rejects dataTypes that is missing or not a list', () => {
    const r = evalIn(ROOT, `const { dataTypes, ...rest } = ${JSON.stringify(GOOD)}; return { missing: priv.validatePrivacy(rest), str: priv.validatePrivacy({ ...rest, dataTypes: 'text_input' }), obj: priv.validatePrivacy({ ...rest, dataTypes: {} }) };`, true);
    for (const k of ['missing', 'str', 'obj']) expect({ k, n: (r[k] as string[]).length > 0 }).toEqual({ k, n: true });
  });
  it('PRV-2 validatePrivacy rejects an empty, blank, missing or non-string purpose', () => {
    const r = evalIn(ROOT, `const g = ${JSON.stringify(GOOD)}; const { purpose, ...noPurpose } = g; return ['', '   ', '\\n\\t'].concat([null, 5, ['x']]).map((p) => priv.validatePrivacy({ ...g, purpose: p }).length).concat([priv.validatePrivacy(noPurpose).length]);`, true) as unknown as number[];
    expect(r.map((n) => n > 0)).toEqual([true, true, true, true, true, true, true]);
  });
  it('PRV-2 validatePrivacy rejects non-boolean leavesDevice and consentNeeded (strings, numbers, null, missing)', () => {
    const r = evalIn(ROOT, `const g = ${JSON.stringify(GOOD)}; const out = {}; for (const k of ['leavesDevice', 'consentNeeded']) { for (const v of ['true', 'false', 1, 0, null, [], {}]) out[k + ':' + JSON.stringify(v)] = priv.validatePrivacy({ ...g, [k]: v }).length; const c = { ...g }; delete c[k]; out[k + ':missing'] = priv.validatePrivacy(c).length; } return out;`, true);
    expect(Object.entries(r).filter(([, n]) => !((n as number) > 0)).map(([k]) => k)).toEqual([]);
  });
  it('PRV-2 validatePrivacy rejects a missing or non-string retention', () => {
    const r = evalIn(ROOT, `const g = ${JSON.stringify(GOOD)}; const { retention, ...none } = g; return [priv.validatePrivacy(none).length, priv.validatePrivacy({ ...g, retention: 30 }).length, priv.validatePrivacy({ ...g, retention: null }).length];`, true) as unknown as number[];
    expect(r.map((n) => n > 0)).toEqual([true, true, true]);
  });
  it('PRV-2 validatePrivacy rejects extra keys, naming them', () => {
    const r = evalIn(ROOT, `return priv.validatePrivacy({ ...${JSON.stringify(GOOD)}, owner: 'me', audience: ['x'] });`, true) as unknown as string[];
    expect(r.length).toBeGreaterThan(0);
    const joined = r.join('\n');
    expect(joined).toContain('owner');
    expect(joined).toContain('audience');
  });
  it('PRV-2 validatePrivacy on a non-object (null, array, string, number, undefined) returns problems and never throws; it does not mutate its input', () => {
    const r = evalIn(ROOT, `const bad = [null, [], 'text', 5, true, undefined].map((v) => priv.validatePrivacy(v).length);
      const g = ${JSON.stringify(GOOD)}; const before = JSON.stringify(g); const ok = priv.validatePrivacy(g); return { bad, ok, untouched: JSON.stringify(g) === before, isArray: Array.isArray(priv.validatePrivacy(null)) };`, true);
    expect((r.bad as number[]).map((n) => n > 0)).toEqual([true, true, true, true, true, true]);
    expect(r.ok).toEqual([]);
    expect(r.untouched).toBe(true);
    expect(r.isArray).toBe(true);
  });
});

describe('PRV-1 checkManifest validates a non-null privacy label', () => {
  it('PRV-1 a null privacy (no label = none) and a valid label both pass', () => {
    const r = evalIn(ROOT, `const m = reg.buildManifest(); const labelled = structuredClone(m); labelled.components[0].privacy = ${JSON.stringify(GOOD)}; return { plain: reg.checkManifest(structuredClone(m)), labelled: reg.checkManifest(labelled) };`, true);
    expect(r.plain).toEqual([]);
    expect(r.labelled).toEqual([]);
  });
  it('PRV-1 an unknown data type, an empty purpose, an extra key and a non-boolean each make checkManifest report a problem that names the component', () => {
    const r = evalIn(ROOT, `const base = reg.buildManifest(); const name = base.components[0].name; const good = ${JSON.stringify(GOOD)};
      const variants = { unknownType: { ...good, dataTypes: ['blood_type'] }, emptyPurpose: { ...good, purpose: '' }, extraKey: { ...good, owner: 'x' }, notBool: { ...good, leavesDevice: 'no' }, str: 'text', arr: [1, 2], num: 5 };
      const out = { name }; for (const [k, v] of Object.entries(variants)) { const m = structuredClone(base); m.components[0].privacy = v; out[k] = reg.checkManifest(m); } return out;`, true);
    for (const k of ['unknownType', 'emptyPurpose', 'extraKey', 'notBool', 'str', 'arr', 'num']) {
      const problems = r[k] as string[];
      expect({ k, any: problems.length > 0 }).toEqual({ k, any: true });
      expect({ k, named: problems.some((p) => p.includes(r.name as string)) }).toEqual({ k, named: true });
    }
    expect((r.unknownType as string[]).join('\n')).toContain('blood_type');
  });
  it('PRV-1 checkManifest reports the problems of two bad labels separately and does not mutate the manifest', () => {
    const r = evalIn(ROOT, `const m = reg.buildManifest(); m.components[0].privacy = { ...${JSON.stringify(GOOD)}, purpose: '' }; m.components[1].privacy = { ...${JSON.stringify(GOOD)}, dataTypes: ['nope'] }; const before = JSON.stringify(m); const problems = reg.checkManifest(m); return { problems, names: [m.components[0].name, m.components[1].name], untouched: before === JSON.stringify(m) };`, true);
    const names = r.names as string[];
    const problems = r.problems as string[];
    expect(names.filter((n) => !problems.some((p) => p.includes(n)))).toEqual([]);
    expect(r.untouched).toBe(true);
  });
  it('PRV-1 the real manifest passes checkManifest, labels included', () => {
    expect(evalIn(ROOT, 'return reg.checkManifest(reg.buildManifest());')).toEqual([]);
  });
});

// ---- the data-touching scan (PRV-1, PRV-6) ------------------------------------------------------------------------------------

const SENSITIVE = /expo-camera|expo-location|expo-image-picker|expo-contacts|expo-media-library|expo-file-system|@react-native-async-storage\/async-storage|@react-native-async-storage|expo-secure-store|\bTextInput\b|\bLinking\b|\bsanitizePin\b|\bImage\b|\bImageTile\b|\bmedia\b|\bUploadStatusJob\b/;
type Comp = { name: string; source: string; privacy: unknown };
type Hit = { component: string; import: string; via: string };

/** Text a component owns: the whole source file, or its own export block when the file is the source of several components (native/kit.tsx). */
function ownText(c: Comp, comps: Comp[], srcDir: string): string {
  const full = text(path.join(srcDir, c.source));
  if (comps.filter((x) => x.source === c.source).length < 2) return full;
  const start = full.search(new RegExp(`^export (?:function|const) ${c.name}\\b`, 'm'));
  if (start < 0) return '';
  const rest = full.slice(start + 1);
  const end = rest.search(/^export (?:function|const|type|interface|default)\b/m);
  return end < 0 ? full.slice(start) : full.slice(start, start + 1 + end);
}

/** Every component that touches a sensitive import itself or through a component it renders. */
export function scan(comps: Comp[], srcDir: string): Hit[] {
  const names = new Set(comps.map((c) => c.name));
  const hits: Hit[] = [];
  const own = new Map(comps.map((c) => [c.name, ownText(c, comps, srcDir).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')]));
  const find = (name: string, seen: Set<string>): { import: string; via: string } | undefined => {
    if (seen.has(name)) return undefined;
    seen.add(name);
    const t = own.get(name) ?? '';
    const m = SENSITIVE.exec(t);
    if (m) return { import: m[0], via: name };
    for (const o of new Set([...t.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)].map((x) => x[1]!))) if (names.has(o) && o !== name) { const f = find(o, seen); if (f) return f; }
    return undefined;
  };
  for (const c of comps) { const f = find(c.name, new Set()); if (f) hits.push({ component: c.name, import: f.import, via: f.via }); }
  return hits;
}

describe('PRV-1/PRV-6 every data-touching component carries a label', () => {
  const comps = () => (evalIn(ROOT, 'return reg.buildManifest().components;') as unknown as Comp[]);
  const allow = () => (fixture('privacy-allowlist.json').allow as Array<{ component: string; import: string; reason: string }>);

  it('PRV-1 the scanner finds a planted component that imports expo-camera, one that renders TextInput, and one that reaches data only through a component it renders', () => {
    const pkg = plantPkg({
      files: {
        'native/Snap.tsx': "import { CameraView } from 'expo-camera';\nexport const Snap = () => CameraView;\n",
        'native/Typer.tsx': "import { TextInput } from 'react-native';\nexport const Typer = () => <TextInput />;\n",
        'native/Wrap.tsx': "import { Typer } from './Typer';\nexport const Wrap = () => <Typer />;\n",
        'native/Plain.tsx': "export const Plain = () => null;\n",
      },
      indexAppend: "export { Snap } from './Snap';\nexport { Typer } from './Typer';\nexport { Wrap } from './Wrap';\nexport { Plain } from './Plain';",
    });
    const m = evalIn(pkg, 'return reg.buildManifest().components;') as unknown as Comp[];
    const hits = scan(m, path.join(pkg, 'src'));
    const by = Object.fromEntries(hits.map((h) => [h.component, h.import]));
    expect(by.Snap).toBe('expo-camera');
    expect(by.Typer).toBe('TextInput');
    expect(by.Wrap).toBe('TextInput');
    expect(by.Plain).toBeUndefined();
  });

  it('PRV-1 every data-touching component has a non-null privacy label, or is on the allow-list with a reason', () => {
    const list = comps();
    const allowed = new Set(allow().map((a) => `${a.component}|${a.import}`));
    const missing = scan(list, path.join(ROOT, 'src'))
      .filter((h) => !allowed.has(`${h.component}|${h.import}`))
      .filter((h) => list.find((c) => c.name === h.component)?.privacy == null)
      .map((h) => `${h.component} touches ${h.import}${h.via === h.component ? '' : ` (via ${h.via})`} but has no privacy label`);
    expect(missing).toEqual([]);
  });
  it('PRV-6 the allow-list is honest: each entry has a component, an import and a reason, names a real component, and is not stale (the scan still flags it)', () => {
    const list = comps();
    const flagged = new Set(scan(list, path.join(ROOT, 'src')).map((h) => `${h.component}|${h.import}`));
    const bad = allow().flatMap((a) => {
      const p: string[] = [];
      if (!a.component || !a.import) p.push('needs component and import');
      if (typeof a.reason !== 'string' || a.reason.trim().length < 10) p.push('needs a reason of at least a sentence fragment');
      if (a.component && !list.some((c) => c.name === a.component)) p.push('is not a component');
      if (a.component && a.import && !flagged.has(`${a.component}|${a.import}`)) p.push('is stale: the scan no longer flags it');
      return p.map((x) => `${a.component}/${a.import} ${x}`);
    });
    expect(bad).toEqual([]);
    expect(fixture('privacy-allowlist.json').allow).toBeInstanceOf(Array);
  });
  it('PRV-1 an allow-listed component that also has a label is still validated (an allow-list never hides an invalid label)', () => {
    const r = evalIn(ROOT, 'return reg.checkManifest(reg.buildManifest());', false);
    expect(r).toEqual([]);
  });
  it('PRV-1 no component outside the data-touching scan is forced to carry a label: a label, when present, belongs to a component the scan flags or the allow-list names', () => {
    const list = comps();
    const flagged = new Set(scan(list, path.join(ROOT, 'src')).map((h) => h.component));
    const stray = list.filter((c) => c.privacy != null && !flagged.has(c.name)).map((c) => c.name);
    expect(stray).toEqual([]);
  });
});

describe('PRV-1 expected labels for Field and SensitiveField', () => {
  const expected = fixture('privacy-labels.json').labels as Record<string, Json>;
  const manifest = () => evalIn(ROOT, 'return reg.buildManifest();');
  it.each(Object.keys(expected))('PRV-1 %s has the expected label (text_input, stays on device, none retained, no consent) and a non-empty purpose', (name) => {
    const c = (manifest().components as Json[]).find((x) => x.name === name);
    expect(c).toBeDefined();
    const { purpose, ...rest } = (c!.privacy ?? {}) as Json;
    expect(rest).toEqual(expected[name]);
    expect(typeof purpose === 'string' && purpose.trim().length > 0).toBe(true);
  });
  it('PRV-1 a component with no data (Button, Txt) has no label: absent means none', () => {
    const comps = manifest().components as Json[];
    expect(['Button', 'Txt', 'Divider'].map((n) => ({ n, p: comps.find((x) => x.name === n)?.privacy }))).toEqual([{ n: 'Button', p: null }, { n: 'Txt', p: null }, { n: 'Divider', p: null }]);
  });
});

describe('PRV-6 labels reach llms.txt and the MCP output (drift test)', () => {
  const manifest = () => evalIn(ROOT, 'return reg.buildManifest();');
  const labelled = () => (manifest().components as Json[]).filter((c) => c.privacy != null);

  it('PRV-6 at least Field and SensitiveField are labelled in the manifest (the drift checks below are not vacuous)', () => {
    expect(labelled().map((c) => c.name)).toEqual(expect.arrayContaining(['Field', 'SensitiveField']));
  });
  it('PRV-6 llms.txt: a labelled component line shows its data types after `privacy:`; an unlabelled one shows no privacy text', () => {
    const llms = text(path.join(ROOT, 'llms.txt'));
    const section = /^## Components\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(llms)?.[1] ?? '';
    const lineOf = (n: string) => section.split('\n').find((l) => l.startsWith(`- [${n}](`)) ?? '';
    const l = labelled();
    expect(l.length).toBeGreaterThan(0);
    const wrong = l.filter((c) => !lineOf(c.name).includes(`privacy: ${(c.privacy.dataTypes as string[]).join(', ')}`)).map((c) => c.name);
    expect(wrong).toEqual([]);
    const leaks = (manifest().components as Json[]).filter((c) => c.privacy == null && c.docs !== null && /privacy:/.test(lineOf(c.name))).map((c) => c.name);
    expect(leaks).toEqual([]);
  });
  it('PRV-6 llms.txt is not stale: `node scripts/gen-llms.mjs --check` exits 0 and the generator reads labels from the manifest, not its own table', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'gen-llms.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect({ status: r.status, err: r.stderr }).toEqual({ status: 0, err: '' });
    expect(text(path.join(ROOT, 'scripts', 'gen-llms.mjs'))).toMatch(/\.privacy\b/);
  });
  it('PRV-6 MCP get_component returns the label as structuredContent.privacy (equal to the manifest), and null for an unlabelled component', async () => {
    const app = makeApp();
    const m = manifest().components as Json[];
    // One server run for every call: a process per component took ~4.3 s of the 5 s default timeout and failed under load (QA-R1).
    const plain = m.find((c) => c.name === 'Button')!;
    const l = labelled();
    const { results } = await tools(app, [...l, plain].map((c) => ['get_component', { name: c.name }] as [string, unknown]));
    l.forEach((c, i) => {
      const r = results[i]!;
      expect({ name: c.name, error: r.isError === true }).toEqual({ name: c.name, error: false });
      expect({ name: c.name, privacy: payload(r).privacy }).toEqual({ name: c.name, privacy: c.privacy });
    });
    expect(payload(results[l.length]!).privacy ?? null).toBeNull();
  });
  it('PRV-6 MCP list_components: a labelled component row names its data types, an unlabelled row does not mention privacy', async () => {
    const t = textOf(await tool(makeApp(), 'list_components', {}));
    const rows = t.split('\n');
    const rowOf = (n: string) => rows.find((l) => l.startsWith(`- ${n} (`)) ?? '';
    const l = labelled();
    expect(l.length).toBeGreaterThan(0);
    expect(l.filter((c) => !(c.privacy.dataTypes as string[]).every((d) => rowOf(c.name).includes(d))).map((c) => c.name)).toEqual([]);
    expect(rowOf('Button')).not.toMatch(/privacy/i);
  });
  it('PRV-6 the `registry` command prints the labels too, equal to buildManifest()', () => {
    const r = run(['registry'], tmp('prv-cwd-'));
    expect(JSON.parse(r.stdout)).toEqual(manifest());
  });
});
