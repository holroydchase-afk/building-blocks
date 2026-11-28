// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CA-1..CA-4: the copier, substitution, input validation and the refuse-to-overwrite rule (SPEC-CREATE-APP).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { cleanTmp, exists, failure, generate, loadCreateApp, read, readJson, snapshotDir, tmpDir, walk } from './helpers';

afterAll(cleanTmp);

const REQUIRED = [
  'package.json', 'App.tsx', 'app.json', 'tsconfig.json', 'eslint.config.mjs', '.prettierrc',
  '.github/workflows/ci.yml', 'README.md', 'HANDOFF.md', 'CLAUDE.md', 'src/env.ts', 'src/screens/HomeScreen.tsx',
];

describe('CA-1 creates the standard-stack files', () => {
  test('CA-1 writes every required file into a missing target and returns the written paths', async () => {
    const { dir, written } = await generate();
    for (const f of REQUIRED) expect(exists(dir, f)).toBe(true);
    expect(walk(dir).filter((f) => /\.test\.tsx$/.test(f))).toHaveLength(1);
    expect([...written].sort()).toEqual(walk(dir));
  });
  test('CA-1 accepts an existing empty directory', async () => {
    const createApp = await loadCreateApp();
    const dir = tmpDir();
    const written = await createApp({ target: dir, name: 'Sample Notes' });
    expect(written.length).toBeGreaterThan(REQUIRED.length - 1);
    expect(exists(dir, 'package.json')).toBe(true);
  });
  test('CA-1 creates missing parent folders of the target', async () => {
    const createApp = await loadCreateApp();
    const dir = path.join(tmpDir(), 'a', 'b', 'app');
    await createApp({ target: dir, name: 'Sample Notes' });
    expect(exists(dir, 'App.tsx')).toBe(true);
  });
  test('CA-1 trailing-slash target works and the returned paths are relative, "/"-separated and stay inside the target', async () => {
    const createApp = await loadCreateApp();
    const dir = path.join(tmpDir(), 'app');
    const written = await createApp({ target: dir + '/', name: 'Sample Notes' });
    expect(exists(dir, 'package.json')).toBe(true);
    for (const p of written) {
      expect(p).not.toContain('\\');
      expect(p).not.toContain('//');
      expect(path.isAbsolute(p)).toBe(false);
      expect(p.split('/')).not.toContain('..');
    }
    expect([...written].sort()).toEqual(walk(dir));
  });
});

describe('CA-2 substitution', () => {
  test('CA-2 derives slug and bundle id from the name and leaves no placeholder in any file', async () => {
    for (const supabase of [false, true]) {
      const { dir } = await generate({ supabase });
      const pkg = readJson(dir, 'package.json');
      const app = readJson(dir, 'app.json');
      const expo = app.expo ?? app;
      expect(pkg.name).toBe('sample-notes');
      expect(expo.name).toBe('Sample Notes');
      expect(expo.slug).toBe('sample-notes');
      expect(expo.ios.bundleIdentifier).toBe('com.example.samplenotes');
      expect(expo.android.package).toBe('com.example.samplenotes');
      for (const f of walk(dir)) expect(read(dir, f)).not.toMatch(/__APP_NAME__|__APP_SLUG__|__BUNDLE_ID__/);
    }
  });
  test('CA-2 explicit slug and bundle id win over the derived ones', async () => {
    const { dir } = await generate({ slug: 'notes-two', bundleId: 'org.acme.notestwo' });
    const expo = readJson(dir, 'app.json').expo ?? readJson(dir, 'app.json');
    expect(readJson(dir, 'package.json').name).toBe('notes-two');
    expect(expo.slug).toBe('notes-two');
    expect(expo.ios.bundleIdentifier).toBe('org.acme.notestwo');
    expect(expo.android.package).toBe('org.acme.notestwo');
  });
  test.each(['Sample & Notes', 'The "Best" Notes', "Bob's <Notes>", 'Back\\slash Notes', 'Cost $& Co'])(
    'CA-2 name %j is escaped: app.json and package.json still parse and carry the name verbatim',
    async (name) => {
      const { dir } = await generate({ name });
      const app = readJson(dir, 'app.json');
      expect((app.expo ?? app).name).toBe(name);
      const slug = readJson(dir, 'package.json').name as string;
      expect(slug).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(readJson(dir, 'package.json')).toBeTruthy();
    },
  );
  test('CA-2 "Sample & Notes" derives slug "sample-notes" (symbols dropped, runs collapsed)', async () => {
    const { dir } = await generate({ name: 'Sample & Notes' });
    expect(readJson(dir, 'package.json').name).toBe('sample-notes');
  });
});

