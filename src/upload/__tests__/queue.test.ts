// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-104..CL-109, CL-113, CL-114, CL-118 (docs/product/SPEC-UPLOAD-QUEUE.md), PR 1: the upload queue survives an app kill,
// retries with backoff and never duplicates. Ported from the seed's queue tests; the server is the in-memory fake.
// Written first (red) by qa-tdd, 2026-11-28.
import { memoryKV } from '../../platform';
import {
  GRANT_MARGIN_MS, MAX_RESTARTS, UploadError, UploadQueue, backoffMs, batchLabel, jobLabel,
  type Job, type UploadApi,
} from '..';
import { createFakeUploadApi, fakePrepared, manualClock, tick, until } from '../testing';

const USER = 'user-a';
const KEY = 'test.uploadQueue.v1';
const HANG = () => new Promise<never>(() => {});
const coded = (code: string, message = 'x') => Object.assign(new Error(message), { code });
type Real = () => Promise<unknown>;

function setup() {
  const api = createFakeUploadApi();
  const kv = memoryKV();
  const clock = manualClock();
  const failures: { code: string; step: string; jobId: string }[] = [];
  const deps = (over: Record<string, unknown> = {}) => ({
    api: api as UploadApi<unknown>, kv, userId: USER, storageKey: KEY, prepare: async () => fakePrepared(),
    now: clock.now, setTimer: clock.setTimer,
    onFailure: (f: { code: string; step: string; jobId: string }) => { failures.push({ code: f.code, step: f.step, jobId: f.jobId }); },
    ...over,
  });
  const open = (over: Record<string, unknown> = {}) => UploadQueue.open(deps(over) as never) as Promise<UploadQueue>;
  const live = () => api.drafts().filter((d) => !d.deleted);
  const input = { meta: { label: 'first set', tags: ['a', 'b'] }, items: [{ uri: 'file:///a.bin' }, { uri: 'file:///b.bin' }] };
  return { api, kv, clock, deps, open, live, input, failures };
}

describe('CL-104 UploadQueue state machine', () => {
  it('CL-104 goes draft, uploading, finalizing, published and is published only after publish', async () => {
    const s = setup();
    const seen: string[] = [];
    const q = await s.open();
    q.subscribe(() => { const j = q.jobs()[0]; if (j && seen[seen.length - 1] !== j.state) seen.push(j.state); });
    await q.enqueue(s.input);
    await q.idle();
    expect(seen).toEqual(['draft', 'uploading', 'finalizing', 'published']);
    expect(s.api.published()).toHaveLength(1);
  });

  it('CL-104 the draft is not visible as published while publish has not answered', async () => {
    const s = setup();
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    s.api.hook('publish', async (real) => { await gate; return real(); });
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => (s.api.calls.publish ?? 0) > 0);
    expect(s.api.drafts()).toHaveLength(1);
    expect(s.api.published()).toEqual([]);
    expect(q.jobs()[0]!.state).toBe('finalizing');
    release();
    await q.idle();
    expect(s.api.published()).toHaveLength(1);
    expect(q.jobs()[0]!.state).toBe('published');
  });

  it('CL-104 onPublished is called once, with a copy of the job', async () => {
    const s = setup();
    const got: Job[] = [];
    const q = await s.open({ onPublished: (j: Job) => { got.push(j); } });
    await q.enqueue(s.input);
    await q.idle();
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ state: 'published', userId: USER });
    got[0]!.state = 'draft'; // a copy: changing it never changes the queue
    expect(q.jobs()[0]!.state).toBe('published');
  });
});

describe('CL-105 every step is saved before the next call', () => {
  const stored = async (kv: ReturnType<typeof memoryKV>) => JSON.parse((await kv.getItem(KEY))!) as Record<string, unknown>[];
  it.each([
    ['createDraft', { state: 'draft' }],
    ['sign', { state: 'uploading', signing: true }],
    ['putObject', { state: 'uploading', signing: true }],
    ['finalize', { state: 'finalizing' }],
    ['publish', { state: 'finalizing' }],
  ] as [string, Record<string, unknown>][])('CL-105 while %s hangs, storage holds one step behind it, never ahead', async (method, expected) => {
    const s = setup();
    s.api.hook(method as 'sign', HANG);
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => (s.api.calls[method] ?? 0) > 0);
    for (let i = 0; i < 10; i++) await tick();
    const rows = await stored(s.kv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: USER, ...expected });
    q.stop();
  });

  it('CL-105 the saved job has the draft id once createDraft answered, and the media ids once sign answered', async () => {
    const s = setup();
    s.api.hook('putObject', HANG);
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => (s.api.calls.putObject ?? 0) > 0);
    const row = (await stored(s.kv))[0]!;
    expect(row.draftId).toBe(s.api.drafts()[0]!.id);
    expect(row.mediaIds).toHaveLength(2);
    q.stop();
  });
});

