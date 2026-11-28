// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CH-1, CH-12 (docs), CH-13, CH-14 (docs/product/SPEC-CHAT-LAYER.md): package wiring, headers, words, docs page.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..', '..');
const walk = (d: string): string[] =>
  !existsSync(d) ? [] : readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const chatFiles = () => walk(join(root, 'src', 'chat'));
const docs = () => (existsSync(join(root, 'docs/chat/README.md')) ? readFileSync(join(root, 'docs/chat/README.md'), 'utf8') : '');

describe('CH-1 package wiring', () => {
  it('CH-1 package.json exports ./chat pointing at src/chat/index.ts, and that file exists', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    expect(pkg.exports['./chat']).toEqual({ types: './src/chat/index.ts', default: './src/chat/index.ts' });
    expect(existsSync(join(root, 'src/chat/index.ts'))).toBe(true);
  });
  it('CH-1 every non-test source file under src/chat has the MIT SPDX header and copyright', () => {
    const src = chatFiles().filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
    expect(src.length).toBeGreaterThan(0);
    for (const f of src) {
      const head = readFileSync(f, 'utf8').split('\n').slice(0, 3).join('\n');
      expect(head).toContain('SPDX-License-Identifier: MIT');
      expect(head).toContain('Copyright (C) 2026 Chase Holroyd');
    }
  });
});

describe('CH-12 the fake says it is not secure', () => {
  it('CH-12 the docs page and a source file both say "never for real messages"', () => {
    expect(docs().toLowerCase()).toContain('never for real messages');
    const srcText = chatFiles().filter((f) => !f.includes('__tests__')).map((f) => readFileSync(f, 'utf8').toLowerCase()).join('\n');
    expect(srcText).toContain('never for real messages');
  });
});

describe('CH-13 no product words', () => {
  it('CH-13 src/chat (code, tests) and docs/chat carry no product words', () => {
    const banned = /\b(hearth|family|families|photo|photos|grandparent|grandparents|gammy|pawpaw)\b/i;
    const files = [...chatFiles().filter((f) => !f.endsWith('files.test.ts') && !f.endsWith('chat.test.ts')), ...walk(join(root, 'docs/chat'))];
    expect(chatFiles().filter((f) => !f.includes('__tests__')).length).toBeGreaterThan(0);
    expect(existsSync(join(root, 'docs/chat/README.md'))).toBe(true);
    for (const f of files) expect(readFileSync(f, 'utf8')).not.toMatch(banned);
  });
});

describe('CH-14 docs page', () => {
  it('CH-14 docs/chat/README.md covers the three pieces, a messenger example, do and dont, and why cores stay separate', () => {
    const d = docs().toLowerCase();
    expect(d.length).toBeGreaterThan(0);
    for (const w of ['transport', 'registry', 'fake', 'messenger', 'do', "don't", 'licence', 'agpl']) expect(d).toContain(w);
    expect(d).toContain('```');
  });
});
