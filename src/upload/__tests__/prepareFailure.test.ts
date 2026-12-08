// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-110, CL-111 (docs/product/SPEC-UPLOAD-QUEUE.md), PR 1: when a job fails for good in the prepare step, the queue calls
// onFailure ONCE with a code, a step and the job id (never meta, a uri, text or bytes). Ported from the seed's prepareFailure tests.
// Written first (red) by qa-tdd, 2026-11-28.
import { memoryKV } from '../../platform';
import { UploadQueue, jobLabel, type UploadApi } from '..';
import { createFakeUploadApi, fakePrepared, manualClock, tick, until } from '../testing';

const SECRET_URI = 'file:///private/secret-folder/IMG_0001.bin';
const SECRET_TEXT = 'secret words that belong to the person';
const META = { text: SECRET_TEXT, when: '2024-07-04', where: '0.5123,-0.4567' };
/** An error whose message carries everything that must never leave the phone. */
const leaky = (code: string) => Object.assign(new Error(`${SECRET_URI} "${SECRET_TEXT}" GPS 0.5123,-0.4567 dek=c2VjcmV0a2V5 https://store.example/put?sig=abc`), { code });
type Failure = { code: string; step: string; jobId: string; error: unknown };

async function run(prepareError: unknown, over: Record<string, unknown> = {}) {
  const api = createFakeUploadApi();
  const kv = memoryKV();
  const reports: Failure[] = [];
  const q = await UploadQueue.open({
    api: api as UploadApi<unknown>, kv, userId: 'user-a', storageKey: 'test.q',
    prepare: async () => { throw prepareError; },
    now: () => 1_000_000, setTimer: () => () => {},
    onFailure: (f: Failure) => { reports.push(f); },
    ...over,
  } as never);
  await q.enqueue({ meta: META, items: [{ uri: SECRET_URI }] });
  await q.idle();
  await tick(); // a fire-and-forget hook gets one tick to land
  return { api, kv, q, reports };
}

describe('CL-110 a permanent prepare failure is reported by code only', () => {
  it.each(['EXIF', 'META_LOCATION'])('CL-110 prepare fails %s: the job is "Didn\'t send", nothing is signed, one report holding only code, step and job id', async (code) => {
    const { api, q, reports, kv } = await run(leaky(code));
    const job = q.jobs()[0]!;
    expect({ state: job.state, errorCode: job.errorCode, label: jobLabel(job) }).toEqual({ state: 'failed', errorCode: code, label: "Didn't send" });
    expect(api.calls.sign ?? 0).toBe(0);
    expect(api.calls.putObject ?? 0).toBe(0);
    expect(reports).toHaveLength(1);
    expect(Object.keys(reports[0]!).sort()).toEqual(['code', 'error', 'jobId', 'step']);
    expect({ code: reports[0]!.code, step: reports[0]!.step, jobId: reports[0]!.jobId }).toEqual({ code, step: 'prepare', jobId: job.id });
    const sent = JSON.stringify({ code: reports[0]!.code, step: reports[0]!.step, jobId: reports[0]!.jobId });
    for (const s of ['file:', 'IMG_0001', SECRET_TEXT, '0.5123', 'c2VjcmV0a2V5', 'https:', 'sig=', '2024-07-04']) expect({ s, leaked: sent.includes(s) }).toEqual({ s, leaked: false });
    expect(reports[0]!.error).toBeInstanceOf(Error); // the thrown value itself, so the app can classify it
    const saved = JSON.stringify(kv.dump()); // the saved queue holds the code, never the error's message
    expect(saved).not.toContain('sig=abc');
    expect(saved).not.toContain('c2VjcmV0a2V5');
  });

  it('CL-110 a retryable prepare failure (no signal) is not reported', async () => {
    const { q, reports } = await run(Object.assign(new Error(SECRET_URI), { code: 'NETWORK' }));
    expect(q.jobs()[0]!.state).toBe('failed-retryable');
    expect(reports).toEqual([]);
  });

  it.each([
    ['throws', () => { throw new Error('hook broke'); }],
    ['rejects', () => Promise.reject(new Error('hook broke'))],
  ])('CL-110 a report hook that %s never changes the job or throws', async (_n, hook) => {
    const calls: number[] = [];
    const rejections: unknown[] = [];
    const onRej = (e: unknown) => { rejections.push(e); };
    process.on('unhandledRejection', onRej);
    try {
      const { q } = await run(leaky('EXIF'), { onFailure: () => { calls.push(1); return hook(); } });
      await tick();
      await tick();
      expect(calls).toHaveLength(1);
      expect(q.jobs()[0]).toMatchObject({ state: 'failed', errorCode: 'EXIF' });
      expect(rejections).toEqual([]);
    } finally {
      process.off('unhandledRejection', onRej);
    }
  });

  it('CL-110 a throwing hook does not stop the next job from running', async () => {
    const api = createFakeUploadApi();
    let n = 0;
    const q = await UploadQueue.open({
      api: api as UploadApi<unknown>, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q',
      prepare: async (item: { uri: string }) => { if (item.uri.includes('bad')) throw leaky('EXIF'); return fakePrepared(); },
      now: () => 1, setTimer: () => () => {},
      onFailure: () => { n += 1; throw new Error('hook broke'); },
    } as never);
    await q.enqueue({ meta: META, items: [{ uri: 'file:///bad.bin' }] });
    await q.enqueue({ meta: META, items: [{ uri: 'file:///good.bin' }] });
    await q.idle();
    expect(n).toBe(1);
    expect(q.jobs().map((j) => j.state)).toEqual(['failed', 'published']);
  });

  it('CL-110 with no onFailure at all a permanent failure still ends the job as failed', async () => {
    const { q } = await run(leaky('EXIF'), { onFailure: undefined });
    expect(q.jobs()[0]).toMatchObject({ state: 'failed', errorCode: 'EXIF' });
  });
});

