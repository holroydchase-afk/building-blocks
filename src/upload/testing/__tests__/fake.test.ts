// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-121 (docs/product/SPEC-UPLOAD-QUEUE.md), PR 1: the in-memory server and the helpers of `./upload/testing`.
// Written first (red) by qa-tdd, 2026-11-28.
import type { UploadGrant } from '../..';
import { createFakeUploadApi, fakePrepared, makeQueue, manualClock, reopen, tick, until } from '..';

const HANG = () => new Promise<never>(() => {});
const input = (id = 'client-1', meta: unknown = { a: 1 }) => ({ clientId: id, meta });
const specs = (n: number) => Array.from({ length: n }, (_, i) => ({ n: i }));
async function drafted(n = 2) {
  const api = createFakeUploadApi();
  const id = await api.createDraft(input());
  const grant: UploadGrant = await api.sign(id, specs(n));
  return { api, id, grant };
}

describe('CL-121 createFakeUploadApi: drafts', () => {
  it('CL-121 createDraft is idempotent on clientId and keeps the meta and batch it was given', async () => {
    const api = createFakeUploadApi();
    const a = await api.createDraft({ clientId: 'c1', meta: { k: 'v' }, batch: { id: 'b1', size: 3 } });
    const b = await api.createDraft({ clientId: 'c1', meta: { k: 'v' }, batch: { id: 'b1', size: 3 } });
    const c = await api.createDraft(input('c2'));
    expect(b).toBe(a);
    expect(c).not.toBe(a);
    expect(api.drafts()).toHaveLength(2);
    expect(api.drafts()[0]).toMatchObject({ id: a, clientId: 'c1', meta: { k: 'v' }, batch: { id: 'b1', size: 3 }, deleted: false });
    expect(api.calls.createDraft).toBe(3);
  });

  it('CL-121 deleteDraft is idempotent, marks the draft deleted, and a deleted draft is never published', async () => {
    const { api, id } = await drafted(1);
    await api.deleteDraft(id);
    await api.deleteDraft(id);
    await api.deleteDraft('never-existed');
    expect(api.drafts()[0]!.deleted).toBe(true);
    expect(api.published()).toEqual([]);
  });
});

describe('CL-121 createFakeUploadApi: grants and objects', () => {
  it('CL-121 sign issues one grant item per spec: indexes, distinct keys and put URLs, headers, a positive expires_in', async () => {
    const { grant } = await drafted(3);
    expect(grant.expires_in).toBeGreaterThan(60); // longer than the queue's safety margin
    expect(grant.items.map((i) => i.item_index)).toEqual([0, 1, 2]);
    const urls = grant.items.flatMap((i) => [i.display_put_url, i.thumb_put_url]);
    expect(new Set(urls).size).toBe(6);
    expect(new Set(grant.items.map((i) => i.dek)).size).toBe(3);
    expect(new Set(grant.items.map((i) => i.media_id)).size).toBe(3);
    for (const i of grant.items) expect(typeof i.required_headers).toBe('object');
  });

  it('CL-121 the grant lifetime is an option', async () => {
    const api = createFakeUploadApi({ expiresIn: 90 });
    const id = await api.createDraft(input());
    expect((await api.sign(id, specs(1))).expires_in).toBe(90);
  });

  it('CL-121 putObject records (url, byteLength)', async () => {
    const { api, grant } = await drafted(1);
    await api.putObject(grant.items[0]!.display_put_url, new Uint8Array(10), {});
    await api.putObject(grant.items[0]!.thumb_put_url, new Uint8Array(4), {});
    expect(api.puts).toEqual([
      { url: grant.items[0]!.display_put_url, byteLength: 10 },
      { url: grant.items[0]!.thumb_put_url, byteLength: 4 },
    ]);
  });

  it('CL-121 finalize reports ok only for items whose display and thumbnail were both put', async () => {
    const { api, grant } = await drafted(3);
    const [a, b, c] = grant.items;
    await api.putObject(a!.display_put_url, new Uint8Array(1), {});
    await api.putObject(a!.thumb_put_url, new Uint8Array(1), {});
    await api.putObject(b!.display_put_url, new Uint8Array(1), {}); // thumbnail missing
    const res = await api.finalize(grant.items.map((i) => i.media_id));
    expect(res).toEqual([
      { media_id: a!.media_id, ok: true },
      { media_id: b!.media_id, ok: false },
      { media_id: c!.media_id, ok: false },
    ]);
  });
});

describe('CL-121 createFakeUploadApi: publish', () => {
  it('CL-121 publish is refused with a coded error while media is missing, and the draft stays unpublished', async () => {
    const { api, id, grant } = await drafted(1);
    const err = await api.publish(id).then(() => null, (e: unknown) => e as { code?: unknown });
    expect(err).not.toBeNull();
    expect(typeof err!.code).toBe('string');
    expect(api.published()).toEqual([]);
    await api.putObject(grant.items[0]!.display_put_url, new Uint8Array(1), {});
    await api.putObject(grant.items[0]!.thumb_put_url, new Uint8Array(1), {});
    await api.finalize([grant.items[0]!.media_id]);
    await api.publish(id);
    expect(api.published()).toHaveLength(1);
  });

  it('CL-121 publish is idempotent and published() lists each published draft once, with its meta and media', async () => {
    const { api, id, grant } = await drafted(2);
    for (const i of grant.items) {
      await api.putObject(i.display_put_url, new Uint8Array(1), {});
      await api.putObject(i.thumb_put_url, new Uint8Array(1), {});
    }
    await api.finalize(grant.items.map((i) => i.media_id));
    await api.publish(id);
    await api.publish(id);
    expect(api.published()).toHaveLength(1);
    expect(api.published()[0]).toMatchObject({ id, meta: { a: 1 } });
    expect(api.published()[0]!.media).toHaveLength(2);
  });

  it('CL-121 a draft with no media at all can be published', async () => {
    const api = createFakeUploadApi();
    const id = await api.createDraft(input());
    await api.publish(id);
    expect(api.published()).toHaveLength(1);
  });
});

