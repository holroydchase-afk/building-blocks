// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CLI-3..CLI-11, CLI-13 (add half), CLI-19 (docs/product/SPEC-COPY-IN-CLI.md). Written first (red) by qa-tdd, M1.1: cli/ does not exist yet.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import {
  BUILTIN, entries, hash, listNames, makeApp, makePkg, pkgOf, resolveRel, ROOT, run, SKIP, specifiers, SRC, tmp, tree,
} from './helpers';
import { linkNodeModules } from '../create-app/helpers';

const DIR = 'src/building-blocks';
const copied = (app: string) => tree(path.join(app, DIR));
const initApp = (src = true) => {
  const app = makeApp({ src });
  expect(run(['init'], app).status).toBe(0);
  return app;
};

// One app with every exported component added, shared by the "every component" tests (CLI-5, CLI-7, CLI-13).
let all: { app: string; names: string[]; r: ReturnType<typeof run> } | undefined;
const addAll = () => {
  if (all) return all;
  const app = initApp();
  const listed = run(['list'], app);
  expect(listed.status).toBe(0);
  const names = listNames(listed.out);
  expect(names.length).toBeGreaterThan(40);
  all = { app, names, r: run(['add', ...names], app, { timeout: 120000 }) };
  return all;
};

describe('CLI-3 add Badge copies kit.tsx and its closure, and the copy typechecks', () => {
  it('CLI-3 add Badge copies native/kit.tsx and says kit.tsx holds many components', () => {
    const app = initApp();
    const r = run(['add', 'Badge'], app);
    expect(r.status).toBe(0);
    expect(fs.existsSync(path.join(app, DIR, 'native', 'kit.tsx'))).toBe(true);
    expect(r.out).toMatch(/kit\.tsx holds \d+ components, copying all/);
    expect(r.out).toMatch(/building-blocks\/native\/kit|native\/kit/);
  });
  it('CLI-3 every relative import in the copied tree resolves to a copied file', () => {
    const app = initApp();
    expect(run(['add', 'Badge'], app).status).toBe(0);
    const root = path.join(app, DIR);
    const files = Object.entries(tree(root)).filter(([f]) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(8);
    const unresolved = files.flatMap(([f, c]) => specifiers(c).filter((s) => s.startsWith('.') && !resolveRel(root, f, s)).map((s) => `${f} -> ${s}`));
    expect(unresolved).toEqual([]);
  });
  it('CLI-3 the copied tree typechecks with the repo tsconfig settings (tsc, strict, noUncheckedIndexedAccess)', () => {
    const app = initApp();
    expect(run(['add', 'Badge'], app).status).toBe(0);
    linkNodeModules(app);
    fs.writeFileSync(path.join(app, 'tsconfig.json'), JSON.stringify({
      extends: 'expo/tsconfig.base',
      compilerOptions: { strict: true, noUncheckedIndexedAccess: true, noImplicitOverride: true, types: ['jest', 'node'], jsx: 'react-jsx', noEmit: true, skipLibCheck: true },
      include: [DIR],
    }));
    const tsc = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
    expect(fs.existsSync(tsc)).toBe(true);
    const r = spawnSync(process.execPath, [tsc, '-p', path.join(app, 'tsconfig.json')], { cwd: app, encoding: 'utf8', timeout: 200000 });
    expect({ status: r.status, out: r.stdout.slice(0, 600) }).toEqual({ status: 0, out: '' });
  }, 240000);
});

describe('CLI-4 the closure crosses layers', () => {
  it('CLI-4 add DatePicker also copies app-kit/dateMath and app-kit/dayPicker', () => {
    const app = initApp();
    expect(run(['add', 'DatePicker'], app).status).toBe(0);
    const files = Object.keys(copied(app));
    expect(files).toEqual(expect.arrayContaining(['app-kit/dateMath.ts', 'app-kit/dayPicker.ts', 'native/components/DatePicker.tsx']));
  });
  it('CLI-4 add Select copies native/components/_internal/anchor', () => {
    const app = initApp();
    expect(run(['add', 'Select'], app).status).toBe(0);
    expect(Object.keys(copied(app))).toEqual(expect.arrayContaining(['native/components/Select.tsx', 'native/components/_internal/anchor.ts']));
  });
  it('CLI-4 add Select does not drag in unrelated components (owning only what you add)', () => {
    const app = initApp();
    run(['add', 'Select'], app);
    const files = Object.keys(copied(app));
    expect(files).not.toContain('native/components/DatePicker.tsx');
    expect(files).not.toContain('native/components/Accordion.tsx');
    expect(files).not.toContain('native/index.ts'); // no barrel
  });
  it('CLI-4 add prints the import path to use', () => {
    const r = run(['add', 'Select'], initApp());
    expect(r.out).toMatch(/import .*Select.*from|from ['"].*building-blocks\/native\/components\/Select/);
  });
});

describe('CLI-5 never copied: tests, stories, fixtures, mocks', () => {
  it('CLI-5 add every exported component: exit 0 and 0 copied paths match the exclusions', () => {
    const { app, r } = addAll();
    expect(r.status).toBe(0);
    const files = Object.keys(copied(app));
    expect(files.length).toBeGreaterThan(40);
    expect(files.filter((f) => SKIP.test(f))).toEqual([]);
  });
  it('CLI-5 a planted __tests__, stories, fixtures and mocks file next to a closure file is not copied (walker, not allowlist)', () => {
    const pkg = makePkg();
    const dir = path.join(pkg, 'src', 'native', 'components', '_internal');
    fs.mkdirSync(path.join(dir, '__tests__'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'fixtures'), { recursive: true });
    fs.mkdirSync(path.join(dir, '__mocks__'), { recursive: true });
    const hdr = '// SPDX-License-Identifier: MIT\n// Copyright (C) 2026 Chase Holroyd\n';
    fs.writeFileSync(path.join(dir, '__tests__', 'anchor.test.ts'), `${hdr}export {};\n`);
    fs.writeFileSync(path.join(dir, 'fixtures', 'x.ts'), `${hdr}export const x = 1;\n`);
    fs.writeFileSync(path.join(dir, '__mocks__', 'y.ts'), `${hdr}export const y = 1;\n`);
    fs.writeFileSync(path.join(dir, 'anchor.stories.tsx'), `${hdr}export {};\n`);
    // anchor.ts imports a fixture and a test helper: the walker must still refuse them rather than copy them.
    fs.appendFileSync(path.join(dir, 'anchor.ts'), "\nimport './fixtures/x';\nimport './__mocks__/y';\n");
    const app = initApp();
    const r = run(['add', 'Select'], app, { bin: path.join(pkg, 'cli', 'bin.mjs') });
    expect(Object.keys(copied(app)).filter((f) => SKIP.test(f))).toEqual([]);
    expect(typeof r.status).toBe('number');
  });
  it('CLI-5 a component with no docs page still adds, and list marks it "no docs page"', () => {
    const app = initApp();
    const listed = run(['list'], app).out.split('\n');
    const undocumented = listNames(listed.join('\n')).filter((n) => !fs.existsSync(path.join(ROOT, 'docs', 'components', `${n}.md`)) && /^[A-Z]/.test(n));
    expect(undocumented.length).toBeGreaterThan(0);
    const name = undocumented[0]!;
    expect(listed.find((l) => l.trim().startsWith(name))).toMatch(/no docs page/);
    expect(run(['add', name], app).status).toBe(0);
  });
});

describe('CLI-6 platform twins travel with the file', () => {
  it('CLI-6 a planted .web.ts and .native.ts next to anchor.ts are both copied when Select is added', () => {
    const pkg = makePkg();
    const dir = path.join(pkg, 'src', 'native', 'components', '_internal');
    const hdr = '// SPDX-License-Identifier: MIT\n// Copyright (C) 2026 Chase Holroyd\n';
    fs.writeFileSync(path.join(dir, 'anchor.web.ts'), `${hdr}export const web = true;\n`);
    fs.writeFileSync(path.join(dir, 'anchor.native.ts'), `${hdr}export const native = true;\n`);
    const app = initApp();
    const r = run(['add', 'Select'], app, { bin: path.join(pkg, 'cli', 'bin.mjs') });
    expect(r.status).toBe(0);
    const files = Object.keys(copied(app));
    expect(files).toEqual(expect.arrayContaining(['native/components/_internal/anchor.ts', 'native/components/_internal/anchor.web.ts', 'native/components/_internal/anchor.native.ts']));
  });
  it('CLI-6 a .ios twin of app-kit/dateMath (a file reached across layers) is copied with it', () => {
    const pkg = makePkg();
    const hdr = '// SPDX-License-Identifier: MIT\n// Copyright (C) 2026 Chase Holroyd\n';
    const dir = path.join(pkg, 'src', 'app-kit');
    fs.writeFileSync(path.join(dir, 'dateMath.ios.ts'), `${hdr}export const ios = true;\n`);
    const app = initApp();
    expect(run(['add', 'DatePicker'], app, { bin: path.join(pkg, 'cli', 'bin.mjs') }).status).toBe(0);
    expect(Object.keys(copied(app))).toEqual(expect.arrayContaining(['app-kit/dateMath.ts', 'app-kit/dateMath.ios.ts']));
  });
});

describe('CLI-7 no closure file imports the package itself', () => {
  it('CLI-7 across every exported component, 0 copied files import @holroyd/building-blocks', () => {
    const { app, r } = addAll();
    expect(r.status).toBe(0);
    const files = Object.entries(copied(app));
    expect(files.length).toBeGreaterThan(40);
    expect(files.filter(([, c]) => specifiers(c).some((s) => s.startsWith('@holroyd/building-blocks'))).map(([f]) => f)).toEqual([]);
  });
  it('CLI-7 a planted self-import in a temp copy of src: exit 1, the file is named, nothing is copied for it', () => {
    const pkg = makePkg();
    const rel = 'native/components/_internal/anchor.ts';
    fs.appendFileSync(path.join(pkg, 'src', rel), "\nimport { Txt } from '@holroyd/building-blocks/native';\nexport const _t = Txt;\n");
    const app = initApp();
    const before = hash(app);
    const r = run(['add', 'Select'], app, { bin: path.join(pkg, 'cli', 'bin.mjs') });
    expect(r.status).toBe(1);
    expect(r.out).toContain('anchor.ts');
    expect(hash(app)).toBe(before);
  });
});

describe('CLI-8 the expo install line', () => {
  it('CLI-8 add Screen prints one `npx expo install` line with react-native-safe-area-context and without react or react-native', () => {
    const app = initApp();
    const r = run(['add', 'Screen'], app);
    expect(r.status).toBe(0);
    const lines = r.out.split('\n').filter((l) => /expo install/.test(l));
    expect(lines).toHaveLength(1);
    const pkgs = lines[0]!.replace(/^.*expo install\s*/, '').trim().split(/\s+/);
    expect(pkgs).toContain('react-native-safe-area-context');
    expect(pkgs).not.toContain('react');
    expect(pkgs).not.toContain('react-native');
  });
  it('CLI-8 the line lists exactly the bare imports of the copied closure (minus react and react-native)', () => {
    const app = initApp();
    const r = run(['add', 'DatePicker', 'Select'], app);
    expect(r.status).toBe(0);
    const root = path.join(app, DIR);
    const expected = [...new Set(Object.entries(tree(root)).filter(([f]) => /\.(ts|tsx)$/.test(f)).flatMap(([, c]) => specifiers(c)).filter((s) => !s.startsWith('.') && !s.startsWith('node:')).map(pkgOf).filter((p) => !BUILTIN.has(p)))].sort();
    const line = r.out.split('\n').find((l) => /expo install/.test(l)) ?? '';
    const got = line.replace(/^.*expo install\s*/, '').trim().split(/\s+/).filter(Boolean).sort();
    expect(expected.length).toBeGreaterThan(0);
    expect(got).toEqual(expected);
  });
  it('CLI-8 no child process runs: a fake npx/npm/expo on PATH is never called', () => {
    const bin = tmp('cli-fakebin-');
    const marker = path.join(bin, 'CALLED');
    for (const n of ['npx', 'npm', 'expo', 'yarn', 'pnpm']) {
      fs.writeFileSync(path.join(bin, n), `#!/bin/sh\necho ${n} >> "${marker}"\nexit 0\n`, { mode: 0o755 });
    }
    const app = initApp();
    const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}` };
    expect(run(['init'], app, { env }).status).toBe(0);
    expect(run(['add', 'Screen'], app, { env }).status).toBe(0);
    expect(fs.existsSync(marker)).toBe(false);
  });
});

describe('CLI-9 add is idempotent and never clobbers an edit', () => {
  it('CLI-9 a second add Badge writes 0 files and says "0 written, N identical"', () => {
    const app = initApp();
    expect(run(['add', 'Badge'], app).status).toBe(0);
    const before = hash(app);
    const r = run(['add', 'Badge'], app);
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/\b0 written, [1-9]\d* identical/);
    expect(hash(app)).toBe(before);
  });
  it('CLI-9 an edited copy is kept and listed; --overwrite restores the source byte for byte', () => {
    const app = initApp();
    run(['add', 'Badge'], app);
    const file = path.join(app, DIR, 'native', 'kit.tsx');
    const original = fs.readFileSync(path.join(SRC, 'native', 'kit.tsx'), 'utf8');
    expect(fs.readFileSync(file, 'utf8')).toBe(original);
    fs.appendFileSync(file, '\n// my edit\n');
    const edited = fs.readFileSync(file, 'utf8');
    const kept = run(['add', 'Badge'], app);
    expect(kept.status).toBe(0);
    expect(fs.readFileSync(file, 'utf8')).toBe(edited);
    expect(kept.out).toContain('kit.tsx');
    expect(kept.out).toMatch(/kept|differ|skipped|--overwrite/i);
    const over = run(['add', 'Badge', '--overwrite'], app);
    expect(over.status).toBe(0);
    expect(fs.readFileSync(file, 'utf8')).toBe(original);
  });
  it('CLI-9 --overwrite changes only files that differ (an untouched copy keeps its content)', () => {
    const app = initApp();
    run(['add', 'Select'], app);
    const edited = path.join(app, DIR, 'native', 'components', 'Select.tsx');
    fs.appendFileSync(edited, '\n// edit\n');
    run(['add', 'Select', '--overwrite'], app);
    expect(fs.readFileSync(edited, 'utf8')).toBe(fs.readFileSync(path.join(SRC, 'native', 'components', 'Select.tsx'), 'utf8'));
  });
});

describe('CLI-10 --dry-run', () => {
  it('CLI-10 prints the file list and leaves the tree byte-identical (hash before and after)', () => {
    const app = initApp();
    const before = hash(app);
    const entriesBefore = entries(app);
    const r = run(['add', 'DatePicker', '--dry-run'], app);
    expect(r.status).toBe(0);
    expect(r.out).toContain('native/components/DatePicker.tsx');
    expect(r.out).toContain('app-kit/dateMath');
    expect(hash(app)).toBe(before);
    expect(entries(app)).toEqual(entriesBefore);
  });
  it('CLI-10 --dry-run with --overwrite over an edited file still writes nothing', () => {
    const app = initApp();
    run(['add', 'Badge'], app);
    fs.appendFileSync(path.join(app, DIR, 'native', 'kit.tsx'), '\n// edit\n');
    const before = hash(app);
    expect(run(['add', 'Badge', '--overwrite', '--dry-run'], app).status).toBe(0);
    expect(hash(app)).toBe(before);
  });
});

describe('CLI-11 add errors', () => {
  it('CLI-11 add Buton: exit 1, suggests Button, writes 0 files', () => {
    const app = initApp();
    const before = hash(app);
    const r = run(['add', 'Buton'], app);
    expect(r.status).toBe(1);
    expect(r.out).toContain('Button');
    expect(hash(app)).toBe(before);
  });
  it('CLI-11 suggests at most 3 names', () => {
    const r = run(['add', 'Buton'], initApp());
    const m = /did you mean:?\s*([^\n]*)/i.exec(r.out);
    expect(m).not.toBeNull();
    expect(m![1]!.split(/[,\s?]+/).filter((w) => /^[A-Z]/.test(w)).length).toBeLessThanOrEqual(3);
  });
  it('CLI-11 one unknown name among valid ones: exit 1 and nothing is written for the valid ones either', () => {
    const app = initApp();
    const before = hash(app);
    expect(run(['add', 'Badge', 'Nope'], app).status).toBe(1);
    expect(hash(app)).toBe(before);
  });
  it('CLI-11 add before init: exit 1, "run init first", 0 files written', () => {
    const app = makeApp();
    const before = entries(app);
    const r = run(['add', 'Badge'], app);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/run init first/i);
    expect(entries(app)).toEqual(before);
  });
});

describe('CLI-19 add with no names, list with nothing', () => {
  it('CLI-19 add with no names: exit 1, usage printed, 0 files written', () => {
    const app = initApp();
    const before = hash(app);
    const r = run(['add'], app);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/usage/i);
    expect(r.out).toMatch(/add/);
    expect(hash(app)).toBe(before);
  });
  it('CLI-19 add with only flags (no names): exit 1 with usage, 0 files written', () => {
    const app = initApp();
    const before = hash(app);
    const r = run(['add', '--dry-run'], app);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/usage/i);
    expect(hash(app)).toBe(before);
  });
  it('CLI-19 list on a registry with 0 exports (temp copy, src/native/index.ts empty): prints "0 components", exit 0', () => {
    const pkg = makePkg();
    fs.writeFileSync(path.join(pkg, 'src', 'native', 'index.ts'), '// SPDX-License-Identifier: MIT\n// Copyright (C) 2026 Chase Holroyd\n');
    const r = run(['list'], tmp('cli-list-'), { bin: path.join(pkg, 'cli', 'bin.mjs') });
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/\b0 components\b/);
  });
  it('CLI-19 list on the real registry prints names, including Badge, Button, DatePicker, Select, and a count', () => {
    const r = run(['list'], tmp('cli-list-'));
    expect(r.status).toBe(0);
    expect(listNames(r.out)).toEqual(expect.arrayContaining(['Badge', 'Button', 'DatePicker', 'Select', 'Screen']));
    expect(r.out).toMatch(/\b[1-9]\d* components\b/);
  });
});

describe('CLI-13 every added file keeps its SPDX header', () => {
  it('CLI-13 after adding every component, line 1 is the SPDX line and line 2 the Copyright line in every copied file', () => {
    const { app, r } = addAll();
    expect(r.status).toBe(0);
    const files = Object.entries(copied(app));
    expect(files.length).toBeGreaterThan(40);
    const bad = files.filter(([, c]) => { const [a, b] = c.split('\n'); return a !== '// SPDX-License-Identifier: MIT' || !/^\/\/ Copyright \(C\) 20\d\d Chase Holroyd$/.test(b ?? ''); }).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
