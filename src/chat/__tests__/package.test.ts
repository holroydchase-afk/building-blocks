// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CH-1, CH-2 (docs/product/SPEC-CHAT-LAYER.md), written first, red, by qa-tdd.
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as chat from '../index';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const CHAT = path.join(ROOT, 'src', 'chat');
const walk = (d: string): string[] => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const files = () => walk(CHAT).filter((f) => /\.(ts|tsx|md|mdx)$/.test(f));
const sources = () => files().filter((f) => !f.includes('__tests__'));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { exports: Record<string, unknown>; dependencies?: Record<string, string> };

// Words are assembled from pieces so this file stays clean for its own scan.
const BAD = new RegExp(['hear' + 'th', 'grand' + 'parent', 'post' + 'card', '\\bfam' + 'ily\\b', '\\bcir' + 'cles?\\b', '\\bpho' + 'tos?\\b', '\\bvid' + 'eos?\\b', 'gluest' + 'ack', 'fet' + 'ch\\b', 'XMLHttp' + 'Request', 'Web' + 'Socket', 'process\\.' + 'env'].join('|'), 'i');
const strip = (l: string) => l.replace(new RegExp('font[-_. ]?fam' + 'ily', 'gi'), '');

describe('CH-1 package and scope', () => {
  it('CH-1 exports has ./chat with one entry src/chat/index.ts and no ./chat/testing', () => {
    expect(pkg.exports['./chat']).toEqual({ types: './src/chat/index.ts', default: './src/chat/index.ts' });
    expect(Object.keys(pkg.exports)).not.toContain('./chat/testing');
  });
  it('CH-1 every file in src/chat starts with the MIT SPDX header and the copyright', () => {
    expect(sources().length).toBeGreaterThan(0);
    for (const f of files()) {
      const head = fs.readFileSync(f, 'utf8').split('\n').slice(0, 2);
      expect({ f: path.relative(ROOT, f), head }).toEqual({ f: path.relative(ROOT, f), head: ['// SPDX-License-Identifier: MIT', expect.stringMatching(/^\/\/ Copyright \(C\) \d{4} Chase Holroyd$/)] });
    }
  });
  it('CH-1 the fake adapter is exported from the entry and says it is never for real use', () => {
    expect(typeof chat.createFakeChatAdapter).toBe('function');
    expect(sources().some((f) => /never for real use/i.test(fs.readFileSync(f, 'utf8')))).toBe(true);
  });
});

describe('CH-2 no product words, no network, no new dependency', () => {
  it('CH-2 src/chat (sources, tests, stories) and docs/chat have 0 matches', () => {
    const all = [...files(), ...walk(path.join(ROOT, 'docs', 'chat'))];
    expect(sources().length).toBeGreaterThan(0);
    const hits: string[] = [];
    for (const f of all) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (BAD.test(strip(l))) hits.push(`${path.relative(ROOT, f)}:${i + 1}`); });
    expect(hits).toEqual([]);
  });
  it('CH-2 package.json dependencies are unchanged from HEAD', () => {
    const head = JSON.parse(execSync('git show HEAD:package.json', { cwd: ROOT, encoding: 'utf8' })) as { dependencies?: Record<string, string> };
    expect(pkg.dependencies ?? {}).toEqual(head.dependencies ?? {});
  });
  it('CH-22 no allowFontScaling={false} anywhere in src/chat', () => {
    expect(sources().length).toBeGreaterThan(0);
    for (const f of sources()) expect({ f, bad: /allowFontScaling\s*=\s*\{\s*false\s*\}/.test(fs.readFileSync(f, 'utf8')) }).toEqual({ f, bad: false });
  });
});