describe('CL-106 app kill and resume: no duplicate, no partial draft', () => {
  it.each([
    ['after createDraft ran but before its answer was saved', 'createDraft', async (real: Real) => { await real(); return HANG(); }],
    ['in the middle of sending the bytes', 'putObject', async (real: Real, n: number) => (n === 2 ? HANG() : real())],
    ['after finalize, before publish', 'publish', HANG],
    ['while sign was answering', 'sign', async (real: Real) => { await real(); return HANG(); }],
  ] as [string, string, (real: Real, n: number) => Promise<unknown>][])('CL-106 killed %s resumes on reopen and publishes exactly one draft', async (_label, method, hook) => {
    const s = setup();
    s.api.hook(method as 'sign', hook);
    const q1 = await s.open();
    await q1.enqueue(s.input);
    await until(() => (s.api.calls[method] ?? 0) > 0 && s.api.drafts().length > 0);
    await tick();
    q1.stop(); // app killed: grants and timers are gone
    s.api.hook(method as 'sign', undefined);
    const q2 = await s.open();
    await q2.idle();
    expect(q2.jobs()[0]?.state).toBe('published');
    expect(s.live()).toHaveLength(1);
    expect(s.api.published()).toHaveLength(1);
    expect(s.api.published()[0]!.media).toHaveLength(2);
    expect(s.api.published()[0]!.meta).toEqual(s.input.meta);
  });

  it('CL-106 a lost createDraft answer is retried with the same clientId and gives one draft', async () => {
    const s = setup();
    s.api.hook('createDraft', async (real, n) => { const r = await real(); if (n === 1) throw coded('NETWORK'); return r; });
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    s.clock.advance(60_000);
    await q.idle();
    expect(s.api.calls.createDraft).toBe(2);
    expect(s.api.drafts()).toHaveLength(1);
    expect(q.jobs()[0]!.state).toBe('published');
  });

  const five = Array.from({ length: 5 }, (_, i) => ({ uri: `file:///${i}.bin` }));
  it.each([
    ['while creating the draft', 'createDraft', HANG],
    ['after 3 of 5 items uploaded', 'putObject', async (real: Real, n: number) => (n > 6 ? HANG() : real())],
    ['while finishing the items', 'finalize', HANG],
    ['while publishing', 'publish', HANG],
  ] as [string, string, (real: Real, n: number) => Promise<unknown>][])('CL-106 a 5-item job killed %s reopens as one published draft with all five items', async (_stage, method, hook) => {
    const s = setup();
    s.api.hook(method as 'sign', hook);
    const q1 = await s.open();
    await q1.enqueue({ ...s.input, items: five });
    await until(() => (s.api.calls[method] ?? 0) > 0);
    for (let i = 0; i < 20; i++) await tick();
    q1.stop();
    s.api.hook(method as 'sign', undefined);
    const q2 = await s.open();
    await q2.idle();
    expect(s.live()).toHaveLength(1);
    expect(s.api.published()).toHaveLength(1);
    expect(s.api.published()[0]!.media).toHaveLength(5);
    expect(q2.jobs()[0]!.state).toBe('published');
  });
});

