// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-115, CL-119, CL-120 (docs/product/SPEC-UPLOAD-QUEUE.md), PR 1: `meta` is opaque, the defaults work with nothing injected,
// and `migrate` turns stored entries of an older shape into jobs.
// Written first (red) by qa-tdd, 2026-11-28.
import { memoryKV } from '../../platform';
import { decryptMediaAsync } from '../../crypto';
import { UploadQueue, defaultClassify, type Job, type UploadApi } from '..';
import { createFakeUploadApi, fakePrepared, manualClock, tick, until } from '../testing';

const KEY = 'test.q';
const HANG = () => new Promise<never>(() => {});
const coded = (code: string) => Object.assign(new Error('x'), { code });
const base = (over: Record<string, unknown> = {}) => ({ userId: 'user-a', storageKey: KEY, prepare: async () => fakePrepared(), ...over });
const open = (o: Record<string, unknown>) => UploadQueue.open(o as never) as Promise<UploadQueue>;
const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

describe('CL-115 meta is opaque', () => {
  const META = { text: '  keep my spaces  ', when: null, nested: { list: [1, 'two', { three: true }], empty: {} }, unicode: 'héllo ✓', big: 12345678901 };

  it('CL-115 what enqueue was given is what createDraft receives (deep equal, nothing trimmed), and the job keeps it', async () => {
    const api = createFakeUploadApi();
    const q = await open(base({ api, kv: memoryKV() }));
    const job = await q.enqueue({ meta: META, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    expect(api.drafts()[0]!.meta).toEqual(META);
    expect(q.jobs()[0]!.meta).toEqual(META);
    expect(job.meta).toEqual(META);
  });

  it('CL-115 meta survives a kill and reopen unchanged (JSON round trip)', async () => {
    const api = createFakeUploadApi();
    const kv = memoryKV();
    api.hook('createDraft', HANG);
    const q1 = await open(base({ api, kv }));
    await q1.enqueue({ meta: META, items: [{ uri: 'file:///a.bin' }] });
    await until(() => (api.calls.createDraft ?? 0) > 0);
    q1.stop();
    api.hook('createDraft', undefined);
    const q2 = await open(base({ api, kv }));
    await q2.idle();
    expect(api.drafts()[0]!.meta).toEqual(META);
    expect(JSON.parse(JSON.stringify(api.drafts()[0]!.meta))).toEqual(META);
  });

  it('CL-115 every kind of JSON value is accepted as meta: a string, a number, an array, null', async () => {
    for (const meta of ['plain', 7, [1, 2], null, {}]) {
      const api = createFakeUploadApi();
      const q = await open(base({ api, kv: memoryKV() }));
      await q.enqueue({ meta, items: [{ uri: 'file:///a.bin' }] });
      await q.idle();
      expect(api.drafts()[0]!.meta).toEqual(meta);
    }
  });

  it('CL-115 nothing of meta is logged: no console call during a full run with a failure', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    try {
      const api = createFakeUploadApi();
      api.hook('sign', async () => { throw coded('RULE'); });
      const q = await open(base({ api, kv: memoryKV() }));
      await q.enqueue({ meta: META, items: [{ uri: 'file:///a.bin' }] });
      await q.idle();
      for (const s of spies) expect(s).not.toHaveBeenCalled();
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });

  it('CL-115 the job has the queue fields and no flat product fields', async () => {
    const q = await open(base({ api: createFakeUploadApi(), kv: memoryKV() }));
    await q.enqueue({ meta: { a: 1 }, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    const j = q.jobs()[0]! as unknown as Record<string, unknown>;
    for (const k of ['id', 'userId', 'clientId', 'meta', 'items', 'state', 'draftId', 'attempts', 'restarts', 'progress', 'createdAt']) expect({ k, has: k in j }).toEqual({ k, has: true });
    const allowed = ['id', 'userId', 'clientId', 'meta', 'items', 'state', 'resumeAt', 'draftId', 'signing', 'publishing', 'mediaIds', 'attempts', 'restarts', 'nextAttemptAt', 'progress', 'errorCode', 'createdAt', 'batchId', 'batchSize', 'itemGone'];
    expect(Object.keys(j).filter((k) => !allowed.includes(k))).toEqual([]);
  });
});

describe('CL-119 defaults', () => {
  it('CL-119 with no encrypt, the bytes put are encryptMediaAsync of the plain bytes with the grant key (decrypt round trip)', async () => {
    const real = createFakeUploadApi();
    const puts: { url: string; bytes: Uint8Array }[] = [];
    const deks = new Map<string, string>();
    const spy: UploadApi<unknown> = {
      createDraft: (i) => real.createDraft(i),
      deleteDraft: (id) => real.deleteDraft(id),
      sign: async (id, specs) => { const g = await real.sign(id, specs); g.items.forEach((it) => { deks.set(it.display_put_url, it.dek); deks.set(it.thumb_put_url, it.dek); }); return g; },
      putObject: async (url, bytes, headers) => { puts.push({ url, bytes: bytes.slice() }); return real.putObject(url, bytes, headers); },
      finalize: (ids) => real.finalize(ids),
      publish: (id) => real.publish(id),
    };
    const prepared = fakePrepared(3000);
    const q = await open(base({ api: spy, kv: memoryKV(), prepare: async () => prepared }));
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    expect(puts).toHaveLength(2);
    const plain = [prepared.display, prepared.thumb].map(toHex);
    for (const p of puts) {
      expect(toHex(p.bytes)).not.toBe(plain[0]);
      const back = await decryptMediaAsync(p.bytes, deks.get(p.url)!);
      expect(plain).toContain(toHex(back));
    }
    expect(q.jobs()[0]!.state).toBe('published');
  });

  it('CL-119 an injected encrypt is called with the plain bytes and the key, and its output is what is put', async () => {
    const api = createFakeUploadApi();
    const calls: { len: number; dek: string }[] = [];
    const q = await open(base({
      api, kv: memoryKV(),
      encrypt: async (plain: Uint8Array, dek: string) => { calls.push({ len: plain.length, dek }); return new Uint8Array([1, 2, 3]); },
    }));
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    expect(calls).toHaveLength(2);
    expect(calls.every((c) => typeof c.dek === 'string' && c.dek.length > 0)).toBe(true);
    expect(api.puts.every((p) => p.byteLength === 3)).toBe(true);
  });

  it('CL-119 with no uuid the ids are v4-shaped and distinct', async () => {
    const q = await open(base({ api: createFakeUploadApi(), kv: memoryKV(), prepare: () => new Promise(() => {}) }));
    const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const jobs: Job[] = [];
    for (let i = 0; i < 20; i++) jobs.push(await q.enqueue({ meta: {}, items: [{ uri: `file:///${i}.bin` }] }));
    const ids = jobs.flatMap((j) => [j.id, j.clientId]);
    expect(ids.every((x) => V4.test(x))).toBe(true);
    expect(new Set(ids).size).toBe(40);
    q.stop();
  });

  it('CL-119 an injected uuid is used for the job id and the clientId', async () => {
    let n = 0;
    const q = await open(base({ api: createFakeUploadApi(), kv: memoryKV(), uuid: () => `id-${++n}`, prepare: () => new Promise(() => {}) }));
    const j = await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    expect([j.id, j.clientId].sort()).toEqual(['id-1', 'id-2']);
    q.stop();
  });

  it('CL-119 with no now and no setTimer the real ones are used', async () => {
    const dateNow = jest.spyOn(Date, 'now').mockReturnValue(5_000_000);
    const timers = jest.spyOn(globalThis, 'setTimeout');
    try {
      const api = createFakeUploadApi();
      api.hook('createDraft', async () => { throw coded('NETWORK'); });
      const q = await open(base({ api, kv: memoryKV() }));
      const job = await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
      expect(job.createdAt).toBe(5_000_000);
      await until(() => q.jobs()[0]?.state === 'failed-retryable');
      expect(q.jobs()[0]!.nextAttemptAt).toBe(5_002_000);
      expect(timers.mock.calls.some((c) => c[1] === 2_000)).toBe(true);
      q.stop();
    } finally {
      dateNow.mockRestore();
      timers.mockRestore();
    }
  });

  it('CL-119 with no classify, defaultClassify is used: a plain network error retries, a coded rule error does not', async () => {
    const a = createFakeUploadApi();
    a.hook('createDraft', async () => { throw new Error('offline'); });
    const q = await open(base({ api: a, kv: memoryKV() }));
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    q.stop();
    const b = createFakeUploadApi();
    b.hook('createDraft', async () => { throw coded('42501'); });
    const q2 = await open(base({ api: b, kv: memoryKV() }));
    await q2.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q2.idle();
    expect(q2.jobs()[0]).toMatchObject({ state: 'failed', errorCode: '42501' });
  });

  it.each([
    [undefined, true, 'UNKNOWN'], [null, true, 'UNKNOWN'], ['text', true, 'UNKNOWN'], [new Error('plain'), true, 'UNKNOWN'],
    [{ code: 7 }, true, 'UNKNOWN'], [coded('NETWORK'), true, 'NETWORK'], [coded('UNKNOWN'), true, 'UNKNOWN'], [coded('AUTH'), true, 'AUTH'],
    [coded('42501'), false, '42501'], [coded('EXIF'), false, 'EXIF'], [coded('network'), false, 'network'],
  ])('CL-119 defaultClassify(%p) is retryable %p with code %p', (e, retryable, code) => {
    expect(defaultClassify(e)).toEqual({ code, retryable });
  });
});

describe('CL-120 migrate and stored data', () => {
  const legacyJob = (over: Record<string, unknown> = {}) => ({ id: 'old-1', userId: 'user-a', clientId: 'c-1', state: 'draft', old: { text: 'legacy' }, uris: ['file:///a.bin'], ...over });
  const migrate = (raw: unknown): Job | null => {
    const r = raw as { id: string; userId: string; clientId: string; state: Job['state']; old: unknown; uris: string[] };
    if (!r || typeof r !== 'object' || !('old' in r)) return null;
    return {
      id: r.id, userId: r.userId, clientId: r.clientId, meta: r.old, items: r.uris.map((uri) => ({ uri })), state: r.state,
      attempts: 0, restarts: 0, progress: { done: 0, total: r.uris.length }, createdAt: 1,
    } as Job;
  };

  it('CL-120 migrate is applied to each stored entry on open, and a legacy-shaped entry becomes a job that resumes', async () => {
    const kv = memoryKV({ [KEY]: JSON.stringify([legacyJob()]) });
    const api = createFakeUploadApi();
    const seen: unknown[] = [];
    const q = await open(base({ api, kv, migrate: (raw: unknown) => { seen.push(raw); return migrate(raw); } }));
    await q.idle();
    expect(seen).toEqual([legacyJob()]);
    expect(q.jobs()[0]).toMatchObject({ id: 'old-1', state: 'published', meta: { text: 'legacy' } });
    expect(api.published()[0]!.meta).toEqual({ text: 'legacy' });
  });

  it('CL-120 an entry that migrate turns into null is dropped, and the others stay', async () => {
    const kv = memoryKV({ [KEY]: JSON.stringify([legacyJob({ id: 'x1' }), { junk: true }, legacyJob({ id: 'x2' })]) });
    const q = await open(base({ api: createFakeUploadApi(), kv, migrate }));
    await q.idle();
    expect(q.jobs().map((j) => j.id)).toEqual(['x1', 'x2']);
  });

  it('CL-120 a migrate that throws drops that entry only', async () => {
    const kv = memoryKV({ [KEY]: JSON.stringify([legacyJob({ id: 'ok1' }), legacyJob({ id: 'boom' }), legacyJob({ id: 'ok2' })]) });
    const q = await open(base({
      api: createFakeUploadApi(), kv,
      migrate: (raw: unknown) => { if ((raw as { id: string }).id === 'boom') throw new Error('bad entry'); return migrate(raw); },
    }));
    await q.idle();
    expect(q.jobs().map((j) => j.id)).toEqual(['ok1', 'ok2']);
  });

  it('CL-120 the migrated queue is saved back in the new shape on the next write', async () => {
    const kv = memoryKV({ [KEY]: JSON.stringify([legacyJob()]) });
    const q = await open(base({ api: createFakeUploadApi(), kv, migrate }));
    await q.idle();
    const saved = JSON.parse((await kv.getItem(KEY))!) as Record<string, unknown>[];
    expect(saved[0]).toMatchObject({ id: 'old-1', meta: { text: 'legacy' }, state: 'published' });
    expect('old' in saved[0]!).toBe(false);
  });

  it.each([['not json at all'], ['{"a":1}'], ['"text"'], ['null'], ['']])('CL-120 stored value %p opens as an empty queue that still works', async (raw) => {
    const kv = memoryKV({ [KEY]: raw });
    const api = createFakeUploadApi();
    const q = await open(base({ api, kv }));
    expect(q.jobs()).toEqual([]);
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('published');
  });

  it('CL-120 with no migrate, an entry is kept only if it is an object with a string id, a string userId and a known state', async () => {
    const good = (state: string, id = 'g') => ({ id, userId: 'user-a', state, clientId: 'c', meta: {}, items: [{ uri: 'file:///a.bin' }], attempts: 0, restarts: 0, progress: { done: 1, total: 1 }, createdAt: 1 });
    const stored = [
      good('published', 'p1'), good('failed', 'f1'), good('weird', 'w1'), { id: 5, userId: 'user-a', state: 'published' },
      { id: 'n1', state: 'published' }, 'text', null, 7, [], { id: 'n2', userId: 'user-a' },
    ];
    const kv = memoryKV({ [KEY]: JSON.stringify(stored) });
    const q = await open(base({ api: createFakeUploadApi(), kv }));
    await tick();
    expect(q.jobs().map((j) => j.id)).toEqual(['p1', 'f1']);
  });

  it('CL-120 the storageKey is where jobs live: nothing is written under any other key', async () => {
    const kv = memoryKV();
    const q = await open(base({ api: createFakeUploadApi(), kv, storageKey: 'my.own.key.v9' }));
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    expect(Object.keys(kv.dump())).toEqual(['my.own.key.v9']);
  });

  it('CL-120 two queues with different storageKeys on one KV do not see each other', async () => {
    const kv = memoryKV();
    const a = await open(base({ api: createFakeUploadApi(), kv, storageKey: 'a.q' }));
    await a.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await a.idle();
    const b = await open(base({ api: createFakeUploadApi(), kv, storageKey: 'b.q' }));
    expect(b.jobs()).toEqual([]);
  });

  it('CL-120 manualClock is accepted as now and setTimer (kept from the seed)', async () => {
    const clock = manualClock();
    const q = await open(base({ api: createFakeUploadApi(), kv: memoryKV(), now: clock.now, setTimer: clock.setTimer }));
    await q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
    await q.idle();
    expect(q.jobs()[0]!.createdAt).toBe(clock.now());
  });
});
