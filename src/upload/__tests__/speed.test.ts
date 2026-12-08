// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-112 (docs/product/SPEC-UPLOAD-QUEUE.md), PR 1: sending overlaps work instead of doing one thing at a time. Ported from the seed's speed tests.
// Written first (red) by qa-tdd, 2026-11-28.
import { memoryKV } from '../../platform';
import { SEND_CONCURRENCY, UploadQueue, type UploadApi } from '..';
import { createFakeUploadApi, fakePrepared, until } from '../testing';

const tick = () => new Promise((r) => setImmediate(r));

/** Puts wait until the test releases them, so the test can see how many are in flight at once. */
function gated() {
  const api = createFakeUploadApi();
  const waiting: (() => void)[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  api.hook('putObject', async (real) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise<void>((r) => waiting.push(r));
    inFlight -= 1;
    return real();
  });
  return { api, waiting: () => waiting.length, releaseAll: () => { while (waiting.length) waiting.shift()!(); }, max: () => maxInFlight };
}

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ uri: `file:///${i}.bin` }));
const open = (api: UploadApi<unknown>, prepare: (i: { uri: string }) => Promise<ReturnType<typeof fakePrepared>> = async () => fakePrepared()) =>
  UploadQueue.open({ api, kv: memoryKV(), userId: 'user-a', storageKey: 'test.q', prepare } as never) as Promise<UploadQueue>;

async function drain(q: UploadQueue, g: ReturnType<typeof gated>) {
  for (let i = 0; i < 5000 && q.jobs().some((j) => j.state !== 'published'); i++) {
    await tick();
    g.releaseAll();
  }
}

describe('CL-112 upload speed', () => {
  it('CL-112 SEND_CONCURRENCY is 2', () => {
    expect(SEND_CONCURRENCY).toBe(2);
  });

  it("CL-112 an item's display and thumbnail are sent at the same time", async () => {
    const g = gated();
    const q = await open(g.api as UploadApi<unknown>);
    await q.enqueue({ meta: {}, items: items(1) });
    await until(() => g.waiting() >= 2);
    expect(g.waiting()).toBe(2);
    await drain(q, g);
    expect(q.jobs()[0]!.state).toBe('published');
  });

  it('CL-112 up to SEND_CONCURRENCY items are in flight at once, and progress only counts items in order', async () => {
    const g = gated();
    const q = await open(g.api as UploadApi<unknown>);
    await q.enqueue({ meta: {}, items: items(5) });
    await until(() => g.waiting() >= 4);
    for (let i = 0; i < 20; i++) await tick();
    expect(g.waiting()).toBe(4); // 2 items x (display + thumbnail), never more
    expect(q.jobs()[0]!.progress.done).toBe(0);
    await drain(q, g);
    expect(g.max()).toBe(4);
    const job = q.jobs()[0]!;
    expect(job.state).toBe('published');
    expect(job.progress).toEqual({ done: 5, total: 5 });
  });

  it('CL-112 progress.done never counts an item whose earlier neighbour is still on the wire', async () => {
    const api = createFakeUploadApi();
    const held: (() => void)[] = [];
    api.hook('putObject', async (real, n) => {
      if (n <= 2) { // the first item (display + thumbnail) is slow, the second finishes first
        await new Promise<void>((r) => held.push(r));
      }
      return real();
    });
    const q = await open(api as UploadApi<unknown>);
    await q.enqueue({ meta: {}, items: items(2) });
    await until(() => held.length === 2);
    await until(() => api.puts.length >= 2); // the second item went up (sealing is real async work, so wait for it, not for a fixed count of ticks)
    for (let i = 0; i < 30; i++) await tick();
    expect(q.jobs()[0]!.progress.done).toBe(0);
    held.forEach((r) => r());
    await q.idle();
    expect(q.jobs()[0]!.progress).toEqual({ done: 2, total: 2 });
  });

  it("CL-112 the next draft's items are prepared while the current one is sending, once each", async () => {
    const g = gated();
    const prepared: string[] = [];
    const q = await open(g.api as UploadApi<unknown>, async (it) => { prepared.push(it.uri); return fakePrepared(); });
    await q.enqueueBatch([
      { meta: {}, items: [{ uri: 'file:///first.bin' }] },
      { meta: {}, items: [{ uri: 'file:///second.bin' }] },
    ]);
    await until(() => g.waiting() >= 2); // the first job's item is on the wire
    await until(() => prepared.includes('file:///second.bin'));
    expect(q.jobs()[0]!.state).toBe('uploading');
    await drain(q, g);
    expect(q.jobs().every((j) => j.state === 'published')).toBe(true);
    expect(prepared.filter((u) => u === 'file:///second.bin')).toHaveLength(1);
  });

  it('CL-112 a failing put stops the other in-flight workers from taking new items', async () => {
    const api = createFakeUploadApi();
    api.hook('putObject', async (real, n) => { if (n === 1) throw Object.assign(new Error('x'), { code: 'RULE' }); return real(); });
    const q = await open(api as UploadApi<unknown>);
    await q.enqueue({ meta: {}, items: items(6) });
    await until(() => q.jobs()[0]?.state === 'failed');
    expect(api.calls.putObject ?? 0).toBeLessThanOrEqual(4); // never moved on to the 3rd item
  });
});