describe('CL-107 restart: a lost grant starts over under a fresh clientId', () => {
  it('CL-107 a grant lost in a kill: the old draft is deleted, one draft is live and published', async () => {
    const s = setup();
    s.api.hook('putObject', HANG);
    const q1 = await s.open();
    await q1.enqueue(s.input);
    await until(() => (s.api.calls.putObject ?? 0) > 0);
    q1.stop();
    s.api.hook('putObject', undefined);
    const q2 = await s.open();
    await q2.idle();
    const all = s.api.drafts();
    expect(all.filter((d) => d.deleted)).toHaveLength(1);
    expect(s.live()).toHaveLength(1);
    expect(all[0]!.clientId).not.toBe(all[1]!.clientId);
    expect(s.api.published()).toHaveLength(1);
  });

  it('CL-107 a grant that has run past expires_in minus GRANT_MARGIN_MS restarts instead of sending', async () => {
    const s = setup();
    const api = createFakeUploadApi({ expiresIn: 100 });
    api.hook('putObject', async (real, n) => { if (n === 1) throw coded('NETWORK'); return real(); });
    const q = await s.open({ api });
    await q.enqueue(s.input);
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    expect(GRANT_MARGIN_MS).toBeGreaterThan(0);
    s.clock.advance(100_000 - GRANT_MARGIN_MS + 1_000);
    await q.idle();
    const all = api.drafts();
    expect(all).toHaveLength(2);
    expect(all[0]!.deleted).toBe(true);
    expect(all[0]!.clientId).not.toBe(all[1]!.clientId);
    expect(api.published()).toHaveLength(1);
    expect(q.jobs()[0]).toMatchObject({ state: 'published', restarts: 1 });
  });

  it('CL-107 a finalize with any ok:false deletes the draft and starts over', async () => {
    const s = setup();
    s.api.hook('finalize', async (real, n) => {
      const r = (await real()) as { media_id: string; ok: boolean }[];
      return n === 1 ? r.map((x, i) => ({ ...x, ok: i !== 0 })) : r;
    });
    const q = await s.open();
    await q.enqueue(s.input);
    await q.idle();
    expect(s.api.drafts()).toHaveLength(2);
    expect(s.api.drafts()[0]!.deleted).toBe(true);
    expect(s.api.published()).toHaveLength(1);
    expect(q.jobs()[0]!.restarts).toBe(1);
  });

  it('CL-107 a publish refused as not ready starts over only when notReady says so', async () => {
    const s = setup();
    s.api.hook('publish', async (real, n) => { if (n === 1) throw coded('NOT_READY'); return real(); });
    const q = await s.open({ notReady: (e: unknown) => (e as { code?: string }).code === 'NOT_READY' });
    await q.enqueue(s.input);
    await q.idle();
    expect(q.jobs()[0]).toMatchObject({ state: 'published', restarts: 1 });
    expect(s.api.drafts()[0]!.deleted).toBe(true);
    expect(s.failures).toEqual([]);

    const t = setup();
    t.api.hook('publish', async (real, n) => { if (n === 1) throw coded('NOT_READY'); return real(); });
    const q2 = await t.open(); // no notReady: the same error is just a failure
    await q2.enqueue(t.input);
    await q2.idle();
    expect(q2.jobs()[0]).toMatchObject({ state: 'failed', errorCode: 'NOT_READY', restarts: 0 });
  });

  it('CL-107 after MAX_RESTARTS restarts the job fails with TOO_MANY_RESTARTS, reported once', async () => {
    const s = setup();
    s.api.hook('finalize', async (real) => ((await real()) as { media_id: string }[]).map((x) => ({ ...x, ok: false })));
    const q = await s.open();
    await q.enqueue(s.input);
    await q.idle();
    expect(MAX_RESTARTS).toBe(3);
    expect(q.jobs()[0]).toMatchObject({ state: 'failed', errorCode: 'TOO_MANY_RESTARTS', restarts: MAX_RESTARTS });
    expect(s.api.drafts()).toHaveLength(MAX_RESTARTS + 1);
    expect(s.failures).toHaveLength(1);
    expect(s.failures[0]).toMatchObject({ code: 'TOO_MANY_RESTARTS', step: 'restart' });
  });

  it('CL-107 keys and put URLs are never written to storage, at any step', async () => {
    const s = setup();
    const secrets: string[] = [];
    const real = s.api;
    const spy: UploadApi<unknown> = {
      createDraft: (i) => real.createDraft(i),
      deleteDraft: (id) => real.deleteDraft(id),
      sign: async (id, specs) => {
        const g = await real.sign(id, specs);
        g.items.forEach((it) => secrets.push(it.dek, it.display_put_url, it.thumb_put_url));
        return g;
      },
      putObject: async (url, bytes, headers) => {
        await real.putObject(url, bytes, headers);
        expect(JSON.stringify(s.kv.dump())).not.toContain(url);
      },
      finalize: (ids) => real.finalize(ids),
      publish: (id) => real.publish(id),
    };
    const q = await s.open({ api: spy });
    await q.enqueue(s.input);
    await q.idle();
    expect(secrets).toHaveLength(6);
    const saved = JSON.stringify(s.kv.dump());
    for (const secret of secrets) expect({ secret, saved: saved.includes(secret) }).toEqual({ secret, saved: false });
    expect(q.jobs()[0]!.state).toBe('published');
  });
});