describe('CL-121 createFakeUploadApi: hooks', () => {
  it('CL-121 a hook can hang a call, and clearing it lets the next call through', async () => {
    const api = createFakeUploadApi();
    api.hook('createDraft', HANG);
    let done = false;
    void api.createDraft(input()).then(() => { done = true; });
    for (let i = 0; i < 10; i++) await tick();
    expect(done).toBe(false);
    api.hook('createDraft', undefined);
    await api.createDraft(input('c2'));
    expect(api.calls.createDraft).toBe(2);
  });

  it('CL-121 a hook can throw, and receives the real call and its 1-based call number', async () => {
    const api = createFakeUploadApi();
    const seen: number[] = [];
    api.hook('createDraft', async (real, n) => { seen.push(n); if (n === 1) throw new Error('offline'); return real(); });
    await expect(api.createDraft(input())).rejects.toThrow('offline');
    expect(api.drafts()).toHaveLength(0);
    await expect(api.createDraft(input())).resolves.toEqual(expect.any(String));
    expect(seen).toEqual([1, 2]);
  });

  it('CL-121 a hook can lose the answer after the effect happened', async () => {
    const api = createFakeUploadApi();
    api.hook('createDraft', async (real) => { await real(); throw new Error('answer lost'); });
    await expect(api.createDraft(input())).rejects.toThrow('answer lost');
    expect(api.drafts()).toHaveLength(1);
  });

  it('CL-121 a hook on one method does not touch the others', async () => {
    const api = createFakeUploadApi();
    api.hook('publish', HANG);
    const id = await api.createDraft(input());
    await api.deleteDraft(id);
    expect(api.calls.publish ?? 0).toBe(0);
  });
});

describe('CL-121 manualClock, tick, until, fakePrepared', () => {
  it('CL-121 timers fire only when time is advanced; a cancelled timer never fires; pending() shows the waits', () => {
    const c = manualClock();
    const fired: string[] = [];
    const t0 = c.now();
    c.setTimer(() => fired.push('a'), 1_000);
    const cancel = c.setTimer(() => fired.push('b'), 2_000);
    c.setTimer(() => fired.push('c'), 3_000);
    expect(c.pending()).toEqual([1_000, 2_000, 3_000]);
    expect(fired).toEqual([]);
    cancel();
    c.advance(1_500);
    expect(fired).toEqual(['a']);
    expect(c.now()).toBe(t0 + 1_500);
    c.advance(10_000);
    expect(fired).toEqual(['a', 'c']);
    expect(c.pending()).toEqual([]);
  });

  it('CL-121 until resolves when the condition turns true and throws "condition never became true" when it never does', async () => {
    let n = 0;
    await until(() => ++n > 3);
    await expect(until(() => false, 5)).rejects.toThrow('condition never became true');
  });

  it('CL-121 tick lets a pending promise run', async () => {
    let x = 0;
    void Promise.resolve().then(() => { x = 1; });
    await tick();
    expect(x).toBe(1);
  });

  it('CL-121 fakePrepared(n) has n display bytes, a thumbnail, and a JSON-safe spec; it is deterministic', () => {
    const a = fakePrepared(1234);
    expect(a.display).toHaveLength(1234);
    expect(a.thumb.length).toBeGreaterThan(0);
    expect(fakePrepared()).toEqual(fakePrepared());
    expect(JSON.parse(JSON.stringify(a.spec))).toEqual(a.spec);
    expect(fakePrepared().display.length).toBeGreaterThan(0);
  });
});

describe('CL-121 makeQueue and reopen', () => {
  it('CL-121 makeQueue gives a queue over a memoryKV with the fake, the clock and a fixed userId, that publishes', async () => {
    const h = await makeQueue();
    await h.q.enqueue({ meta: { a: 1 }, items: [{ uri: 'file:///a.bin' }] });
    await h.q.idle();
    expect(h.api.published()).toHaveLength(1);
    expect(h.q.jobs()[0]!.userId).toBe(h.userId);
    expect(typeof h.userId).toBe('string');
    expect(Object.keys(h.kv.dump())).toHaveLength(1);
    expect(h.clock.now()).toBeGreaterThan(0);
  });

  it('CL-121 makeQueue takes overrides', async () => {
    const seen: string[] = [];
    const h = await makeQueue({ prepare: async (i: { uri: string }) => { seen.push(i.uri); return fakePrepared(); } });
    await h.q.enqueue({ meta: {}, items: [{ uri: 'file:///x.bin' }] });
    await h.q.idle();
    expect(seen).toEqual(['file:///x.bin']);
  });

  it('CL-121 reopen keeps the same KV: a killed queue resumes in the new one', async () => {
    const h = await makeQueue();
    h.api.hook('putObject', HANG);
    await h.q.enqueue({ meta: { a: 1 }, items: [{ uri: 'file:///a.bin' }] });
    await until(() => (h.api.calls.putObject ?? 0) > 0);
    h.q.stop();
    h.api.hook('putObject', undefined);
    const q2 = await reopen(h.kv, { api: h.api, clock: h.clock });
    await q2.idle();
    expect(q2.jobs()).toHaveLength(1);
    expect(q2.jobs()[0]!.state).toBe('published');
    expect(h.api.published()).toHaveLength(1);
  });
});
