// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PS-U1..PS-U6: the privacy and security review of src/upload (branch claude/upload-queue). Each test carries its finding id.
// Written first (red) by qa-tdd, 2026-11-28. PS-U7 and PS-U8 are accepted risks and have no test.
import { memoryKV } from '../../platform';
import { GRANT_MARGIN_MS, MAX_RESTARTS, UploadQueue, type Job, type UploadApi, type UploadGrant } from '..';
import { createFakeUploadApi, makeQueue, manualClock, reopen, tick, until, FAKE_STORAGE_KEY, FAKE_USER } from '../testing';

const coded = (code: string, message = 'x') => Object.assign(new Error(message), { code });
const gateOf = () => { let open: () => void = () => {}; const gate = new Promise<void>((r) => { open = r; }); return { gate, open }; };
const two = { meta: { label: 'set' }, items: [{ uri: 'file:///a.bin' }, { uri: 'file:///b.bin' }] };
const three = { meta: { label: 'set' }, items: [{ uri: 'file:///a.bin' }, { uri: 'file:///b.bin' }, { uri: 'file:///c.bin' }] };

describe('PS-U1 remove() cancels a running job', () => {
  it('PS-U1 remove while createDraft hangs: nothing is signed, sent or published and no draft is left', async () => {
    const { q, api } = await makeQueue();
    const { gate, open } = gateOf();
    api.hook('createDraft', async (real) => { await gate; return real(); });
    const job = await q.enqueue(two);
    await until(() => (api.calls.createDraft ?? 0) > 0);
    q.remove(job.id);
    open();
    await q.idle();
    await tick();
    expect(api.published()).toEqual([]);
    expect({ sign: api.calls.sign ?? 0, put: api.calls.putObject ?? 0, publish: api.calls.publish ?? 0 }).toEqual({ sign: 0, put: 0, publish: 0 });
    expect(api.drafts().filter((d) => !d.deleted)).toEqual([]);
  });

  it('PS-U1 remove while putObject hangs and deleteDraft throws: the job never publishes', async () => {
    const { q, api } = await makeQueue();
    const { gate, open } = gateOf();
    api.hook('putObject', async (real) => { await gate; return real(); });
    api.hook('deleteDraft', async () => { throw coded('NETWORK', 'offline'); });
    const job = await q.enqueue(two);
    await until(() => (api.calls.putObject ?? 0) > 0);
    q.remove(job.id);
    open();
    await q.idle();
    await tick();
    expect(api.published()).toEqual([]);
    expect(api.calls.publish ?? 0).toBe(0);
    expect(q.jobs()).toEqual([]);
  });
});

describe('PS-U2 an ambiguous publish never makes a second published set', () => {
  const lostAnswer = (api: ReturnType<typeof createFakeUploadApi>) => {
    api.hook('publish', async (real, n) => { await real(); if (n === 1) throw coded('NETWORK', 'answer lost'); });
  };

  it('PS-U2 publish lands but the answer is lost, then finalize says ok:false for published rows: exactly one published set', async () => {
    const { q, api, clock } = await makeQueue();
    lostAnswer(api);
    api.hook('finalize', async (real) => {
      const res = (await real()) as { media_id: string; ok: boolean }[];
      const done = new Set(api.published().flatMap((d) => d.media));
      return res.map((r) => (done.has(r.media_id) ? { ...r, ok: false } : r));
    });
    await q.enqueue(two);
    await q.idle();
    clock.advance(120_000);
    await q.idle();
    await tick();
    expect(api.published()).toHaveLength(1);
    expect(api.drafts()).toHaveLength(1); // no second draft, no second clientId
  });

  it('PS-U2 publish lands, the answer is lost, then the retry says media not ready: still exactly one published set', async () => {
    const { q, api, clock } = await makeQueue({ notReady: (e) => (e as { code?: string }).code === 'NOT_READY' });
    api.hook('publish', async (real, n) => {
      if (n === 1) { await real(); throw coded('NETWORK', 'answer lost'); }
      if (n === 2) throw coded('NOT_READY', 'media is not ready');
      return real();
    });
    await q.enqueue(two);
    await q.idle();
    clock.advance(120_000);
    await q.idle();
    await tick();
    expect(api.published()).toHaveLength(1);
    expect(api.drafts()).toHaveLength(1);
  });

  it('PS-U2 a job that was publishing when the app died is not restarted after the reopen', async () => {
    const kv = memoryKV();
    const api = createFakeUploadApi();
    const clock = manualClock();
    lostAnswer(api);
    api.hook('finalize', async (real) => {
      const res = (await real()) as { media_id: string; ok: boolean }[];
      const done = new Set(api.published().flatMap((d) => d.media));
      return res.map((r) => (done.has(r.media_id) ? { ...r, ok: false } : r));
    });
    const q1 = await reopen(kv, { api, clock });
    await q1.enqueue(two);
    await q1.idle();
    q1.stop();
    const q2 = await reopen(kv, { api, clock });
    clock.advance(120_000);
    await q2.idle();
    await tick();
    expect(api.published()).toHaveLength(1);
  });
});

