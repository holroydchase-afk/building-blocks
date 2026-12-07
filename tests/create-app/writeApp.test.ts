// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// WA-1..WA-6: writeApp (coverage gap, createApp.ts lines 58-66) and the createApp option checks that were still unpinned.
import fs from 'fs';
import path from 'path';
import { createApp, writeApp } from '../../src/create-app/createApp';
import { tmp } from './helpers';

describe('writeApp', () => {
  it('WA-1 writes every file into a new folder, creating subfolders', () => {
    const out = path.join(tmp(), 'new-app');
    writeApp({ files: { 'a.txt': 'A', 'src/deep/b.txt': 'B' } }, out);
    expect(fs.readFileSync(path.join(out, 'a.txt'), 'utf8')).toBe('A');
    expect(fs.readFileSync(path.join(out, 'src/deep/b.txt'), 'utf8')).toBe('B');
  });
  it('WA-2 accepts an existing empty folder', () => {
    const out = tmp();
    writeApp({ files: { 'a.txt': 'A' } }, out);
    expect(fs.existsSync(path.join(out, 'a.txt'))).toBe(true);
  });
  it('WA-3 shell scripts keep their executable bit; other files do not get it', () => {
    const out = tmp();
    writeApp({ files: { 'run.sh': '#!/bin/sh\n', 'a.txt': 'A' } }, out);
    expect(fs.statSync(path.join(out, 'run.sh')).mode & 0o777).toBe(0o755);
    expect(fs.statSync(path.join(out, 'a.txt')).mode & 0o111).toBe(0);
  });
  it('WA-4 refuses a folder that already holds anything and leaves it untouched', () => {
    const out = tmp();
    fs.writeFileSync(path.join(out, 'keep.txt'), 'mine');
    expect(() => writeApp({ files: { 'a.txt': 'A' } }, out)).toThrow(/already exists and is not empty/);
    expect(fs.readdirSync(out)).toEqual(['keep.txt']);
    expect(fs.readFileSync(path.join(out, 'keep.txt'), 'utf8')).toBe('mine');
  });
  it('WA-5 refuses when the target path is a file', () => {
    const f = path.join(tmp(), 'file.txt');
    fs.writeFileSync(f, 'x');
    expect(() => writeApp({ files: { 'a.txt': 'A' } }, f)).toThrow(/not empty/);
    expect(fs.readFileSync(f, 'utf8')).toBe('x');
  });
  it('WA-6 refuses an empty file list and writes nothing', () => {
    const out = path.join(tmp(), 'never');
    expect(() => writeApp({ files: {} }, out)).toThrow(/Nothing to write/);
    expect(fs.existsSync(out)).toBe(false);
  });
});

describe('createApp options', () => {
  it('WA-7 an unknown token in a template names the token and the file', () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 'x.txt'), 'hello {{nope}}');
    expect(() => createApp({ name: 'Sample App', templateDir: dir })).toThrow(/Unknown token \{\{nope\}\} in template file x\.txt/);
  });
  it('WA-8 a missing template folder is a clear error', () => {
    expect(() => createApp({ name: 'Sample App', templateDir: path.join(tmp(), 'absent') })).toThrow(/template folder was not found/);
  });
  it('WA-9 slug is derived: spaces and punctuation collapse, a leading digit gets an app- prefix', () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, 's.txt'), '{{slug}}');
    expect(createApp({ name: 'Sample  App.', templateDir: dir }).files['s.txt']).toBe('sample-app');
    expect(createApp({ name: '2nd Try', templateDir: dir }).files['s.txt']).toBe('app-2nd-try');
  });
  it('WA-10 bad slug, bad libDependency and a non-string name are rejected naming the option', () => {
    expect(() => createApp({ name: 'A', slug: 'Bad Slug' })).toThrow(/Bad option "slug"/);
    expect(() => createApp({ name: 'A', slug: 'trailing-' })).toThrow(/Bad option "slug"/);
    expect(() => createApp({ name: 'A', libDependency: 'x"y' })).toThrow(/Bad option "libDependency"/);
    expect(() => createApp({ name: 'A', libDependency: '  ' })).toThrow(/Bad option "libDependency"/);
    expect(() => createApp({ name: 'x'.repeat(61) })).toThrow(/Bad option "name"/);
    expect(() => createApp({ name: 'a/b' })).toThrow(/Bad option "name"/);
    expect(() => createApp({ name: undefined as unknown as string })).toThrow(/Bad option "name"/);
  });
});
