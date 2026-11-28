// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MG-1, MG-12 (docs), MG-13, MG-14 (docs/product/SPEC-MESSENGER-LAYER.md): package wiring, headers, words, docs page.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..', '..');
const walk = (d: string): string[] =>
  !existsSync(d) ? [] : readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const messengerFiles = () => walk(join(root, 'src', 'messenger'));
const docs = () => (existsSync(join(root, 'docs/messenger/README.md')) ? readFileSync(join(root, 'docs/messenger/README.md'), 'utf8') : '');

describe('MG-1 package wiring', () => {
  it('MG-1 package.json exports ./messenger pointing at src/messenger/index.ts, and that file exists', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    expect(pkg.exports['./messenger']).toEqual({ types: './src/messenger/index.ts', default: './src/messenger/index.ts' });
    expect(existsSync(join(root, 'src/messenger/index.ts'))).toBe(true);
  });
  it('MG-1 every non-test source file under src/messenger has the MIT SPDX header and copyright', () => {
    const src = messengerFiles().filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
    expect(src.length).toBeGreaterThan(0);
    for (const f of src) {
      const head = readFileSync(f, 'utf8').split('\n').slice(0, 3).join('\n');
      expect(head).toContain('SPDX-License-Identifier: MIT');
      expect(head).toContain('Copyright (C) 2026 Chase Holroyd');
    }
  });
});

describe('MG-12 the fake says it is not secure', () => {
  it('MG-12 the docs page and a source file both say "never for real messages"', () => {
    expect(docs().toLowerCase()).toContain('never for real messages');
    const srcText = messengerFiles().filter((f) => !f.includes('__tests__')).map((f) => readFileSync(f, 'utf8').toLowerCase()).join('\n');
    expect(srcText).toContain('never for real messages');
  });
});

describe('MG-13 no product words', () => {
  it('MG-13 src/messenger (code, tests) and docs/messenger carry no product words', () => {
    const banned = /\b(hearth|family|families|photo|photos|grandparent|grandparents|gammy|pawpaw)\b/i;
    const files = [...messengerFiles().filter((f) => !f.endsWith('files.test.ts') && !f.endsWith('messenger.test.ts')), ...walk(join(root, 'docs/messenger'))];
    expect(messengerFiles().filter((f) => !f.includes('__tests__')).length).toBeGreaterThan(0);
    expect(existsSync(join(root, 'docs/messenger/README.md'))).toBe(true);
    for (const f of files) expect(readFileSync(f, 'utf8')).not.toMatch(banned);
  });
});

describe('MG-14 docs page', () => {
  it('MG-14 docs/messenger/README.md covers the three pieces, a messenger example, do and dont, the engine and its not-audited warning', () => {
    const d = docs().toLowerCase();
    expect(d.length).toBeGreaterThan(0);
    for (const w of ['transport', 'registry', 'fake', 'messenger', 'do', "don't", 'not externally audited', 'relay', 'roster', 'store', 'math.random']) expect(d).toContain(w);
    expect(d).toContain('```');
  });
});