describe('CL-108 retry with backoff', () => {
  it('CL-108 shows "Waiting to send" while it waits, then resumes by its own timer', async () => {
    const s = setup();
    let offline = true;
    s.api.hook('putObject', async (real) => { if (offline) throw coded('NETWORK'); return real(); });
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    expect(q.jobs()[0]).toMatchObject({ resumeAt: 'uploading', attempts: 1 });
    expect(jobLabel(q.jobs()[0]!)).toBe('Waiting to send');
    expect(s.clock.pending()).toEqual([backoffMs(1)]);
    s.clock.advance(backoffMs(1));
    await until(() => q.jobs()[0]?.attempts === 2);
    expect(q.jobs()[0]!.state).toBe('failed-retryable');
    offline = false;
    s.clock.advance(backoffMs(2));
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('published');
    expect(s.live()).toHaveLength(1);
    expect(s.failures).toEqual([]);
  });

  it('CL-108 backoff is 2, 4, 8, 15, 30 seconds and never more than 30 s, also for zero and negative attempts', () => {
    expect([1, 2, 3, 4, 5].map(backoffMs)).toEqual([2_000, 4_000, 8_000, 15_000, 30_000]);
    const d = [0, -3, 1, 2, 3, 4, 5, 6, 10, 50, 1e9].map(backoffMs);
    expect(Math.max(...d)).toBeLessThanOrEqual(30_000);
    expect(backoffMs(0)).toBe(2_000);
    expect(backoffMs(-3)).toBe(2_000);
    expect(backoffMs(6)).toBe(30_000);
  });

  it('CL-108 kick() retries right away instead of waiting', async () => {
    const s = setup();
    let offline = true;
    s.api.hook('createDraft', async (real) => { if (offline) throw coded('NETWORK'); return real(); });
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    offline = false;
    q.kick();
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('published');
  });

  it('CL-108 a job that was waiting when the app died is due at open, with no timer needed', async () => {
    const s = setup();
    let offline = true;
    s.api.hook('putObject', async (real) => { if (offline) throw coded('NETWORK'); return real(); });
    const q1 = await s.open();
    await q1.enqueue(s.input);
    await until(() => q1.jobs()[0]?.state === 'failed-retryable');
    q1.stop();
    offline = false;
    const q2 = await s.open(); // the clock has not moved
    await q2.idle();
    expect(q2.jobs()[0]!.state).toBe('published');
  });

  it('CL-108 retry(id) re-queues a failed job; remove(id) deletes its unpublished draft and drops it', async () => {
    const s = setup();
    let deny = true;
    s.api.hook('createDraft', async (real) => { if (deny) throw coded('RULE'); return real(); });
    const q = await s.open();
    const job = await q.enqueue(s.input);
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('failed');
    deny = false;
    q.retry(job.id);
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('published');
    expect(q.jobs()[0]!.errorCode).toBeUndefined();
    q.remove(job.id);
    expect(q.jobs()).toEqual([]);

    const t = setup();
    t.api.hook('putObject', HANG);
    const q2 = await t.open();
    const j2 = await q2.enqueue(t.input);
    await until(() => (t.api.calls.putObject ?? 0) > 0);
    q2.remove(j2.id);
    await until(() => t.api.drafts()[0]?.deleted === true);
    expect(q2.jobs()).toEqual([]);
    expect(t.api.published()).toEqual([]);
    q2.stop();
  });

  it('CL-108 retry() on an unknown id or a job that is not failed does nothing', async () => {
    const s = setup();
    const q = await s.open();
    const job = await q.enqueue(s.input);
    await q.idle();
    q.retry('nope');
    q.retry(job.id); // published
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('published');
    expect(s.api.calls.createDraft).toBe(1);
  });
});

