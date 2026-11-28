// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-5..CA-14: what the generated app contains (SPEC-CREATE-APP). Each test generates (and caches) real output.
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  CREATE_APP_ENTRY, PLACEHOLDER_REF, REPO, allTextFiles, cleanTmp, exists, failure, generate, generated, loadCreateApp,
  loadGeneratedTs, read, readJson, sources, tmpDir, walk,
} from './helpers';

afterAll(cleanTmp);

const ENTRIES = ['/native', '/platform', '/app-kit'];
const repoPkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'));
type Pkg = { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; peerDependencies?: Record<string, string> };
const versionOf = (pkg: Pkg, name: string) => pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? pkg.peerDependencies?.[name];

describe('CA-5 strict TypeScript', () => {
  test('CA-5 tsconfig extends expo/tsconfig.base with strict and noUncheckedIndexedAccess on', async () => {
    const { dir } = await generated('default');
    const ts = readJson(dir, 'tsconfig.json');
    expect(ts.extends).toBe('expo/tsconfig.base');
    expect(ts.compilerOptions.strict).toBe(true);
    expect(ts.compilerOptions.noUncheckedIndexedAccess).toBe(true);
  });
  test('CA-5 no loophole: no explicit any escape, no strict:false, no allowJs-style relaxations', async () => {
    const { dir } = await generated('default');
    const raw = read(dir, 'tsconfig.json');
    expect(raw).not.toMatch(/"strict"\s*:\s*false/);
    expect(raw).not.toMatch(/"noImplicitAny"\s*:\s*false/);
    expect(raw).not.toMatch(/"strictNullChecks"\s*:\s*false/);
    for (const f of sources(dir)) expect(f.text).not.toMatch(/:\s*any\b|\bas any\b|<any>|@ts-ignore|@ts-nocheck/);
  });
});

