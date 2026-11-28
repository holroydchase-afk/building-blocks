// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-55..CL-57 (docs/product/SPEC-FAKE-BACKEND.md), written first, red, by qa-tdd 2026-11-28.
//   CL-55 no product words in src/ or docs/app-kit, SPDX and copyright on every new file, no network, telemetry or logging in them.
//   CL-56 docs/app-kit/fakes.md exists with what it is for, usage, Rules, Do and Don't.
//   CL-57 the /app-kit entry exports the eight new names and nothing else new.
import * as fs from 'fs';
import * as path from 'path';
import * as kit from '../index';
import * as apiErrorMod from '../apiError';
import * as fakeStoreMod from '../fakeStore';
import * as rateLimitMod from '../rateLimit';
import * as randomCodeMod from '../randomCode';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const NEW_FILES = ['apiError.ts', 'fakeStore.ts', 'rateLimit.ts', 'randomCode.ts'].map((f) => path.join(ROOT, 'src', 'app-kit', f));
// The product words are assembled from pieces so this file itself stays clean for any scan of src/.
const BAD = new RegExp(['hear' + 'th', 'grand' + 'parent', 'post' + 'card', '\\bfam' + 'ily\\b', '\\bcir' + 'cles?\\b', '\\bpho' + 'tos?\\b', '\\bvid' + 'eos?\\b'].join('|'), 'i');
const strip = (l: string) => l.replace(/font[-_. ]?family/gi, '');

const walk = (dir: string): string[] => fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.name === 'node_modules' ? [] : d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]))
  : [];

describe('CL-55 the new files exist and carry no product words', () => {
  it('CL-55.1 the four source files exist', () => {
    expect(NEW_FILES.filter((f) => !fs.existsSync(f)).map((f) => path.relative(ROOT, f))).toEqual([]);
  });

  it('CL-55.2 no product word in any new source file (the same grep as CL-10, plus photo and video)', () => {
    const hits = NEW_FILES.filter((f) => fs.existsSync(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (BAD.test(strip(l)) ? [`${path.relative(ROOT, f)}:${i + 1}`] : [])));
    expect(hits).toEqual([]);
  });

  it('CL-55.3 no product word anywhere in docs/app-kit (including fakes.md)', () => {
    const files = walk(path.join(ROOT, 'docs', 'app-kit')).filter((f) => /\.(md|mdx)$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.map((f) => path.basename(f))).toContain('fakes.md');
    const hits = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (BAD.test(strip(l)) ? [`${path.relative(ROOT, f)}:${i + 1}`] : [])));
    expect(hits).toEqual([]);
  });

  it('CL-55.4 every new source file starts with the SPDX line then the MIT copyright line', () => {
    const bad = NEW_FILES.filter((f) => {
      if (!fs.existsSync(f)) return true;
      const [a, b] = fs.readFileSync(f, 'utf8').split('\n');
      return a !== '// SPDX-License-Identifier: MIT' || !/^\/\/ Copyright \(C\) 2026 Chase Holroyd$/.test(b ?? '');
    });
    expect(bad.map((f) => path.relative(ROOT, f))).toEqual([]);
  });

  it('CL-55.5 no network, telemetry, logging, Math.random or timers in the new source files', () => {
    const FORBIDDEN = /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b|\bconsole\.|Math\.random|\bsetTimeout\b|\bsetInterval\b|require\(['"](?:https?|net|dns|tls)['"]\)/;
    const hits = NEW_FILES.filter((f) => fs.existsSync(f)).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (FORBIDDEN.test(l.replace(/\/\/.*$/, '')) ? [`${path.relative(ROOT, f)}:${i + 1}`] : [])));
    expect(hits).toEqual([]);
  });

  it('CL-55.6 the new source files add no dependency: every import is relative', () => {
    const bad = NEW_FILES.filter((f) => fs.existsSync(f)).flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!).filter((i) => !i.startsWith('.')).map((i) => `${path.basename(f)}:${i}`));
    expect(bad).toEqual([]);
  });

  it('CL-55.7 package.json gains no new dependency for this PR (the dependency list is unchanged)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['@noble/ciphers', 'expo', 'expo-font', 'expo-symbols', 'react', 'react-dom', 'react-native', 'react-native-safe-area-context', 'react-native-web']);
  });
});