describe('CL-109 permanent failures', () => {
  it('CL-109 a rule error stops retrying, says so, and is reported exactly once', async () => {
    const s = setup();
    s.api.hook('createDraft', async () => { throw coded('42501'); });
    const q = await s.open();
    await q.enqueue(s.input);
    await q.idle();
    expect(q.jobs()[0]).toMatchObject({ state: 'failed', errorCode: '42501', resumeAt: 'draft' });
    expect(s.clock.pending()).toEqual([]);
    s.clock.advance(120_000);
    await q.idle();
    expect(s.api.calls.createDraft).toBe(1);
    expect(jobLabel(q.jobs()[0]!)).toBe("Didn't send");
    expect(s.failures).toEqual([{ code: '42501', step: 'create', jobId: q.jobs()[0]!.id }]);
  });

  it('CL-109 a failed job resumes at the step it left when retried', async () => {
    const s = setup();
    let deny = true;
    s.api.hook('finalize', async (real) => { if (deny) throw coded('RULE'); return real(); });
    const q = await s.open();
    const job = await q.enqueue(s.input);
    await q.idle();
    expect(q.jobs()[0]).toMatchObject({ state: 'failed', resumeAt: 'finalizing' });
    deny = false;
    q.retry(job.id);
    await q.idle();
    expect(q.jobs()[0]!.state).toBe('published');
    expect(s.api.calls.createDraft).toBe(1);
    expect(s.api.calls.putObject).toBe(4);
  });

  it('CL-109 a retryable failure does not call onFailure; a classifier can make AUTH permanent or retryable', async () => {
    const s = setup();
    s.api.hook('sign', async () => { throw coded('AUTH'); });
    const q = await s.open();
    await q.enqueue(s.input);
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    expect(s.failures).toEqual([]);
    q.stop();

    const t = setup();
    t.api.hook('sign', async () => { throw coded('AUTH'); });
    const q2 = await t.open({ classify: (e: unknown) => ({ code: (e as { code: string }).code, retryable: false }) });
    await q2.enqueue(t.input);
    await q2.idle();
    expect(q2.jobs()[0]).toMatchObject({ state: 'failed', errorCode: 'AUTH' });
    expect(t.failures).toHaveLength(1);
  });

  it('CL-109 errorCode is the classifier code if it is 1 to 20 letters, digits or underscores, else UNKNOWN', async () => {
    const run = async (code: string) => {
      const s = setup();
      s.api.hook('createDraft', async () => { throw new Error('boom'); });
      const q = await s.open({ classify: () => ({ code, retryable: false }) });
      await q.enqueue(s.input);
      await q.idle();
      return q.jobs()[0]!.errorCode;
    };
    expect(await run('RULE_42')).toBe('RULE_42');
    expect(await run('A'.repeat(20))).toBe('A'.repeat(20));
    expect(await run('A'.repeat(21))).toBe('UNKNOWN');
    expect(await run('')).toBe('UNKNOWN');
    expect(await run('has space')).toBe('UNKNOWN');
    expect(await run('https://x.example/?k=1')).toBe('UNKNOWN');
  });

  it('CL-109 a stopped queue does not report or change a job when a call fails after stop()', async () => {
    const s = setup();
    s.api.hook('createDraft', async () => { await tick(); throw coded('RULE'); });
    const q = await s.open();
    await q.enqueue(s.input);
    q.stop();
    for (let i = 0; i < 10; i++) await tick();
    expect(s.failures).toEqual([]);
    expect(JSON.parse((await s.kv.getItem(KEY))!)[0].state).toBe('draft');
  });
});