describe('CL-111 prepare failures are classified like any other', () => {
  it('CL-111 a failed prepare is forgotten: a retry prepares again, and the job then publishes', async () => {
    const api = createFakeUploadApi();
    const clock = manualClock();
    let calls = 0;
    const q = await UploadQueue.open({
      api: api as UploadApi<unknown>, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q',
      prepare: async () => { calls += 1; if (calls === 1) throw Object.assign(new Error('x'), { code: 'NETWORK' }); return fakePrepared(); },
      now: clock.now, setTimer: clock.setTimer,
    } as never);
    await q.enqueue({ meta: META, items: [{ uri: 'file:///a.bin' }] });
    await until(() => q.jobs()[0]?.state === 'failed-retryable');
    expect(q.jobs()[0]).toMatchObject({ resumeAt: 'uploading', errorCode: 'NETWORK' });
    clock.advance(2_000);
    await q.idle();
    expect(calls).toBe(2);
    expect(q.jobs()[0]!.state).toBe('published');
  });

  it('CL-111 prepare is called once per item for a job that runs through without a failure', async () => {
    const api = createFakeUploadApi();
    const seen: string[] = [];
    const q = await UploadQueue.open({
      api: api as UploadApi<unknown>, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q',
      prepare: async (item: { uri: string }) => { seen.push(item.uri); return fakePrepared(); },
    } as never);
    await q.enqueue({ meta: META, items: [{ uri: 'file:///a.bin' }, { uri: 'file:///b.bin' }] });
    await q.idle();
    expect(seen.sort()).toEqual(['file:///a.bin', 'file:///b.bin']);
  });

  it('CL-111 prepare gets the whole item, with the app\'s own fields untouched', async () => {
    const api = createFakeUploadApi();
    const seen: unknown[] = [];
    const q = await UploadQueue.open({
      api: api as UploadApi<unknown>, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q',
      prepare: async (item: unknown) => { seen.push(item); return fakePrepared(); },
    } as never);
    await q.enqueue({ meta: META, items: [{ uri: 'file:///a.bin', kind: 'still', width: 4 }] });
    await q.idle();
    expect(seen).toEqual([{ uri: 'file:///a.bin', kind: 'still', width: 4 }]);
  });

  it('CL-111 the spec of each prepared item is passed to sign unchanged, in item order', async () => {
    const api = createFakeUploadApi();
    const specs: unknown[][] = [];
    const real = api.sign.bind(api);
    (api as { sign: UploadApi<unknown>['sign'] }).sign = async (id, s) => { specs.push(s); return real(id, s); };
    const q = await UploadQueue.open({
      api: api as UploadApi<unknown>, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q',
      prepare: async (item: { uri: string }) => ({ ...fakePrepared(), spec: { from: item.uri } }),
    } as never);
    await q.enqueue({ meta: META, items: [{ uri: 'file:///a.bin' }, { uri: 'file:///b.bin' }] });
    await q.idle();
    expect(specs).toEqual([[{ from: 'file:///a.bin' }, { from: 'file:///b.bin' }]]);
  });
});