describe('PS-U3 empty and half-saved jobs never publish a short set', () => {
  it('PS-U3 enqueue with no items throws and calls nothing', async () => {
    const { q, api } = await makeQueue();
    await expect(q.enqueue({ meta: {}, items: [] })).rejects.toThrow();
    await q.idle();
    expect(q.jobs()).toEqual([]);
    expect(Object.values(api.calls).reduce((a, b) => a + b, 0)).toBe(0);
  });

  it.each([
    ['mediaIds missing', undefined],
    ['mediaIds shorter than items', 'one'],
  ])('PS-U3 a stored finalizing job with %s starts over instead of publishing a short set', async (_n, shape) => {
    const api = createFakeUploadApi();
    const kv = memoryKV();
    const clock = manualClock();
    const oldId = await api.createDraft({ clientId: 'c-old', meta: {} });
    let mediaIds: string[] | undefined;
    if (shape === 'one') {
      const g = await api.sign(oldId, [{}]);
      const it = g.items[0]!;
      await api.putObject(it.display_put_url, new Uint8Array(4), {});
      await api.putObject(it.thumb_put_url, new Uint8Array(4), {});
      mediaIds = [it.media_id];
    }
    const job: Job = {
      id: 'job-1', userId: FAKE_USER, clientId: 'c-old', meta: {}, items: [{ uri: 'file:///a.bin' }, { uri: 'file:///b.bin' }],
      state: 'finalizing', draftId: oldId, ...(mediaIds ? { mediaIds } : {}), attempts: 0, restarts: 0, progress: { done: 2, total: 2 }, createdAt: clock.now(),
    };
    await kv.setItem(FAKE_STORAGE_KEY, JSON.stringify([job]));
    const q = await reopen(kv, { api, clock });
    await q.idle();
    await tick();
    expect(api.published().filter((d) => d.clientId === 'c-old')).toEqual([]);
    const sets = api.published();
    expect(sets).toHaveLength(1);
    expect(sets[0]!.media).toHaveLength(2);
  });
});

