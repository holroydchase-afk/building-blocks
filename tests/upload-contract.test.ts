// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-103, CL-110, CL-122, CL-123 (docs/product/SPEC-UPLOAD-QUEUE.md), PR 1 (core + testing fixtures).
// Contract for the layer: src/upload/index.ts is the one entry of the core, src/upload/testing/index.ts the one entry of the
// fixtures. CL-116, CL-117 (saved-copy guard), CL-124 (docs/upload) and CL-125 (NOTICE, HANDOFF) belong to PR 2 and are not tested here.
// Written first (red) by qa-tdd, 2026-11-28.
import fs from 'node:fs';
import path from 'node:path';
import * as upload from '../src/upload';
import * as testing from '../src/upload/testing';
import { createFakeUploadApi, fakePrepared } from '../src/upload/testing';
import { UploadQueue } from '../src/upload';
import { memoryKV } from '../src/platform';

const ROOT = path.join(__dirname, '..');
const U = path.join(ROOT, 'src', 'upload');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const exists = (...p: string[]) => fs.existsSync(path.join(ROOT, ...p));
const walk = (dir: string, skip: (name: string) => boolean = () => false): string[] =>
  !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (skip(d.name)) return [];
    return d.isDirectory() ? walk(p, skip) : [p];
  });
const isTs = (f: string) => /\.(ts|tsx)$/.test(f);
const core = (): string[] => walk(U, (n) => n === '__tests__' || n === 'testing').filter(isTs);
const fixtures = (): string[] => walk(path.join(U, 'testing'), (n) => n === '__tests__').filter(isTs);
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const importsOf = (f: string): string[] => [...noComments(fs.readFileSync(f, 'utf8')).matchAll(/(?:from|import|require)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);
const rel = (f: string) => path.relative(ROOT, f);

const CORE_FILES = ['queue', 'types', 'words', 'errors', 'index'];
const PUBLIC = ['UploadQueue', 'UploadError', 'defaultClassify', 'backoffMs', 'jobLabel', 'batchLabel', 'SEND_CONCURRENCY', 'GRANT_MARGIN_MS', 'MAX_RESTARTS'];
/** Names from the seed that must not come across (the product's API types, error class and wiring). */
const GONE = ['ApiError', 'isRetryable', 'toApiError', 'HearthApi', 'QueueItem', 'planBatch', 'STORAGE_KEY', 'recordProblem', 'reportClientError'];

describe('CL-103 one public entry per layer', () => {
  const pkg = () => JSON.parse(read('package.json')) as { exports: Record<string, { types?: string; default?: string } | string> };

  it.each([['./upload', 'src/upload/index.ts'], ['./upload/testing', 'src/upload/testing/index.ts']])('CL-103 package.json exports "%s" with types and default, pointing at %s', (key, file) => {
    const e = pkg().exports[key] as { types?: string; default?: string } | undefined;
    expect(e).toBeTruthy();
    expect(e?.types).toBe(`./${file}`);
    expect(e?.default).toBe(`./${file}`);
    expect(exists(...file.split('/'))).toBe(true);
  });

  it('CL-103 the earlier layers are still exported', () => {
    for (const k of ['./native', './platform', './app-kit', './crypto', './media', './media-cache', './messenger', './package.json']) expect({ k, has: Boolean(pkg().exports[k]) }).toEqual({ k, has: true });
  });

  it.each(CORE_FILES)('CL-103 module %s exists as src/upload/%s.ts', (m) => {
    expect(exists('src', 'upload', `${m}.ts`)).toBe(true);
  });

  it('CL-103 src/upload/index.ts exports every public name and none of the seed\'s product names', () => {
    const api = upload as unknown as Record<string, unknown>;
    expect(PUBLIC.filter((n) => api[n] === undefined)).toEqual([]);
    expect(GONE.filter((n) => api[n] !== undefined)).toEqual([]);
    expect(api.SEND_CONCURRENCY).toBe(2);
    expect(api.MAX_RESTARTS).toBe(3);
  });

  it('CL-103 ./upload does not export the testing fixtures, and the fixtures are not part of the core entry', () => {
    const api = upload as unknown as Record<string, unknown>;
    for (const n of ['createFakeUploadApi', 'manualClock', 'fakePrepared', 'makeQueue', 'reopen']) expect({ n, has: api[n] !== undefined }).toEqual({ n, has: false });
  });

  it('CL-103 ./upload/testing exports the fixtures', () => {
    const t = testing;
    for (const n of ['createFakeUploadApi', 'manualClock', 'tick', 'until', 'fakePrepared', 'makeQueue', 'reopen']) expect({ n, type: typeof (t as Record<string, unknown>)[n] }).toEqual({ n, type: 'function' });
  });

  it('CL-103 the core imports only the library\'s platform and crypto entries, by their index, and nothing from react, react-native or expo-*', () => {
    expect(core().length).toBeGreaterThanOrEqual(5);
    const bad: string[] = [];
    for (const f of [...core(), ...fixtures()]) {
      for (const i of importsOf(f)) {
        if (/^(expo($|[-/])|react($|\/)|react-native)/.test(i)) bad.push(`${rel(f)} -> ${i}`);
        else if (!i.startsWith('.')) bad.push(`${rel(f)} -> ${i} (a package)`);
        else {
          const target = path.resolve(path.dirname(f), i);
          if (target.startsWith(U)) continue;
          const ok = [path.join(ROOT, 'src', 'platform'), path.join(ROOT, 'src', 'crypto')].includes(target);
          if (!ok) bad.push(`${rel(f)} -> ${i} (outside the layer, not a library entry)`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('CL-103 the core does not import /media or /app-kit, and the testing fixtures import the core only through its entry', () => {
    for (const f of core()) for (const i of importsOf(f)) expect({ f: rel(f), i }).toEqual({ f: rel(f), i: i.replace(/\/(media|app-kit|messenger|native)(\/|$)/, '') });
    const deep = fixtures().flatMap((f) => importsOf(f).filter((i) => /^\.\.\/(queue|types|words|errors)$/.test(i)).map((i) => `${rel(f)} -> ${i}`));
    expect(deep).toEqual([]);
  });

  it('CL-103 nothing outside the layer deep-imports an upload file by path', () => {
    const files = walk(path.join(ROOT, 'src')).filter((f) => isTs(f) && !f.startsWith(U));
    const hits = files.filter((f) => /from ['"][^'"]*upload\/(?!index|testing)[^'"]+['"]/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map(rel)).toEqual([]);
  });

  it('CL-103 the core is pure TypeScript: no .tsx, no .js, no native or web twin files', () => {
    const files = walk(U, (n) => n === '__tests__' || n === 'testing');
    expect(files.length).toBeGreaterThanOrEqual(5);
    expect(files.filter((f) => !/\.ts$/.test(f) || /\.(web|native|ios|android)\.ts$/.test(f)).map(rel)).toEqual([]);
  });

  it('CL-103 no new runtime dependency was added for the layer', () => {
    const p = JSON.parse(read('package.json')) as { dependencies?: Record<string, string> };
    // The list as it stood before this layer (jpeg-js came with /media); a new entry here means the layer added a dependency.
    const before = ['@noble/ciphers', '@noble/curves', '@noble/hashes', 'expo', 'expo-font', 'expo-symbols', 'jpeg-js', 'react', 'react-dom', 'react-native', 'react-native-safe-area-context', 'react-native-web', 'ts-mls'];
    expect(Object.keys(p.dependencies ?? {}).sort()).toEqual(before);
  });
});

describe('CL-122 no product words, headers', () => {
  const BAD = /hearth|grandparent|postcard|\bfamily\b|\bcircles?\b|\bphotos?\b|\bpictures?\b|\bvideos?\b|\bclips?\b|\bposts?\b|\bposting\b|\bcaptions?\b|createPost|deletePost|signUpload|finalizeMedia|publishPost|reportClientError|p_client_id|sign-media|space_id/i;
  const scanned = () => [
    ...walk(U).filter((f) => /\.(ts|tsx|md|json)$/.test(f)),
    ...walk(path.join(ROOT, 'docs', 'upload')).filter((f) => /\.md$/.test(f)),
  ];
  const lines = (f: string) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (BAD.test(l) ? [`${rel(f)}:${i + 1}`] : []));

  it('CL-122 src/upload (tests and fixtures too) contains none of the product words, nor the words for a picture, a clip or a posting, nor the seed\'s wire names', () => {
    expect(scanned().length).toBeGreaterThanOrEqual(12);
    expect(scanned().flatMap(lines)).toEqual([]);
  });

  it('CL-122 the spec itself is clean too (the word list lives only in this test)', () => {
    expect(lines(path.join(ROOT, 'docs', 'product', 'SPEC-UPLOAD-QUEUE.md'))).toEqual([]);
  });

  it('CL-122 no real names or places in the fixtures or the tests', () => {
    const NAMES = /\b(Mia|Leo|Lakeview|Charlotte|Pawpaw|Gammy|Chase|Ruth|Alex|Jo)\b/;
    const hits = walk(U).filter(isTs).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (NAMES.test(l.replace(/Copyright \(C\) 2026 Chase Holroyd/, '')) ? [`${rel(f)}:${i + 1}`] : [])));
    expect(hits).toEqual([]);
  });

  it('CL-122 every file under src/upload starts with the MIT SPDX line then the copyright', () => {
    const files = walk(U).filter((f) => /\.(ts|tsx|js)$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(12);
    const bad = files.filter((f) => {
      const [a, b] = fs.readFileSync(f, 'utf8').split('\n');
      return a !== '// SPDX-License-Identifier: MIT' || b !== '// Copyright (C) 2026 Chase Holroyd';
    });
    expect(bad.map(rel)).toEqual([]);
  });

  it('CL-122 no AGPL text is left in src/upload', () => {
    const hits = walk(U).filter((f) => /\.(ts|tsx|md)$/.test(f) && /AGPL/i.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map(rel)).toEqual([]);
  });

  it('CL-122 every core module states its contract in a header comment after the licence lines', () => {
    const missing = CORE_FILES.filter((m) => !exists('src', 'upload', `${m}.ts`) || !/^\/\/ SPDX.*\n\/\/ Copyright.*\n\/\/ \S/.test(read('src', 'upload', `${m}.ts`)));
    expect(missing).toEqual([]);
  });

  it('CL-122 the queue core carries the state diagram from the seed\'s header comment', () => {
    const head = read('src', 'upload', 'queue.ts').split('\n').slice(0, 40).join('\n');
    for (const w of ['draft', 'uploading', 'finalizing', 'published', 'failed-retryable', 'failed']) expect({ w, has: head.includes(w) }).toEqual({ w, has: true });
  });
});

describe('CL-123 no network, no telemetry, no logging', () => {
  it('CL-123 no core or fixture file calls console.*, fetch, XMLHttpRequest or a socket, or names an analytics service or holds a web address', () => {
    expect(core().length).toBeGreaterThanOrEqual(5);
    const hits = [...core(), ...fixtures()].filter((f) => /\bconsole\s*\.|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|analytics|telemetry|Sentry|captureException|breadcrumb|https?:\/\/(?!store\.example|upload\.example)/i.test(noComments(fs.readFileSync(f, 'utf8'))));
    expect(hits.map(rel)).toEqual([]);
  });

  it('CL-123 Date.now() appears only as the default of `now`', () => {
    const lines = core().flatMap((f) => noComments(fs.readFileSync(f, 'utf8')).split('\n').filter((l) => /Date\.now\s*\(|\bDate\.now\b/.test(l)).map((l) => `${rel(f)}: ${l.trim()}`));
    expect(lines.length).toBeLessThanOrEqual(1);
    for (const l of lines) expect(l).toMatch(/now/);
  });

  it('CL-123 the queue source does not read or write a global timer or clock beyond the defaults of setTimer and now', () => {
    const src = noComments(read('src', 'upload', 'queue.ts'));
    const timers = src.split('\n').filter((l) => /\bsetTimeout\s*\(|\bsetInterval\s*\(/.test(l));
    expect(timers.length).toBeLessThanOrEqual(1);
  });
});

describe('CL-110 a failure report never holds meta, a uri, text or bytes (every step)', () => {
  const SECRET_META = { text: 'SECRET-TEXT-9f3a', place: 'SECRET-PLACE-77' };
  const SECRET_URI = 'file:///SECRET-FOLDER-42/one.bin';
  const coded = (code: string) => Object.assign(new Error('boom'), { code });
  type F = { code: string; step: string; jobId: string; error: unknown };

  it.each([
    ['create', 'createDraft'], ['sign', 'sign'], ['send', 'putObject'], ['finalize', 'finalize'], ['publish', 'publish'],
  ])('CL-110 a permanent failure at step "%s" calls onFailure once with code, step, jobId and error only', async (step, method) => {
    const api = createFakeUploadApi();
    const thrown = coded('RULE');
    api.hook(method as 'sign', async () => { throw thrown; });
    const got: F[] = [];
    const kv = memoryKV();
    const q = await UploadQueue.open({
      api, kv, userId: 'user-a', storageKey: 'test.q', prepare: async () => fakePrepared(), now: () => 1, setTimer: () => () => {},
      onFailure: (f: F) => { got.push(f); },
    } as never);
    const job = await q.enqueue({ meta: SECRET_META, items: [{ uri: SECRET_URI }] });
    await q.idle();
    expect(got).toHaveLength(1);
    expect(Object.keys(got[0]!).sort()).toEqual(['code', 'error', 'jobId', 'step']);
    expect(got[0]).toMatchObject({ code: 'RULE', step, jobId: job.id });
    expect(got[0]!.error).toBe(thrown);
    const sent = JSON.stringify({ code: got[0]!.code, step: got[0]!.step, jobId: got[0]!.jobId, error: Object.getOwnPropertyNames(got[0]!.error as object).map((k) => String((got[0]!.error as Record<string, unknown>)[k])) });
    for (const s of ['SECRET-TEXT', 'SECRET-PLACE', 'SECRET-FOLDER', 'one.bin', 'file:']) expect({ s, leaked: sent.includes(s) }).toEqual({ s, leaked: false });
  });

  it('CL-110 a permanent failure in prepare reports step "prepare", and one that exhausts restarts reports "restart"', async () => {
    const steps: string[] = [];
    const a = await UploadQueue.open({
      api: createFakeUploadApi(), kv: memoryKV(), userId: 'user-a', storageKey: 'test.q', now: () => 1, setTimer: () => () => {},
      prepare: async () => { throw coded('EXIF'); }, onFailure: (f: F) => { steps.push(f.step); },
    } as never);
    await a.enqueue({ meta: SECRET_META, items: [{ uri: SECRET_URI }] });
    await a.idle();
    const api = createFakeUploadApi();
    api.hook('finalize', async (real) => ((await real()) as { media_id: string }[]).map((x) => ({ ...x, ok: false })));
    const b = await UploadQueue.open({
      api, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q', now: () => 1, setTimer: () => () => {},
      prepare: async () => fakePrepared(), onFailure: (f: F) => { steps.push(f.step); },
    } as never);
    await b.enqueue({ meta: SECRET_META, items: [{ uri: SECRET_URI }] });
    await b.idle();
    expect(steps).toEqual(['prepare', 'restart']);
  });

  it('CL-110 the saved queue holds no error message: only the job fields', async () => {
    const api = createFakeUploadApi();
    api.hook('sign', async () => { throw Object.assign(new Error('MESSAGE-WITH-https://store.example/put?sig=abc'), { code: 'RULE' }); });
    const kv = memoryKV();
    const q = await UploadQueue.open({ api, kv, userId: 'user-a', storageKey: 'test.q', prepare: async () => fakePrepared(), now: () => 1, setTimer: () => () => {} } as never);
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    const saved = JSON.stringify(kv.dump());
    expect(saved).not.toContain('MESSAGE-WITH');
    expect(saved).not.toContain('sig=abc');
    expect(q.jobs()[0]).toMatchObject({ state: 'failed', errorCode: 'RULE' });
  });
});