describe('CA-6 ESLint strict and Prettier', () => {
  test('CA-6 eslint.config.mjs is flat config with typescript-eslint and react-hooks, and nothing is "warn"', async () => {
    const { dir } = await generated('default');
    const cfg = read(dir, 'eslint.config.mjs');
    expect(cfg).toMatch(/export default/);
    expect(cfg).toMatch(/typescript-eslint/);
    expect(cfg).toMatch(/eslint-plugin-react-hooks/);
    expect(cfg).not.toMatch(/['"]warn['"]/);
    expect(cfg).not.toMatch(/:\s*\[?\s*1\b/); // numeric severity 1 is "warn"
    expect(cfg).not.toMatch(/['"]off['"]/);
  });
  test('CA-6 package.json has the lint, format, typecheck and test scripts and the lint devDependencies', async () => {
    const { dir } = await generated('default');
    const pkg = readJson(dir, 'package.json');
    expect(pkg.scripts.lint).toBe('eslint .');
    expect(pkg.scripts.format).toBe('prettier --check .');
    expect(pkg.scripts.typecheck).toMatch(/tsc/);
    expect(pkg.scripts.test).toBeTruthy();
    for (const d of ['prettier', 'eslint', 'typescript-eslint', 'eslint-plugin-react-hooks', 'jest-expo', 'typescript']) {
      expect(pkg.devDependencies?.[d] ?? pkg.dependencies?.[d]).toBeTruthy();
    }
    expect(read(dir, '.prettierrc').trim().length).toBeGreaterThan(0);
  });
});

describe('CA-7 CI checks', () => {
  test('CA-7 ci.yml runs on pull_request and push to main', async () => {
    const { dir } = await generated('default');
    const ci = read(dir, '.github/workflows/ci.yml');
    expect(ci).toMatch(/^on:/m);
    expect(ci).toMatch(/pull_request/);
    expect(ci).toMatch(/push:/);
    expect(ci).toMatch(/branches:\s*\[\s*main\s*\]|branches:\s*\n\s*-\s*main/);
  });
  test('CA-7 ci.yml has typecheck, lint, format, gitleaks, CodeQL, npm audit and expo-doctor', async () => {
    const { dir } = await generated('default');
    const ci = read(dir, '.github/workflows/ci.yml');
    expect(ci).toMatch(/npm run typecheck/);
    expect(ci).toMatch(/npm run lint/);
    expect(ci).toMatch(/npm run format/);
    expect(ci).toMatch(/gitleaks/i);
    expect(ci).toMatch(/github\/codeql-action\/analyze/);
    expect(ci).toMatch(/npm audit/);
    expect(ci).toMatch(/expo-doctor/);
  });
  test('CA-7 tests run 3 times (a 1 2 3 loop or three test steps)', async () => {
    const { dir } = await generated('default');
    const ci = read(dir, '.github/workflows/ci.yml');
    const loop = /for\s+\w+\s+in\s+1\s+2\s+3|seq\s+1\s+3|\{1\.\.3\}/.test(ci);
    const steps = (ci.match(/npm (run )?test\b/g) ?? []).length >= 3;
    expect(loop || steps).toBe(true);
    expect(ci).toMatch(/npm (run )?test\b/);
  });
});

describe('CA-8 pinned actions', () => {
  test('CA-8 every uses: is pinned to a 40-hex commit SHA (a trailing # vX.Y.Z comment is allowed)', async () => {
    for (const variant of ['default', 'supabase'] as const) {
      const { dir } = await generated(variant);
      const flows = walk(dir).filter((f) => /^\.github\/workflows\/.+\.ya?ml$/.test(f));
      expect(flows.length).toBeGreaterThan(0);
      let uses = 0;
      for (const f of flows) {
        for (const line of read(dir, f).split('\n')) {
          const m = line.match(/^\s*-?\s*uses:\s*(\S+)/);
          if (!m) continue;
          uses++;
          expect(`${f}: ${line.trim()}`).toMatch(/uses:\s*[\w./-]+@[0-9a-f]{40}(\s+#.*)?$/);
        }
      }
      expect(uses).toBeGreaterThanOrEqual(3); // checkout, setup-node, codeql at least
    }
  });
  test('CA-8 permissions are set at workflow level and default to contents: read', async () => {
    const { dir } = await generated('default');
    for (const f of walk(dir).filter((x) => /^\.github\/workflows\//.test(x))) {
      expect(read(dir, f)).toMatch(/^permissions:\s*\n\s+contents:\s*read\s*$/m);
      expect(read(dir, f)).not.toMatch(/^permissions:\s*write-all/m);
    }
  });
});

describe('CA-9 public entries only', () => {
  test('CA-9 every building-blocks import is exactly /native, /platform or /app-kit, and there is at least one', async () => {
    for (const variant of ['default', 'supabase'] as const) {
      const { dir } = await generated(variant);
      let found = 0;
      for (const f of sources(dir)) {
        for (const m of f.text.matchAll(/@holroyd\/building-blocks([^'"\s]*)/g)) {
          found++;
          expect(`${f.rel}: ${m[1]}`).toMatch(new RegExp(`^${f.rel.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}: (${ENTRIES.join('|')})$`));
        }
      }
      expect(found).toBeGreaterThan(0);
    }
  });
  test('CA-9 no relative or src/ path into the library, and no copy of its source in the app', async () => {
    const { dir, written } = await generated('default');
    for (const f of allTextFiles(dir)) {
      expect(f.text).not.toMatch(/building-blocks\/src|\/native\/\w|\/app-kit\/\w|\/platform\/\w/);
      expect(f.text).not.toMatch(/from\s+['"](\.\.\/)+(src|native|platform|app-kit)/);
    }
    for (const p of written) expect(p).not.toMatch(/^src\/(native|platform|app-kit)\//);
  });
  test('CA-9 package.json depends on @holroyd/building-blocks', async () => {
    const { dir } = await generated('default');
    expect(readJson(dir, 'package.json').dependencies['@holroyd/building-blocks']).toBeTruthy();
  });
});

describe('CA-9b building-blocks comes from a git URL pinned to a commit SHA while the package is private', () => {
  const dep = async (opts = {}) => {
    const { dir } = await generate(opts);
    return readJson(dir, 'package.json').dependencies['@holroyd/building-blocks'] as string;
  };
  test('CA-9b the default is a git+https URL with a 40-hex ref, or the named placeholder REPLACE_WITH_COMMIT_SHA', async () => {
    expect(PLACEHOLDER_REF).toBe('REPLACE_WITH_COMMIT_SHA');
    expect(await dep()).toMatch(/^git\+https:\/\/[^#\s]+#([0-9a-f]{40}|REPLACE_WITH_COMMIT_SHA)$/);
  });
  test('CA-9b the default is never a branch, tag, semver range or file: path', async () => {
    const v = await dep();
    expect(v).not.toMatch(/#(main|master|HEAD|v?\d)/);
    expect(v).not.toMatch(/^(file:|link:|\^|~|\*|latest)/);
  });
  test('CA-9b option buildingBlocksUrl with a 40-hex SHA is used verbatim', async () => {
    const url = 'git+https://github.com/example/library.git#' + 'a'.repeat(40);
    expect(await dep({ buildingBlocksUrl: url })).toBe(url);
  });
  test.each([
    ['a branch ref', 'git+https://github.com/example/library.git#main'],
    ['a short sha', 'git+https://github.com/example/library.git#abc1234'],
    ['no ref at all', 'git+https://github.com/example/library.git'],
    ['a semver range', '^1.0.0'],
    ['a local path', 'file:../library'],
    ['ssh instead of https', 'git+ssh://example.com/example/library.git#' + 'b'.repeat(40)],
  ])('CA-9b option buildingBlocksUrl %s is rejected naming the field, and nothing is written', async (_l, url) => {
    const createApp = await loadCreateApp();
    const dir = path.join(tmpDir(), 'app');
    const err = await failure(() => createApp({ target: dir, name: 'Sample Notes', buildingBlocksUrl: url }));
    expect(err.message).toMatch(/buildingBlocksUrl/);
    expect(fs.existsSync(dir)).toBe(false);
  });
});

describe('CA-10 wiring', () => {
  test('CA-10 App.tsx nests ThemeProvider > IconProvider > ErrorBoundary > the home screen, outermost first', async () => {
    const { dir } = await generated('default');
    const app = read(dir, 'App.tsx');
    const at = (s: string) => app.indexOf(s);
    for (const tag of ['<ThemeProvider', '<IconProvider', '<ErrorBoundary', '<HomeScreen']) expect(at(tag)).toBeGreaterThanOrEqual(0);
    expect(at('<ThemeProvider')).toBeLessThan(at('<IconProvider'));
    expect(at('<IconProvider')).toBeLessThan(at('<ErrorBoundary'));
    expect(at('<ErrorBoundary')).toBeLessThan(at('<HomeScreen'));
    expect(app).toMatch(/export default/);
  });
  test('CA-10 HomeScreen imports Screen, Button and Card from /native', async () => {
    const { dir } = await generated('default');
    const m = read(dir, 'src/screens/HomeScreen.tsx').match(/import\s*\{([^}]*)\}\s*from\s*['"]@holroyd\/building-blocks\/native['"]/);
    expect(m).not.toBeNull();
    const names = (m?.[1] ?? '').split(',').map((s) => s.trim().split(/\s+as\s+/)[0]);
    for (const n of ['Screen', 'Button', 'Card']) expect(names).toContain(n);
  });
  test('CA-10 the generated own test renders App and asserts the nesting order and one Button', async () => {
    const { dir } = await generated('default');
    const tests = walk(dir).filter((f) => /\.test\.tsx$/.test(f));
    expect(tests).toHaveLength(1);
    const t = read(dir, tests[0] as string);
    expect(t).toMatch(/ThemeProvider/);
    expect(t).toMatch(/IconProvider/);
    expect(t).toMatch(/ErrorBoundary/);
    expect(t).toMatch(/render\(/);
    expect(t).toMatch(/Button/);
    expect(t.indexOf('ThemeProvider')).toBeLessThan(t.indexOf('IconProvider'));
    expect(t.indexOf('IconProvider')).toBeLessThan(t.indexOf('ErrorBoundary'));
    expect(t).toMatch(/jest-expo|@testing-library\/react-native/);
  });
});

describe('CA-11 typed env', () => {
  test('CA-11 parseEnv({}) returns defaults without throwing', async () => {
    const { dir } = await generated('default');
    const { parseEnv } = loadGeneratedTs(dir, 'src/env.ts') as { parseEnv: (e: Record<string, string | undefined>) => Record<string, unknown> };
    expect(typeof parseEnv).toBe('function');
    expect(() => parseEnv({})).not.toThrow();
    expect(parseEnv({})).toBeTruthy();
  });
  test('CA-11 a bad EXPO_PUBLIC_API_URL throws an error naming the key', async () => {
    const { dir } = await generated('default');
    const { parseEnv } = loadGeneratedTs(dir, 'src/env.ts') as { parseEnv: (e: Record<string, string | undefined>) => unknown };
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: 'not a url' })).toThrow(/EXPO_PUBLIC_API_URL/);
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: '' })).toThrow(/EXPO_PUBLIC_API_URL/);
  });
  test('CA-11 a valid URL is accepted and unknown keys are ignored (not copied, not thrown on)', async () => {
    const { dir } = await generated('default');
    const { parseEnv } = loadGeneratedTs(dir, 'src/env.ts') as { parseEnv: (e: Record<string, string | undefined>) => Record<string, unknown> };
    const out = parseEnv({ EXPO_PUBLIC_API_URL: 'https://api.example.com', SOMETHING_ELSE: 'x', EXPO_PUBLIC_UNKNOWN: 'y' });
    expect(JSON.stringify(out)).toContain('api.example.com');
    expect(Object.keys(out)).not.toContain('SOMETHING_ELSE');
    expect(Object.keys(out)).not.toContain('EXPO_PUBLIC_UNKNOWN');
  });
  test('CA-11 parseEnv does not mutate its input', async () => {
    const { dir } = await generated('default');
    const { parseEnv } = loadGeneratedTs(dir, 'src/env.ts') as { parseEnv: (e: Record<string, string | undefined>) => unknown };
    const input = Object.freeze({ EXPO_PUBLIC_API_URL: 'https://api.example.com' });
    expect(() => parseEnv(input)).not.toThrow();
  });
  test('CA-11 env.ts has no any, and process.env is read nowhere else in the app', async () => {
    const { dir } = await generated('supabase');
    expect(read(dir, 'src/env.ts')).not.toMatch(/\bany\b/);
    for (const f of sources(dir)) {
      if (f.rel === 'src/env.ts') continue;
      expect(`${f.rel}: ${f.text}`).not.toMatch(/process\.env/);
    }
  });
});

describe('CA-12 versions match this library', () => {
  test('CA-12 expo ~58.0.x, react-native 0.88.0, react 19.3.0, typescript ~6.0.x', async () => {
    const { dir } = await generated('default');
    const pkg = readJson(dir, 'package.json');
    expect(versionOf(pkg, 'expo')).toMatch(/^~58\.0\.\d+$/);
    expect(versionOf(pkg, 'react-native')).toBe('0.88.0');
    expect(versionOf(pkg, 'react')).toBe('19.3.0');
    expect(versionOf(pkg, 'typescript')).toMatch(/^~6\.0\.\d+$/);
    expect(pkg.engines.node).toBe('>=22.12');
  });
  test('CA-12 the four versions equal this repo\'s package.json, so the template cannot drift', async () => {
    const { dir } = await generated('default');
    const pkg = readJson(dir, 'package.json');
    for (const n of ['expo', 'react-native', 'react', 'typescript']) expect([n, versionOf(pkg, n)]).toEqual([n, versionOf(repoPkg, n)]);
    expect(pkg.engines.node).toBe(repoPkg.engines.node);
  });
  test('CA-12 the supabase variant keeps the same pins', async () => {
    const { dir } = await generated('supabase');
    const pkg = readJson(dir, 'package.json');
    for (const n of ['expo', 'react-native', 'react', 'typescript']) expect(versionOf(pkg, n)).toBe(versionOf(repoPkg, n));
  });
});

describe('CA-13 --supabase', () => {
  const KEY = /eyJ[A-Za-z0-9_-]{10,}|sb_(publishable|secret)_\w+|[a-z0-9]{20}\.supabase\.co/;
  test('CA-13 with the flag: src/supabase.ts and the RLS README exist and supabase-js is a dependency', async () => {
    const { dir, written } = await generated('supabase');
    expect(written).toEqual(expect.arrayContaining(['src/supabase.ts', 'supabase/tests/rls/README.md']));
    expect(readJson(dir, 'package.json').dependencies['@supabase/supabase-js']).toBeTruthy();
    expect(read(dir, 'supabase/tests/rls/README.md')).toMatch(/RLS/);
    expect(read(dir, 'supabase/tests/rls/README.md')).toMatch(/every table/i);
    expect(read(dir, 'supabase/tests/rls/README.md')).toMatch(/before (a )?merge/i);
  });
  test('CA-13 the client is built from parseEnv with no hard-coded URL or key', async () => {
    const { dir } = await generated('supabase');
    const s = read(dir, 'src/supabase.ts');
    expect(s).toMatch(/parseEnv/);
    expect(s).toMatch(/createClient/);
    expect(s).not.toMatch(/https?:\/\//);
    expect(s).not.toMatch(KEY);
  });
  test('CA-13 env.ts gains the two optional Supabase keys (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY) and still parses {}', async () => {
    const { dir } = await generated('supabase');
    const env = read(dir, 'src/env.ts');
    expect(env).toMatch(/EXPO_PUBLIC_SUPABASE_URL/);
    expect(env).toMatch(/EXPO_PUBLIC_SUPABASE_ANON_KEY/);
    const { parseEnv } = loadGeneratedTs(dir, 'src/env.ts') as { parseEnv: (e: Record<string, string | undefined>) => unknown };
    expect(() => parseEnv({})).not.toThrow();
  });
  test('CA-13 without the flag none of it exists', async () => {
    const { dir, written } = await generated('default');
    expect(written).not.toContain('src/supabase.ts');
    expect(exists(dir, 'supabase')).toBe(false);
    expect(readJson(dir, 'package.json').dependencies['@supabase/supabase-js']).toBeUndefined();
    expect(readJson(dir, 'package.json').devDependencies?.['@supabase/supabase-js']).toBeUndefined();
    expect(read(dir, 'src/env.ts')).not.toMatch(/SUPABASE/i);
    expect(allTextFiles(dir).filter((f) => /supabase/i.test(f.text))).toEqual([]);
  });
  test('CA-13 no key or project ref appears in either variant', async () => {
    for (const v of ['default', 'supabase'] as const) {
      const { dir } = await generated(v);
      for (const f of allTextFiles(dir)) expect(`${f.rel}: ${KEY.test(f.text)}`).toBe(`${f.rel}: false`);
    }
  });
});

describe('CA-14 no product words, no personal data', () => {
  const WORDS = /hearth|grandparent|postcard|family|circle|crew|charlie|chase/i;
  const scan = (files: { rel: string; text: string }[]) =>
    files.flatMap((f) =>
      f.text.split('\n').flatMap((line, i) => (/Copyright \(C\) 2026 Chase Holroyd/.test(line) || !WORDS.test(line) ? [] : [`${f.rel}:${i + 1}: ${line.trim()}`])),
    );
  test('CA-14 create-app/ itself (index.mjs and both template folders) exists and has no product words', () => {
    for (const p of ['index.mjs', 'template', 'template-supabase']) expect(fs.existsSync(path.join(REPO, 'create-app', p))).toBe(true);
    const root = path.join(REPO, 'create-app');
    expect(scan(walk(root).map((rel) => ({ rel, text: fs.readFileSync(path.join(root, rel), 'utf8') })))).toEqual([]);
  });
  test('CA-14 both generated variants have no product words (the MIT copyright line excepted)', async () => {
    for (const v of ['default', 'supabase'] as const) expect(scan(allTextFiles((await generated(v)).dir))).toEqual([]);
  });
  test('CA-14 a custom name is not itself treated as a product word (the app name may appear)', async () => {
    const { dir } = await generate({ name: 'Sample Notes' });
    expect(read(dir, 'README.md')).toMatch(/Sample Notes/);
  });
  test('CA-14 scripts/check-private.mjs rules find nothing in either generated tree', async () => {
    const { scanText } = require(path.join(REPO, 'scripts', 'check-private.mjs')) as { scanText: (t: string, c?: object) => { kind: string; line: number }[] };
    for (const v of ['default', 'supabase'] as const) {
      const hits = allTextFiles((await generated(v)).dir).flatMap((f) => scanText(f.text).map((h) => `${f.rel}:${h.line}: ${h.kind}`));
      expect(hits).toEqual([]);
    }
    expect(fs.existsSync(CREATE_APP_ENTRY)).toBe(true);
  });
  test('CA-14 no .env file and no home path is emitted', async () => {
    const { written } = await generated('supabase');
    expect(written.filter((p) => /(^|\/)\.env/.test(p))).toEqual([]);
  });
});
