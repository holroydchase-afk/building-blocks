// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MC-1..MC-3 (docs/product/SPEC-MEDIA-KEYS.md): fetch ciphertext, decrypt in memory, hand back a data: URI.
import { toBase64 } from '../../platform';
import { MediaCache } from '../cache';
import { fakeSource } from './fakeSource';

describe('MediaCache: fetch ciphertext, decrypt in memory', () => {
  it('MC-1 returns a data URI of the decrypted item and reuses the grant', async () => {
    const f = fakeSource({ items: 2 });
    const cache = new MediaCache(f.source);
    expect(await cache.uri(f.parentId, f.mediaIds[0]!, 'display')).toBe(`data:image/jpeg;base64,${toBase64(f.plains[0]!)}`);
    expect(await cache.uri(f.parentId, f.mediaIds[1]!, 'display')).toBe(`data:image/jpeg;base64,${toBase64(f.plains[1]!)}`);
    expect(await cache.uri(f.parentId, f.mediaIds[0]!, 'thumb')).toMatch(/^data:image\/jpeg;base64,/);
    expect(f.source.signView).toHaveBeenCalledTimes(1);
    const saved = await cache.bytes(f.parentId, f.mediaIds[1]!);
    expect(Buffer.from(saved.bytes)).toEqual(Buffer.from(f.plains[1]!));
  });

  it('MC-2 someone the server refuses gets the not-found error (code P0002 by default, or the app\'s own)', async () => {
    const f = fakeSource({ allowed: false });
    await expect(new MediaCache(f.source).uri(f.parentId, f.mediaIds[0]!, 'display')).rejects.toMatchObject({ code: 'P0002' });
    const g = fakeSource();
    class Missing extends Error { code = 'gone'; }
    const cache = new MediaCache(g.source, { notFound: () => new Missing('x') });
    await expect(cache.uri(g.parentId, 'nope', 'display')).rejects.toBeInstanceOf(Missing);
  });

  it('MC-3 re-signs after the grant is close to expiry', async () => {
    const f = fakeSource();
    let now = 0;
    const cache = new MediaCache(f.source, { now: () => now, maxEntries: 0 });
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    now += 9.5 * 60 * 1000;
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    expect(f.source.signView).toHaveBeenCalledTimes(2);
  });
});