describe('CL-113 batches', () => {
  const sizes = [10, 10, 10, 10, 8];
  const entries = () => {
    let k = 0;
    return sizes.map((n, i) => ({ meta: { n: i }, items: Array.from({ length: n }, () => ({ uri: `file:///p${++k}.bin` })) }));
  };

  it('CL-113 batchLabel reads "Sending 12 of 48 items…" across the batch, then "Sent 48 items"', () => {
    expect(batchLabel({ done: 11, total: 48 })).toBe('Sending 12 of 48 items…');
    expect(batchLabel({ done: 0, total: 48 })).toBe('Sending 1 of 48 items…');
    expect(batchLabel({ done: 48, total: 48 })).toBe('Sent 48 items');
    expect(batchLabel({ done: 1, total: 1 })).toBe('Sent 1 item');
  });

  it('CL-113 each draft is created with the same batch id and size, and the batch id is returned', async () => {
    const s = setup();
    const q = await s.open();
    const batchId = await q.enqueueBatch(entries());
    await q.idle();
    const drafts = s.api.drafts();
    expect(drafts).toHaveLength(5);
    expect(new Set(drafts.map((d) => d.batch?.id))).toEqual(new Set([batchId]));
    expect(drafts.every((d) => d.batch?.size === 5)).toBe(true);
    expect(drafts.map((d) => d.meta)).toEqual([0, 1, 2, 3, 4].map((n) => ({ n })));
    expect(s.api.published()).toHaveLength(5);
    expect(q.batchProgress(batchId)).toEqual({ done: 48, total: 48 });
  });

  it('CL-113 all jobs are saved in one write before any call is made', async () => {
    const s = setup();
    let writes = 0;
    const kv = { ...s.kv, setItem: async (k: string, v: string) => { writes += 1; return s.kv.setItem(k, v); } };
    s.api.hook('createDraft', HANG);
    const q = await s.open({ kv });
    const before = writes;
    await q.enqueueBatch(entries());
    await until(() => (s.api.calls.createDraft ?? 0) > 0);
    expect(writes - before).toBe(1);
    expect(JSON.parse((await s.kv.getItem(KEY))!)).toHaveLength(5);
    q.stop();
  });

  it('CL-113 refuses 0 entries and more than maxBatch entries with UploadError BATCH_SIZE and writes nothing', async () => {
    const s = setup();
    const q = await s.open({ maxBatch: 3 });
    const one = (n: number) => ({ meta: {}, items: [{ uri: `file:///${n}.bin` }] });
    for (const bad of [[], [1, 2, 3, 4].map(one)]) {
      const err = await q.enqueueBatch(bad).then(() => null, (e: unknown) => e);
      expect(err).toBeInstanceOf(UploadError);
      expect(err).toMatchObject({ code: 'BATCH_SIZE' });
    }
    expect(q.jobs()).toEqual([]);
    expect(await s.kv.getItem(KEY)).toBeNull();
    expect(s.api.calls.createDraft ?? 0).toBe(0);
    await expect(q.enqueueBatch([1, 2, 3].map(one))).resolves.toEqual(expect.any(String));
  });

  it('CL-113 the default maxBatch is 100: 101 entries are refused', async () => {
    const s = setup();
    s.api.hook('createDraft', HANG);
    const q = await s.open();
    const many = Array.from({ length: 101 }, (_, i) => ({ meta: {}, items: [{ uri: `file:///${i}.bin` }] }));
    await expect(q.enqueueBatch(many)).rejects.toMatchObject({ code: 'BATCH_SIZE' });
    expect(q.jobs()).toEqual([]);
  });

  it('CL-113 progress counts items across jobs while sending; a finalizing job counts all its items', async () => {
    const s = setup();
    s.api.hook('createDraft', async (real, n) => (n === 2 ? HANG() : real()));
    const q = await s.open();
    const batchId = await q.enqueueBatch(entries());
    await until(() => (s.api.calls.createDraft ?? 0) >= 2);
    await tick();
    expect(q.batchProgress(batchId)).toEqual({ done: 10, total: 48 });
    expect(batchLabel(q.batchProgress(batchId))).toBe('Sending 11 of 48 items…');
    expect(q.activeBatches()).toEqual([{ batchId, done: 10, total: 48 }]);
    q.stop();
  });

  it('CL-113 a finalizing job counts all its items', async () => {
    const s = setup();
    s.api.hook('publish', HANG);
    const q = await s.open();
    const batchId = await q.enqueueBatch([{ meta: {}, items: [{ uri: 'file:///1.bin' }, { uri: 'file:///2.bin' }, { uri: 'file:///3.bin' }] }]);
    await until(() => (s.api.calls.publish ?? 0) > 0);
    expect(q.jobs()[0]!.state).toBe('finalizing');
    expect(q.batchProgress(batchId)).toEqual({ done: 3, total: 3 });
    q.stop();
  });

  it('CL-113 activeBatches lists nothing once every job is published', async () => {
    const s = setup();
    const q = await s.open();
    await q.enqueueBatch(entries());
    await q.idle();
    expect(q.activeBatches()).toEqual([]);
  });

  it('CL-113 killed mid-batch and reopened, the rest finish: 5 drafts, 48 items, no duplicates', async () => {
    const s = setup();
    s.api.hook('putObject', async (real, n) => (n === 91 ? HANG() : real())); // 2 puts per item: item 46 is on the wire
    const q1 = await s.open();
    const batchId = await q1.enqueueBatch(entries());
    await until(() => (s.api.calls.putObject ?? 0) >= 91);
    await tick();
    q1.stop();
    s.api.hook('putObject', undefined);
    const q2 = await s.open();
    await q2.idle();
    expect(s.live()).toHaveLength(5);
    expect(s.api.published()).toHaveLength(5);
    expect(s.api.published().reduce((n, d) => n + d.media.length, 0)).toBe(48);
    expect(q2.batchProgress(batchId)).toEqual({ done: 48, total: 48 });
  });
});

