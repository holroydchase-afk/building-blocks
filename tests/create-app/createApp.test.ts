// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-1, CA-2, CA-3, CA-6, CA-7, CA-8, CA-11, CA-12, CA-13, CA-15 (docs/product/SPEC-CREATE-APP.md). Written first (red) by qa-tdd, M1.1.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createApp } from '../../src/create-app/createApp';
import { ROOT, SAMPLE, gen, rootPkg, sourceFiles, tmp, tsFiles, workflows, writeTo, type Files } from './helpers';

const LIB = '@holroyd/building-blocks';
const pkgOf = (f: Files) => JSON.parse(f['package.json'] ?? '{}') as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

describe('CA-1 file list and purity', () => {
  it('CA-1 createApp({ name: "Sample App" }) returns every listed file', () => {
    const f = gen();
    const need = ['package.json', 'tsconfig.json', 'eslint.config.mjs', 'eslint.studio-local.mjs', 'app.json', '.nvmrc', '.gitignore', 'HANDOFF.md', 'README.md', 'src/App.tsx'];
    for (const p of need) expect({ p, has: p in f }).toEqual({ p, has: true });
    expect(Object.keys(f).some((p) => /^\.prettierrc|^prettier\.config/.test(p))).toBe(true);
    expect(Object.keys(f).some((p) => /^jest\.config\./.test(p))).toBe(true);
    expect(Object.keys(f).some((p) => /\.test\.tsx?$/.test(p))).toBe(true);
    expect(workflows(f).length).toBeGreaterThanOrEqual(1);
    expect(Object.keys(f).length).toBeGreaterThanOrEqual(14);
  });
  it('CA-1 two runs with Date and fetch stubbed to throw are byte-identical', () => {
    const boom = () => { throw new Error('forbidden: clock or network'); };
    const realFetch = (globalThis as { fetch?: unknown }).fetch;
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(boom as never);
    const rndSpy = jest.spyOn(Math, 'random').mockImplementation(boom as never);
    (globalThis as { fetch?: unknown }).fetch = boom;
    try {
      const a = gen();
      const b = gen();
      expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
      expect(Object.keys(a).length).toBeGreaterThan(0);
      for (const p of Object.keys(a)) expect(a[p]).toBe(b[p]);
    } finally {
      nowSpy.mockRestore(); rndSpy.mockRestore();
      (globalThis as { fetch?: unknown }).fetch = realFetch;
    }
  });
  it('CA-1 the generated file contents carry no leftover {{token}}', () => {
    for (const [p, c] of Object.entries(gen())) expect({ p, left: /\{\{\s*\w+\s*\}\}/.test(c) }).toEqual({ p, left: false });
  });
});

describe('CA-2 library dependency', () => {
  it('CA-2 the default is the library tag of this repo version, never the moving main branch (CA-19)', () => {
    expect(pkgOf(gen()).dependencies?.[LIB]).toBe(`github:holroydchase-afk/building-blocks#v${rootPkg().version as unknown as string}`);
  });
  it('CA-2 libDependency "file:../bb" is exactly that and nothing else changes', () => {
    const a = gen(); const b = gen({ ...SAMPLE, libDependency: 'file:../bb' });
    expect(pkgOf(b).dependencies?.[LIB]).toBe('file:../bb');
    const strip = (f: Files) => { const p = pkgOf(f); delete p.dependencies?.[LIB]; return { ...f, 'package.json': JSON.stringify(p) }; };
    expect(strip(b)).toEqual(strip(a));
  });
  it('CA-2 a version and a git spec override too', () => {
    expect(pkgOf(gen({ ...SAMPLE, libDependency: '^1.2.3' })).dependencies?.[LIB]).toBe('^1.2.3');
    expect(pkgOf(gen({ ...SAMPLE, libDependency: 'github:holroydchase-afk/building-blocks#abc1234' })).dependencies?.[LIB]).toBe('github:holroydchase-afk/building-blocks#abc1234');
  });
});