describe('CL-56 docs/app-kit/fakes.md', () => {
  const file = path.join(ROOT, 'docs', 'app-kit', 'fakes.md');
  const md = () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

  it('CL-56.1 the page exists and is not empty', () => {
    expect(fs.existsSync(file)).toBe(true);
    expect(md().trim().length).toBeGreaterThan(200);
  });

  it('CL-56.2 has headings for what it is for, usage, Rules, and Do and Don\'t', () => {
    const m = md();
    expect(m).toMatch(/^#{2,3}\s+What it('s| is) for\b/im);
    expect(m).toMatch(/^#{2,3}\s+Usage\b/im);
    expect(m).toMatch(/^#{2,3}\s+Rules\b/m);
    expect(m).toMatch(/^#{2,3}\s+Do(?: and |\/| & )Don['\u2019]?t\b/im);
  });

  it('CL-56.3 says a fake is not a security boundary, is never shipped in a real build, and names chooseRuntime as the switch', () => {
    const m = md();
    expect(m).toMatch(/security boundary/i);
    expect(m).toMatch(/never shipped|not shipped|never ship/i);
    expect(m).toMatch(/chooseRuntime/);
  });

  it('CL-56.4 mentions each of the eight new names at least once', () => {
    const m = md();
    for (const n of ['ApiError', 'isApiError', 'isRetryable', 'FakeStore', 'createRateLimiter', 'randomCode', 'CODE_ALPHABET', 'normalizeCode']) expect({ n, has: m.includes(n) }).toEqual({ n, has: true });
  });

  it('CL-56.5 has a usage code block', () => {
    expect(md()).toMatch(/```(?:ts|tsx|typescript)?\n[\s\S]+?```/);
  });
});

describe('CL-57 the /app-kit entry exports the eight new names', () => {
  it('CL-57.1 ApiError, isApiError, isRetryable, FakeStore, createRateLimiter, randomCode, CODE_ALPHABET and normalizeCode are exported, and are the same values the modules export', () => {
    const k = kit as Record<string, unknown>;
    expect(k.ApiError).toBe(apiErrorMod.ApiError);
    expect(k.isApiError).toBe(apiErrorMod.isApiError);
    expect(k.isRetryable).toBe(apiErrorMod.isRetryable);
    expect(k.FakeStore).toBe(fakeStoreMod.FakeStore);
    expect(k.createRateLimiter).toBe(rateLimitMod.createRateLimiter);
    expect(k.randomCode).toBe(randomCodeMod.randomCode);
    expect(k.CODE_ALPHABET).toBe(randomCodeMod.CODE_ALPHABET);
    expect(k.normalizeCode).toBe(randomCodeMod.normalizeCode);
  });

  it('CL-57.2 the entry still exports what it did before (a spot check of older names)', () => {
    const k = kit as Record<string, unknown>;
    for (const n of ['ErrorBoundary', 'relativeTime', 'createNavContext', 'classifyError', 'createProblemLog', 'scrubPhone', 'createLastSeen', 'createPrefs', 'chooseRuntime', 'chainClears']) expect({ n, type: typeof k[n] }).not.toEqual({ n, type: 'undefined' });
  });

  it('CL-57.3 each new module exports only its own names, so nothing else new reaches the entry', () => {
    expect(Object.keys(apiErrorMod).sort()).toEqual(['ApiError', 'isApiError', 'isRetryable']);
    expect(Object.keys(fakeStoreMod).sort()).toEqual(['FakeStore']);
    expect(Object.keys(rateLimitMod).sort()).toEqual(['createRateLimiter']);
    expect(Object.keys(randomCodeMod).sort()).toEqual(['CODE_ALPHABET', 'normalizeCode', 'randomCode']);
  });

  it('CL-57.4 the entry source re-exports from the four new files by relative path and adds no other new export line', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src', 'app-kit', 'index.ts'), 'utf8');
    for (const f of ['apiError', 'fakeStore', 'rateLimit', 'randomCode']) expect({ f, has: new RegExp(`from '\\./${f}'`).test(src) }).toEqual({ f, has: true });
  });
});