describe('CA-3 bad input is rejected before anything is written', () => {
  const cases: [string, Record<string, string>, RegExp][] = [
    ['empty name', { name: '' }, /name/i],
    ['whitespace-only name', { name: '   ' }, /name/i],
    ['slug with a space', { slug: 'Bad Slug' }, /slug/i],
    ['slug with a leading digit', { slug: '1app' }, /slug/i],
    ['slug with a leading dash', { slug: '-app' }, /slug/i],
    ['slug with an underscore', { slug: 'my_app' }, /slug/i],
    ['bundle id without dots', { bundleId: 'notvalid' }, /bundle/i],
    ['bundle id with an empty segment', { bundleId: 'com..app' }, /bundle/i],
    ['bundle id with a trailing dot', { bundleId: 'com.example.' }, /bundle/i],
    ['name with a leading digit and no slug (derived slug is invalid)', { name: '1Password Clone' }, /slug/i],
  ];
  test.each(cases)('CA-3 %s throws naming the field and the target does not exist', async (_label, extra, field) => {
    const createApp = await loadCreateApp();
    const dir = path.join(tmpDir(), 'app');
    const err = await failure(() => createApp({ target: dir, name: 'Sample Notes', ...extra }));
    expect(err.message).toMatch(field);
    expect(fs.existsSync(dir)).toBe(false);
  });
  test('CA-3 an existing empty target dir is left empty after a validation error', async () => {
    const createApp = await loadCreateApp();
    const dir = tmpDir();
    await failure(() => createApp({ target: dir, name: 'Sample Notes', slug: 'Bad Slug' }));
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});

describe('CA-4 refuses to overwrite', () => {
  test('CA-4 a target holding keep.txt throws and leaves it byte-identical with 1 entry', async () => {
    const createApp = await loadCreateApp();
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'keep.txt'), Buffer.from([0, 1, 2, 255]));
    const before = snapshotDir(dir);
    await failure(() => createApp({ target: dir, name: 'Sample Notes' }));
    expect(fs.readdirSync(dir)).toEqual(['keep.txt']);
    expect(snapshotDir(dir)).toEqual(before);
  });
  test('CA-4 a hidden file also counts as non-empty', async () => {
    const createApp = await loadCreateApp();
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, '.env'), 'X=1');
    await failure(() => createApp({ target: dir, name: 'Sample Notes' }));
    expect(fs.readdirSync(dir)).toEqual(['.env']);
  });
  test('CA-4 a target that is an existing file throws and the file is untouched', async () => {
    const createApp = await loadCreateApp();
    const file = path.join(tmpDir(), 'afile');
    fs.writeFileSync(file, 'hello');
    await failure(() => createApp({ target: file, name: 'Sample Notes' }));
    expect(fs.readFileSync(file, 'utf8')).toBe('hello');
    expect(fs.statSync(file).isFile()).toBe(true);
  });
  test('CA-4 running twice into the same target fails the second time and changes nothing', async () => {
    const createApp = await loadCreateApp();
    const dir = path.join(tmpDir(), 'app');
    await createApp({ target: dir, name: 'Sample Notes' });
    const before = snapshotDir(dir);
    await failure(() => createApp({ target: dir, name: 'Sample Notes' }));
    expect(snapshotDir(dir)).toEqual(before);
  });
  test('CA-4 a second run with --supabase after one without is refused and adds no supabase files', async () => {
    const createApp = await loadCreateApp();
    const dir = path.join(tmpDir(), 'app');
    await createApp({ target: dir, name: 'Sample Notes' });
    const before = snapshotDir(dir);
    await failure(() => createApp({ target: dir, name: 'Sample Notes', supabase: true }));
    expect(snapshotDir(dir)).toEqual(before);
    expect(exists(dir, 'src/supabase.ts')).toBe(false);
  });
  test('CA-4 a symlink to a non-empty directory is refused and the real directory is unchanged', async () => {
    const createApp = await loadCreateApp();
    const real = tmpDir();
    fs.writeFileSync(path.join(real, 'keep.txt'), 'keep');
    const link = path.join(tmpDir(), 'link');
    fs.symlinkSync(real, link, 'dir');
    await failure(() => createApp({ target: link, name: 'Sample Notes' }));
    expect(fs.readdirSync(real)).toEqual(['keep.txt']);
    expect(fs.readFileSync(path.join(real, 'keep.txt'), 'utf8')).toBe('keep');
  });
  test('CA-4 a symlink to a missing path (dangling) does not write through it', async () => {
    const createApp = await loadCreateApp();
    const parent = tmpDir();
    const missing = path.join(parent, 'elsewhere');
    const link = path.join(parent, 'link');
    fs.symlinkSync(missing, link, 'dir');
    await failure(() => createApp({ target: link, name: 'Sample Notes' }));
    expect(fs.existsSync(missing)).toBe(false);
  });
});