describe('CL-114 shared device', () => {
  it("never runs, lists, retries or removes another user's job", async () => {
    const s = setup();
    s.api.hook('createDraft', HANG);
    const qa = await s.open();
    const job = await qa.enqueue(s.input);
    qa.stop();
    s.api.hook('createDraft', undefined);
    const qb = await s.open({ userId: 'user-b' });
    await qb.idle();
    expect(qb.jobs()).toEqual([]);
    expect(s.api.calls.createDraft ?? 0).toBe(1); // only user A's own hung call
    qb.retry(job.id);
    qb.remove(job.id);
    await qb.idle();
    const saved = JSON.parse((await s.kv.getItem(KEY))!) as { id: string; userId: string }[];
    expect(saved.map((j) => j.id)).toEqual([job.id]);
    expect(saved[0]!.userId).toBe(USER);
    expect(s.api.calls.deleteDraft ?? 0).toBe(0); // user B's remove() never reached user A's draft
  });

  it("CL-114 a user's own job still runs when another user's job is saved beside it", async () => {
    const s = setup();
    s.api.hook('createDraft', HANG);
    const qa = await s.open();
    await qa.enqueue(s.input);
    qa.stop();
    s.api.hook('createDraft', undefined);
    const qb = await s.open({ userId: 'user-b' });
    await qb.enqueue(s.input);
    await qb.idle();
    expect(qb.jobs()).toHaveLength(1);
    expect(qb.jobs()[0]!.state).toBe('published');
    const saved = JSON.parse((await s.kv.getItem(KEY))!) as { userId: string; state: string }[];
    expect(saved.find((j) => j.userId === USER)!.state).toBe('draft');
  });
});

describe('CL-118 words', () => {
  const job = (state: Job['state'], done = 0, total = 5) => ({ state, progress: { done, total } }) as Job;
  it('CL-118 jobLabel gives the seed sentences with the default neutral words', () => {
    expect(jobLabel(job('draft'))).toBe('Getting ready…');
    expect(jobLabel(job('uploading', 1, 5))).toBe('Sending 2 of 5…');
    expect(jobLabel(job('uploading', 0, 1))).toBe('Sending…');
    expect(jobLabel(job('finalizing'))).toBe('Almost done…');
    expect(jobLabel(job('published'))).toBe('Sent');
    expect(jobLabel(job('failed-retryable'))).toBe('Waiting to send');
    expect(jobLabel(job('failed'))).toBe("Didn't send");
  });

  it('CL-118 never says "Sending 0 of n" and never counts past the total', () => {
    expect(jobLabel(job('uploading', 0, 5))).toBe('Sending 1 of 5…');
    expect(jobLabel(job('uploading', 5, 5))).toBe('Sending 5 of 5…');
    expect(jobLabel(job('uploading', 9, 5))).toBe('Sending 5 of 5…');
    expect(batchLabel({ done: 0, total: 3 })).not.toMatch(/Sending 0 /);
    expect(batchLabel({ done: 99, total: 3 })).toBe('Sent 3 items');
    expect(batchLabel({ done: 2, total: 3 })).toBe('Sending 3 of 3 items…');
  });

  it('CL-118 batchLabel uses the nouns it is given (one and many)', () => {
    const words = { noun: { one: 'file', many: 'files' } };
    expect(batchLabel({ done: 11, total: 48 }, words)).toBe('Sending 12 of 48 files…');
    expect(batchLabel({ done: 48, total: 48 }, words)).toBe('Sent 48 files');
    expect(batchLabel({ done: 1, total: 1 }, words)).toBe('Sent 1 file');
  });

  it('CL-118 jobLabel uses injected sentences', () => {
    expect(jobLabel(job('published'), { sent: 'Delivered' } as never)).toBe('Delivered');
    expect(jobLabel(job('failed'), { failed: 'Not sent' } as never)).toBe('Not sent');
  });
});