describe('PS-U4 the server grant is checked before it is trusted', () => {
  const grantHook = (api: ReturnType<typeof createFakeUploadApi>, edit: (g: UploadGrant) => UploadGrant) => {
    api.hook('sign', async (real) => edit((await real()) as UploadGrant));
  };
  const bad: [string, (g: UploadGrant) => UploadGrant][] = [
    ['an item is missing (count differs)', (g) => ({ ...g, items: g.items.slice(0, 1) })],
    ['two items share an index', (g) => ({ ...g, items: g.items.map((i) => ({ ...i, item_index: 0 })) })],
    ['an index is out of range', (g) => ({ ...g, items: g.items.map((i, k) => ({ ...i, item_index: k + 5 })) })],
    ['an index is negative', (g) => ({ ...g, items: g.items.map((i, k) => ({ ...i, item_index: k - 1 })) })],
    ['expires_in is NaN', (g) => ({ ...g, expires_in: Number.NaN })],
    ['expires_in is zero', (g) => ({ ...g, expires_in: 0 })],
    ['expires_in is negative', (g) => ({ ...g, expires_in: -5 })],
    ['expires_in is Infinity', (g) => ({ ...g, expires_in: Number.POSITIVE_INFINITY })],
  ];
  it.each(bad)('PS-U4 %s: nothing is published, the job ends in a restart or a coded failure, and it stops', async (_n, edit) => {
    const { q, api, clock } = await makeQueue();
    grantHook(api, edit);
    await q.enqueue(two);
    await q.idle();
    for (let i = 0; i < 12; i++) { clock.advance(60_000); await q.idle(); }
    await tick();
    expect(api.published()).toEqual([]);
    const j = q.jobs()[0]!;
    expect(['failed', 'failed-retryable']).toContain(j.state);
    expect(j.restarts).toBeLessThanOrEqual(MAX_RESTARTS);
    expect(api.calls.sign ?? 0).toBeLessThanOrEqual(MAX_RESTARTS + 12); // a bounded number of attempts, never endless
  });

  it('PS-U4 a grant that runs out in the middle of the send starts over instead of using dead links', async () => {
    const api = createFakeUploadApi({ expiresIn: GRANT_MARGIN_MS / 1000 + 1 });
    const clock = manualClock();
    const { q } = await makeQueue({ api, clock, sendConcurrency: 1 });
    api.hook('putObject', async (real, n) => { if (n === 1) clock.advance(120_000); return real(); });
    await q.enqueue(three);
    await q.idle();
    await tick();
    const first = api.drafts()[0]!;
    const toFirst = api.puts.filter((p) => first.media.some((m) => p.url.includes(`/${m}/`)));
    expect(toFirst.length).toBeLessThanOrEqual(2); // only item 0 (display + thumbnail) went to the first grant
    expect(api.published()).toHaveLength(1);
    expect(api.published()[0]!.media).toHaveLength(3);
  });
});