describe('CA-3 library imports', () => {
  it('CA-3 every library import is exactly /native, /platform or /app-kit (deep and src paths allowed: 0)', () => {
    let seen = 0;
    for (const [p, c] of tsFiles(gen())) {
      for (const m of c.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
        const spec = m[1] ?? '';
        if (!spec.startsWith(LIB)) continue;
        seen++;
        expect({ p, spec, ok: [`${LIB}/native`, `${LIB}/platform`, `${LIB}/app-kit`].includes(spec) }).toEqual({ p, spec, ok: true });
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('CA-3 no relative import reaches into the library', () => {
    for (const [p, c] of tsFiles(gen())) expect({ p, bad: /['"][^'"]*(building-blocks|\.\.\/\.\.\/src\/(native|platform|app-kit))[^'"]*['"]/.test(c.replace(new RegExp(`['"]${LIB}/(native|platform|app-kit)['"]`, 'g'), '')) }).toEqual({ p, bad: false });
  });
});

describe('CA-6 pinned from source', () => {
  it('CA-6 expo, react, react-native, typescript and jest-expo equal this repo package.json (5 of 5)', () => {
    const root = rootPkg(); const g = pkgOf(gen());
    const all = (p: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }, k: string) => p.dependencies?.[k] ?? p.devDependencies?.[k];
    const rootAll = (k: string) => root.dependencies?.[k] ?? root.devDependencies?.[k];
    let match = 0;
    for (const k of ['expo', 'react', 'react-native', 'typescript', 'jest-expo']) {
      expect({ k, v: all(g, k) }).toEqual({ k, v: rootAll(k) });
      if (all(g, k) !== undefined && all(g, k) === rootAll(k)) match++;
    }
    expect(match).toBe(5);
  });
  it('CA-6 the spec values are still what this repo pins (guards the spec, not the template)', () => {
    const root = rootPkg();
    expect(root.devDependencies?.expo).toBe('~58.0.19');
    expect(root.devDependencies?.['react-native']).toBe('0.88.0');
    expect(root.devDependencies?.react).toBe('19.3.0');
  });
});

describe('CA-7 / CA-8 workflows', () => {
  const wfs = () => workflows(gen());
  const all = () => wfs().map(([, c]) => c).join('\n');
  it('CA-7 every uses: line ends in a 40-hex SHA and a version comment (a tag like @v4 fails)', () => {
    expect(wfs().length).toBeGreaterThan(0);
    let uses = 0;
    for (const [p, c] of wfs()) for (const l of c.split('\n').filter((x) => /^\s*-?\s*uses:/.test(x))) {
      uses++;
      expect({ p, l, ok: /uses:\s*[\w./-]+@[0-9a-f]{40}\s+#\s*v?\d[\w.-]*\s*$/.test(l) }).toEqual({ p, l, ok: true });
    }
    expect(uses).toBeGreaterThan(0);
  });
  it('CA-7 SS-1..SS-5 are present: checks, gitleaks (pinned version and SHA256), CodeQL, npm audit, expo-doctor', () => {
    const c = all();
    expect(c).toMatch(/gitleaks/i); expect(c).toMatch(/sha256/i); expect(c).toMatch(/fetch-depth:\s*0/);
    expect(c).toMatch(/codeql/i);
    expect(c).toMatch(/npm audit/); expect(c).toMatch(/expo-doctor/);
    expect(c).toMatch(/STUDIO_LINT_STRICT:\s*['"]?1/);
  });
  it('CA-8 SS-1 runs typecheck, lint and test 3 times', () => {
    const c = all();
    for (const s of ['typecheck', 'lint', 'test']) expect({ s, n: (c.match(new RegExp(`npm (run )?${s}\\b`, 'g')) ?? []).length >= 3 }).toEqual({ s, n: true });
    expect(/seq 1 3|\{1\.\.3\}|for \w+ in 1 2 3|matrix[\s\S]{0,80}\[\s*1\s*,\s*2\s*,\s*3\s*\]|run:\s*[^\n]*npm (run )?typecheck[\s\S]*npm (run )?typecheck[\s\S]*npm (run )?typecheck/.test(c)).toBe(true);
  });
  it('CA-8 npm audit --omit=dev --audit-level=high and expo-doctor are steps', () => {
    const c = all();
    expect(c).toContain('npm audit --omit=dev --audit-level=high');
    expect(c).toMatch(/run:.*expo-doctor/);
  });
});

describe('CA-11 no product words', () => {
  it('CA-11 grep for hearth, grandparent, postcard, family, circle returns 0 matches', () => {
    for (const [p, c] of Object.entries(gen())) expect({ p, hit: c.match(/hearth|grandparent|postcard|family|circle/i)?.[0] ?? null }).toEqual({ p, hit: null });
  });
  it('CA-11 the given name is the only product word: it appears in the output and a different name replaces it everywhere', () => {
    const a = gen({ name: 'Zebra Tracker' });
    expect(Object.values(a).join('\n')).toContain('Zebra Tracker');
    expect(Object.values(a).join('\n')).not.toMatch(/Sample App/);
    expect(Object.values(gen()).join('\n')).toContain('Sample App');
  });
});

describe('CA-12 no network, telemetry or CDN', () => {
  it('CA-12 no fetch, XMLHttpRequest, WebSocket, CDN URL or runtime font fetch in generated sources', () => {
    for (const [p, c] of sourceFiles(gen())) {
      expect({ p, fetch: /\b(fetch|XMLHttpRequest|WebSocket|axios)\b/.test(c) }).toEqual({ p, fetch: false });
      expect({ p, cdn: /https?:\/\/[^'"\s]*(cdn|googleapis|gstatic|unpkg|jsdelivr|cloudflare)/i.test(c) }).toEqual({ p, cdn: false });
    }
  });
  it('CA-12 no analytics, crash-reporting or telemetry package in imports or dependencies', () => {
    const bad = /(sentry|bugsnag|crashlytics|firebase|amplitude|mixpanel|segment|posthog|datadog|appcenter|analytics|telemetry|expo-updates|expo-font\/load|supabase|axios)/i;
    const p = pkgOf(gen());
    for (const k of [...Object.keys(p.dependencies ?? {}), ...Object.keys(p.devDependencies ?? {})]) expect({ k, bad: bad.test(k) }).toEqual({ k, bad: false });
    for (const [f, c] of sourceFiles(gen())) for (const m of c.matchAll(/from\s+['"]([^'"]+)['"]/g)) expect({ f, spec: m[1], bad: bad.test(m[1] ?? '') }).toEqual({ f, spec: m[1], bad: false });
  });
});

describe('CA-13 bad names', () => {
  const wrote = () => { const d = tmp('ca13-'); return d; };
  it.each([[''], ['   '], ['../x'], ['a/b'], ['..'], ['.hidden']])('CA-13 name %j throws an error naming "name" and returns no files', (name) => {
    let err: Error | null = null; let out: unknown;
    try { out = createApp({ name }); } catch (e) { err = e as Error; }
    expect(err).not.toBeNull();
    expect(err?.message).toMatch(/name/i);
    expect(err?.message).not.toMatch(/not implemented/);
    expect(out).toBeUndefined();
  });
  it.each([['has space'], ['.dot'], ['-lead'], ['UPPER_x!']])('CA-13 slug %j throws an error naming "slug"', (slug) => {
    expect(() => createApp({ name: 'Ok', slug })).toThrow(/slug/i);
    try { createApp({ name: 'Ok', slug }); } catch (e) { expect((e as Error).message).not.toMatch(/not implemented/); }
  });
  it('CA-13 a name with a leading digit gets a safe slug prefix (slug starts with a letter)', () => {
    const f = gen({ name: '9 Lives' });
    const slug = (JSON.parse(f['app.json'] ?? '{}') as { expo?: { slug?: string } }).expo?.slug ?? '';
    expect(slug).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(Object.values(f).join('\n')).toContain('9 Lives');
  });
  it('CA-13 the default slug comes from the name: "Sample App" -> a lowercase hyphenated slug', () => {
    expect((JSON.parse(gen()['app.json'] ?? '{}') as { expo?: { slug?: string } }).expo?.slug).toBe('sample-app');
  });
  it('CA-13 the bin writes 0 files for a bad name', () => {
    const d = wrote(); const out = path.join(d, 'out');
    const r = spawnSync('node', [path.join(ROOT, 'create-app', 'bin', 'create-app.mjs'), '../x', '--out-dir', out], { encoding: 'utf8' });
    expect(fs.existsSync(path.join(ROOT, 'create-app', 'bin', 'create-app.mjs'))).toBe(true);
    expect(r.status).not.toBe(0);
    expect(r.stderr).not.toMatch(/Cannot find module/);
    expect(r.stderr + r.stdout).toMatch(/name/i);
    expect(fs.existsSync(out)).toBe(false);
  });
});

describe('CA-15 HANDOFF and README', () => {
  it('CA-15 HANDOFF.md has the status block and check-handoff-status.sh exits 0 with no warning', () => {
    const f = gen(); const d = writeTo({ 'HANDOFF.md': f['HANDOFF.md'] ?? '' }, tmp('ca15-'));
    expect(f['HANDOFF.md']).toBeDefined();
    const head = (f['HANDOFF.md'] ?? '').split('\n').slice(0, 15).join('\n');
    expect(head).toMatch(/<!-- status/);
    for (const k of ['stage', 'goal', 'milestone', 'now', 'next', 'waiting_on_chase', 'blockers']) expect({ k, has: new RegExp(`^\\s*${k}:`, 'm').test(head) }).toEqual({ k, has: true });
    const r = spawnSync('bash', [path.join(ROOT, 'scripts', 'check-handoff-status.sh'), path.join(d, 'HANDOFF.md')], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout + r.stderr).not.toMatch(/::warning/);
  });
  it('CA-15 neither README nor HANDOFF claims "boots on a phone" before CA-17', () => {
    const f = gen();
    expect(f['README.md']).toBeDefined();
    expect(`${f['README.md']}\n${f['HANDOFF.md']}`).not.toMatch(/booted on a phone|boots on a phone/i);
  });
  it('CA-15 README has the run-it-on-a-phone steps and names the library option', () => {
    const r = gen()['README.md'] ?? '';
    expect(r).toMatch(/Expo Go/);
    expect(r).toMatch(/npx expo start|npm start/);
    expect(r).toMatch(/libDependency|lib-dependency/);
  });
});

describe('CA-1/CA-2 the template folder is the source', () => {
  it('CA-1 create-app/template exists and holds only {{name}}, {{slug}}, {{libDependency}} tokens', () => {
    const dir = path.join(ROOT, 'create-app', 'template');
    expect(fs.existsSync(dir)).toBe(true);
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of fs.existsSync(dir) ? walk(dir) : []) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\{\{\s*(\w+)\s*\}\}/g)) expect(['name', 'slug', 'libDependency']).toContain(m[1]);
  });
});
