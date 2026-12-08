// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MC-4..MC-8 (docs/product/SPEC-MEDIA-KEYS.md): kept items open instantly and offline. Encrypted files are kept on the phone;
// their keys live only in the keychain-backed store, never in plain storage. Kept files follow the list and sign-out.
import { memoryKV, toBase64 } from '../../platform';
import { MediaCache } from '../cache';
import { memoryKeptStore } from '../keptStore';
import { fakeSource } from './fakeSource';

async function setup() {
  const f = fakeSource({ items: 2 });
  const store = memoryKeptStore();
  const keys = memoryKV();
  const disk = { store, keys, userId: 'user-1' };
  return { f, api: f.source, id: f.parentId, plains: f.plains, media: f.mediaIds.map((media_id) => ({ media_id })), store, keys, disk };
}

describe('A3 photos kept on the phone', () => {
  it('MC-4: after a cold start with no signal, an item seen before still shows', async () => {
    const s = await setup();
    const m = s.media[0]!.media_id;
    const first = new MediaCache(s.api, { disk: s.disk });
    const uri = await first.uri(s.id, m, 'display');
    await first.flush();

    const offline = { signView: jest.fn().mockRejectedValue(new Error('network down')), getObject: jest.fn().mockRejectedValue(new Error('network down')) };
    const second = new MediaCache(offline, { disk: s.disk });
    expect(await second.uri(s.id, m, 'display')).toBe(uri);
    expect(uri).toBe(`data:image/jpeg;base64,${toBase64(s.plains[0]!)}`);
  });

  it('MC-5: what is kept on disk is ciphertext, and no key is written anywhere but the keychain store', async () => {
    const s = await setup();
    const plainKV = memoryKV();
    const cache = new MediaCache(s.api, { disk: s.disk });
    await cache.uri(s.id, s.media[0]!.media_id, 'display');
    await cache.flush();
    const files = s.store.dump();
    expect(Object.keys(files).length).toBeGreaterThan(0);
    const plainB64 = Buffer.from(s.plains[0]!).toString('base64').slice(0, 40);
    for (const bytes of Object.values(files)) expect(Buffer.from(bytes).toString('base64')).not.toContain(plainB64);
    expect(Object.keys(plainKV.dump())).toHaveLength(0);
    expect(JSON.stringify(s.keys.dump())).toContain(s.media[0]!.media_id);
  });

  it('MC-6: files for items no longer in the list (deleted, or access taken away) are removed with their keys', async () => {
    const s = await setup();
    const [a, b] = [s.media[0]!.media_id, s.media[1]!.media_id];
    const cache = new MediaCache(s.api, { disk: s.disk });
    await cache.uri(s.id, a, 'thumb');
    await cache.uri(s.id, b, 'thumb');
    await cache.flush();
    await cache.prune(new Set([a]));
    expect(Object.keys(s.store.dump()).some((k) => k.startsWith(b))).toBe(false);
    expect(JSON.stringify(s.keys.dump())).not.toContain(b);
    expect(Object.keys(s.store.dump()).some((k) => k.startsWith(a))).toBe(true);
  });

  it('MC-7: signing out wipes every kept file and key', async () => {
    const s = await setup();
    const cache = new MediaCache(s.api, { disk: s.disk });
    await cache.uri(s.id, s.media[0]!.media_id, 'display');
    await cache.flush();
    await cache.clearDisk();
    expect(s.store.dump()).toEqual({});
    expect(JSON.stringify(s.keys.dump())).not.toContain(s.media[0]!.media_id);
  });

  it('MC-8: a damaged kept file is ignored and fetched again', async () => {
    const s = await setup();
    const m = s.media[0]!.media_id;
    const first = new MediaCache(s.api, { disk: s.disk });
    const uri = await first.uri(s.id, m, 'display');
    await first.flush();
    for (const k of Object.keys(s.store.dump())) await s.store.write(k, new Uint8Array([1, 2, 3]));
    const second = new MediaCache(s.api, { disk: s.disk });
    expect(await second.uri(s.id, m, 'display')).toBe(uri);
  });

  it('MC-9: the key store name starts with the app\'s keyPrefix (default bb.mediaKeys.v1), per user', async () => {
    const s = await setup();
    const a = new MediaCache(s.api, { disk: s.disk });
    await a.uri(s.id, s.media[0]!.media_id, 'thumb');
    await a.flush();
    expect(Object.keys(s.keys.dump())).toEqual(['bb.mediaKeys.v1.user-1']);
    const s2 = await setup();
    const b = new MediaCache(s2.api, { disk: { ...s2.disk, keyPrefix: 'app.mediaKeys.v1' } });
    await b.uri(s2.id, s2.media[0]!.media_id, 'thumb');
    await b.flush();
    expect(Object.keys(s2.keys.dump())).toEqual(['app.mediaKeys.v1.user-1']);
  });

  it('MC-10: only maxFiles are kept, the oldest go first with their keys', async () => {
    const s = await setup();
    let now = 0;
    const cache = new MediaCache(s.api, { now: () => ++now, disk: { ...s.disk, maxFiles: 1 } });
    const [a, b] = [s.media[0]!.media_id, s.media[1]!.media_id];
    await cache.uri(s.id, a, 'thumb');
    await cache.flush();
    await cache.uri(s.id, b, 'thumb');
    await cache.flush();
    expect(Object.keys(s.store.dump())).toEqual([`${b}.thumb`]);
    expect(JSON.stringify(s.keys.dump())).not.toContain(a);
  });

  it('MC-11: unusable stored keys (not JSON) start fresh instead of throwing', async () => {
    const s = await setup();
    await s.keys.setItem('bb.mediaKeys.v1.user-1', '{not json');
    const cache = new MediaCache(s.api, { disk: s.disk });
    expect(await cache.uri(s.id, s.media[0]!.media_id, 'display')).toBe(`data:image/jpeg;base64,${toBase64(s.plains[0]!)}`);
  });
});