describe('PS-U5 hostile stored state opens safely', () => {
  const USER = FAKE_USER;
  const store = { has: async () => true, release: () => {}, sweep: async () => {} };
  async function openWith(stored: string, over: Record<string, unknown> = {}) {
    const kv = memoryKV({ [FAKE_STORAGE_KEY]: stored });
    const api = createFakeUploadApi();
    const prepares: number[] = [];
    const q = await UploadQueue.open({
      api: api as UploadApi<unknown>, kv, userId: USER, storageKey: FAKE_STORAGE_KEY, now: manualClock().now, setTimer: () => () => {},
      prepare: async () => { prepares.push(1); throw coded('EXIF'); }, store, ...over,
    } as never);
    await q.idle();
    return { q, api, prepares };
  }
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  const sane = (j: Job) => Array.isArray(j.items) && j.items.every((i) => typeof i === 'object' && i !== null && typeof i.uri === 'string')
    && finite(j.attempts) && finite(j.restarts) && finite(j.createdAt) && finite(j.progress?.done) && finite(j.progress?.total);

  it('PS-U5 an entry with no items array opens without throwing and is dropped or made safe', async () => {
    const { q } = await openWith(JSON.stringify([{ id: 'j', userId: USER, state: 'draft' }]));
    expect(q.jobs().every(sane)).toBe(true);
  });

  it('PS-U5 items that is a string is dropped or made safe', async () => {
    const { q } = await openWith(JSON.stringify([{ id: 'j', userId: USER, state: 'draft', items: 'x', attempts: 0, restarts: 0, progress: { done: 0, total: 1 }, createdAt: 1 }]));
    expect(q.jobs().every(sane)).toBe(true);
  });

  it('PS-U5 a million items is dropped or capped, and nothing runs over them', async () => {
    const items = Array.from({ length: 1_000_000 }, () => ({ uri: 'file:///x' }));
    const stored = JSON.stringify([{ id: 'j', userId: USER, state: 'draft', items, attempts: 0, restarts: 0, progress: { done: 0, total: items.length }, createdAt: 1 }]);
    const { q, prepares } = await openWith(stored);
    expect(q.jobs().every((j) => j.items.length <= 10_000)).toBe(true);
    expect(prepares.length).toBeLessThanOrEqual(1);
  });

  it('PS-U5 a huge number of stored jobs is capped', async () => {
    const list = Array.from({ length: 50_000 }, (_, i) => ({ id: `j${i}`, userId: USER, state: 'published', items: [], attempts: 0, restarts: 0, progress: { done: 0, total: 0 }, createdAt: i }));
    const { q } = await openWith(JSON.stringify(list));
    expect(q.jobs().length).toBeLessThanOrEqual(10_000);
  });

  it('PS-U5 non-numeric counters and progress are dropped or made finite', async () => {
    const e = { id: 'j', userId: USER, state: 'failed', items: [{ uri: 'file:///a' }], attempts: 'many', restarts: {}, progress: { done: 'x', total: null }, createdAt: 'yesterday' };
    const { q } = await openWith(JSON.stringify([e]));
    expect(q.jobs().every(sane)).toBe(true);
  });

  it('PS-U5 a __proto__ key in a stored entry is neutralised and pollutes nothing', async () => {
    const raw = '[{"__proto__":{"polluted":true},"id":"j","userId":"' + USER + '","state":"failed","items":[{"uri":"file:///a","__proto__":{"polluted":true}}],"attempts":0,"restarts":0,"progress":{"done":0,"total":1},"createdAt":1,"meta":{"__proto__":{"polluted":true}}}]';
    const { q } = await openWith(raw);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    for (const j of q.jobs()) expect(Object.prototype.hasOwnProperty.call(j, '__proto__')).toBe(false);
  });

  it('PS-U5 a store that throws in has() does not stop the queue from opening', async () => {
    const good = { id: 'j', userId: USER, state: 'failed', items: [{ uri: 'file:///a' }], attempts: 0, restarts: 0, progress: { done: 0, total: 1 }, createdAt: 1 };
    const boom = { has: async () => { throw new Error('disk'); }, release: () => { throw new Error('disk'); }, sweep: async () => { throw new Error('disk'); } };
    const { q } = await openWith(JSON.stringify([good]), { store: boom });
    expect(q.jobs().length).toBeGreaterThanOrEqual(0);
  });
});

describe('PS-U6 migrate cannot adopt another person\'s job', () => {
  const raw = (userId: string) => ({ id: 'j', userId, clientId: 'c', meta: {}, items: [{ uri: 'file:///a' }], state: 'draft', attempts: 0, restarts: 0, progress: { done: 0, total: 1 }, createdAt: 1 });
  const adopt = (r: unknown) => ({ ...(r as Job), userId: FAKE_USER });

  it('PS-U6 a stored job of another user that migrate re-labels as ours is dropped and never sent', async () => {
    const kv = memoryKV({ [FAKE_STORAGE_KEY]: JSON.stringify([raw('someone-else')]) });
    const api = createFakeUploadApi();
    const q = await reopen(kv, { api, migrate: adopt as never });
    await q.idle();
    expect(q.jobs()).toEqual([]);
    expect(api.calls.createDraft ?? 0).toBe(0);
  });

  it('PS-U6 control: a stored job of this user that migrate passes through is kept and sent', async () => {
    const kv = memoryKV({ [FAKE_STORAGE_KEY]: JSON.stringify([raw(FAKE_USER)]) });
    const api = createFakeUploadApi();
    const q = await reopen(kv, { api, migrate: adopt as never });
    await q.idle();
    expect(q.jobs()).toHaveLength(1);
    expect(api.calls.createDraft ?? 0).toBeGreaterThan(0);
  });
});
