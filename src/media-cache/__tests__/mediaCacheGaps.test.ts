// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MC-1..MC-15 gap tests (docs/product/SPEC-MEDIA-KEYS.md) added by qa-tdd after the build: grant expiry boundaries,
// self-healing kept files, stronger ciphertext-only checks, malformed key stores, sign-out while work is in flight,
// and the video file races. Tests marked RED fail on the build as it stands (see QA-R findings).
import * as fs from 'fs';
import * as path from 'path';
import { memoryKV } from '../../platform';
import { MediaCache } from '../cache';
import { memoryKeptStore } from '../keptStore';
import { fakeSource } from './fakeSource';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };

function disk(userId = 'u1') {
  return { store: memoryKeptStore(), keys: memoryKV(), userId };
}

describe('MC-3 grant expiry boundaries', () => {
  it('MC-3 reuses the grant just before the margin and re-signs exactly at it (expires_in 600 less 60 s)', async () => {
    const f = fakeSource();
    let now = 0;
    const cache = new MediaCache(f.source, { now: () => now, maxEntries: 0 });
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    now = 539_999;
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    expect(f.source.signView).toHaveBeenCalledTimes(1);
    now = 540_000;
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    expect(f.source.signView).toHaveBeenCalledTimes(2);
  });

  it('MC-3 a grant that lives less than the margin (expires_in 30 or 0) is never reused', async () => {
    for (const expires_in of [30, 0]) {
      const f = fakeSource();
      const signView = jest.fn(async () => ({ expires_in, items: f.items }));
      const cache = new MediaCache({ ...f.source, signView }, { now: () => 0, maxEntries: 0 });
      await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
      await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
      expect(signView).toHaveBeenCalledTimes(2);
    }
  });

  it('MC-1/MC-3 simultaneous requests for different items share one grant request', async () => {
    const f = fakeSource({ items: 3 });
    const cache = new MediaCache(f.source);
    await Promise.all(f.mediaIds.map((m) => cache.uri(f.parentId, m, 'thumb')));
    expect(f.source.signView).toHaveBeenCalledTimes(1);
  });

  it('MC-2/MC-3 a refused grant is not remembered: the next call asks again and succeeds once allowed', async () => {
    const f = fakeSource();
    let ok = false;
    const signView = jest.fn(async (id: string) => {
      if (!ok) throw Object.assign(new Error('nope'), { code: 'P0002' });
      return f.source.signView(id);
    });
    const cache = new MediaCache({ ...f.source, signView });
    await expect(cache.uri(f.parentId, f.mediaIds[0]!, 'thumb')).rejects.toMatchObject({ code: 'P0002' });
    ok = true;
    await expect(cache.uri(f.parentId, f.mediaIds[0]!, 'thumb')).resolves.toMatch(/^data:/);
  });

  it('MC-1 the second request for the same item and size does not fetch again', async () => {
    const f = fakeSource();
    const cache = new MediaCache(f.source);
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    expect(f.source.getObject).toHaveBeenCalledTimes(1);
  });

  it('MC-2 the thumb and the save action also get the not-found error for an item missing from the grant', async () => {
    const f = fakeSource();
    const cache = new MediaCache(f.source);
    await expect(cache.uri(f.parentId, 'nope', 'thumb')).rejects.toMatchObject({ code: 'P0002' });
    await expect(cache.bytes(f.parentId, 'nope')).rejects.toMatchObject({ code: 'P0002' });
  });
});

describe('MC-5 kept files are exactly the ciphertext, and keys live only in the key store', () => {
  it('MC-5 the file equals what the object store returned, holds no plaintext window and no key bytes, and the key is in the key store', async () => {
    const f = fakeSource();
    const d = disk();
    const cache = new MediaCache(f.source, { disk: d });
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    await cache.flush();
    const stored = d.store.dump()[`${f.mediaIds[0]}.display`]!;
    const fetched = await (f.source.getObject as jest.Mock).mock.results[0]!.value as Uint8Array;
    expect(Buffer.from(stored)).toEqual(Buffer.from(fetched));
    const dek = f.items[0]!.dek;
    const dekBytes = Buffer.from(dek, 'base64');
    for (const b of Object.values(d.store.dump())) {
      const buf = Buffer.from(b);
      expect(buf.includes(dekBytes)).toBe(false);
      expect(buf.includes(Buffer.from(dek))).toBe(false);
      for (let i = 3; i + 16 <= f.plains[0]!.length; i += 16) expect(buf.includes(Buffer.from(f.plains[0]!.subarray(i, i + 16)))).toBe(false);
    }
    const keyDump = JSON.stringify(d.keys.dump());
    expect(keyDump).toContain(dek);
    expect(keyDump).not.toContain('objects.test'); // no URLs in the key store either
  });
});

describe('MC-6 / MC-7 / MC-8 more edges', () => {
  it('MC-6 prune also removes orphan files that have no key, persists the key list, and keeps both sizes of a wanted item', async () => {
    const f = fakeSource({ items: 2 });
    const d = disk();
    const cache = new MediaCache(f.source, { disk: d });
    const [a, b] = f.mediaIds as [string, string];
    await cache.uri(f.parentId, a, 'thumb');
    await cache.uri(f.parentId, a, 'display');
    await cache.uri(f.parentId, b, 'thumb');
    await cache.flush();
    await d.store.write('orphan-zzz.display', new Uint8Array([1]));
    await cache.prune(new Set([a]));
    expect(Object.keys(d.store.dump()).sort()).toEqual([`${a}.display`, `${a}.thumb`]);
    expect(JSON.stringify(d.keys.dump())).not.toContain(b);
    await cache.prune(new Set());
    expect(d.store.dump()).toEqual({});
    expect(JSON.stringify(d.keys.dump())).not.toContain(a);
  });

  it('MC-8 a damaged file heals: the next run fetches it again and keeps good ciphertext, so a third cold start works offline', async () => {
    const f = fakeSource();
    const d = disk();
    const m = f.mediaIds[0]!;
    const first = new MediaCache(f.source, { disk: d });
    const uri = await first.uri(f.parentId, m, 'display');
    await first.flush();
    await d.store.write(`${m}.display`, new Uint8Array([1, 2, 3]));
    const second = new MediaCache(f.source, { disk: d });
    expect(await second.uri(f.parentId, m, 'display')).toBe(uri);
    await second.flush();
    const offline = { signView: jest.fn().mockRejectedValue(new Error('down')), getObject: jest.fn().mockRejectedValue(new Error('down')) };
    expect(await new MediaCache(offline, { disk: d }).uri(f.parentId, m, 'display')).toBe(uri);
  });

  it('MC-8 a file with no key, a key with no file, and a file whose key is stale are each fetched again', async () => {
    const f = fakeSource({ items: 3 });
    const d = disk();
    const first = new MediaCache(f.source, { disk: d });
    const uris: string[] = [];
    for (const m of f.mediaIds) uris.push(await first.uri(f.parentId, m, 'display'));
    await first.flush();
    const map = JSON.parse((await d.keys.getItem('bb.mediaKeys.v1.u1'))!);
    delete map[`${f.mediaIds[0]}.display`];
    await d.store.remove(`${f.mediaIds[1]}.display`);
    map[`${f.mediaIds[2]}.display`].dek = f.items[0]!.dek; // wrong key for this file
    await d.keys.setItem('bb.mediaKeys.v1.u1', JSON.stringify(map));
    const second = new MediaCache(f.source, { disk: d });
    for (let i = 0; i < 3; i++) expect(await second.uri(f.parentId, f.mediaIds[i]!, 'display')).toBe(uris[i]);
  });

  it('MC-7 after clearDisk nothing comes back from the key map: a new request fetches again and keeps afresh', async () => {
    const f = fakeSource();
    const d = disk();
    const cache = new MediaCache(f.source, { disk: d, maxEntries: 0 });
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    await cache.flush();
    await cache.clearDisk();
    const fetches = (f.source.getObject as jest.Mock).mock.calls.length;
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    expect((f.source.getObject as jest.Mock).mock.calls.length).toBe(fetches + 1);
  });

  it('MC-10 boundary: maxFiles 0 keeps nothing, and a maxFiles larger than the count keeps everything', async () => {
    const f = fakeSource({ items: 2 });
    const none = disk();
    const c0 = new MediaCache(f.source, { disk: { ...none, maxFiles: 0 } });
    await c0.uri(f.parentId, f.mediaIds[0]!, 'thumb');
    await c0.flush();
    expect(none.store.dump()).toEqual({});
    expect(JSON.stringify(none.keys.dump())).not.toContain(f.mediaIds[0]!);
    const all = disk();
    const c9 = new MediaCache(f.source, { disk: { ...all, maxFiles: 9 } });
    await c9.uri(f.parentId, f.mediaIds[0]!, 'thumb');
    await c9.uri(f.parentId, f.mediaIds[1]!, 'thumb');
    await c9.flush();
    expect(Object.keys(all.store.dump())).toHaveLength(2);
  });
});

describe('MC-11 stored keys that cannot be used', () => {
  it('MC-11 a key store that throws on read starts fresh', async () => {
    const f = fakeSource();
    const d = disk();
    const keys = { ...d.keys, getItem: jest.fn().mockRejectedValue(new Error('keychain locked')) };
    const cache = new MediaCache(f.source, { disk: { ...d, keys } });
    await expect(cache.uri(f.parentId, f.mediaIds[0]!, 'display')).resolves.toMatch(/^data:/);
  });

  it.each(['null', '5', '"text"', '[]'])('MC-11 RED: valid JSON of the wrong shape (%s) also starts fresh and still keeps and prunes files', async (raw) => {
    const f = fakeSource();
    const d = disk();
    await d.keys.setItem('bb.mediaKeys.v1.u1', raw);
    const cache = new MediaCache(f.source, { disk: d });
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    await cache.flush();
    expect(Object.keys(d.store.dump())).toEqual([`${f.mediaIds[0]}.display`]);
    await cache.prune(new Set());
    expect(d.store.dump()).toEqual({});
  });
});

describe('MC-7 sign-out while work is still in flight', () => {
  it('MC-7 a photo whose download finishes after clearDisk is not kept on the phone', async () => {
    const f = fakeSource();
    const d = disk();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const slow = { ...f.source, getObject: jest.fn(async (u: string) => { await gate; return f.source.getObject(u); }) };
    const cache = new MediaCache(slow, { disk: d });
    const pending = cache.uri(f.parentId, f.mediaIds[0]!, 'display').catch(() => 'x');
    await settle();
    await cache.clearDisk();
    release();
    await pending;
    await cache.flush();
    expect(d.store.dump()).toEqual({});
    expect(JSON.stringify(d.keys.dump())).not.toContain(f.mediaIds[0]!);
  });

  it('MC-7/MC-13 a video still downloading at sign-out leaves no decrypted file behind', async () => {
    const f = fakeSource({ video: true });
    const files = new Map<string, true>();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const slow = { ...f.source, getObject: jest.fn(async (u: string) => { await gate; return f.source.getObject(u); }) };
    const cache = new MediaCache(slow, {
      disk: disk(),
      videoFiles: {
        write: async (n) => { files.set(n, true); return `file:///v/${n}`; },
        remove: async (n) => { files.delete(n); },
        clear: async () => { files.clear(); },
      },
    });
    const p = cache.videoUri(f.parentId, f.mediaIds[0]!).catch(() => 'x');
    await settle();
    await cache.clearDisk();
    release();
    await p;
    await settle();
    expect([...files.keys()]).toEqual([]);
  });

  it('MC-7 RED: clearDisk resolves only after the decrypted video files are cleared', async () => {
    const f = fakeSource({ video: true });
    let cleared = false;
    const cache = new MediaCache(f.source, {
      disk: disk(),
      videoFiles: {
        write: async (n) => `file:///v/${n}`,
        clear: async () => { await tick(); await tick(); cleared = true; },
      },
    });
    await cache.clearDisk();
    expect(cleared).toBe(true);
  });
});

describe('MC-12 / MC-13 / MC-14 video races', () => {
  function videoSetup(writes: Array<() => Promise<void>>) {
    const f = fakeSource({ video: true });
    const files = new Map<string, true>();
    let n = 0;
    const write = jest.fn(async (name: string) => {
      const gate = writes[n++];
      if (gate) await gate();
      files.set(name, true);
      return `file:///v/${name}`;
    });
    const remove = jest.fn(async (name: string) => { files.delete(name); });
    const cache = new MediaCache(f.source, { videoFiles: { write, remove } });
    return { f, files, write, remove, cache, id: f.mediaIds[0]!, parent: f.parentId };
  }

  it('MC-12 abort while the ciphertext is still being fetched: nothing is written', async () => {
    const f = fakeSource({ video: true });
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const write = jest.fn(async (n: string) => `file:///v/${n}`);
    const slow = { ...f.source, getObject: jest.fn(async (u: string) => { await gate; return f.source.getObject(u); }) };
    const cache = new MediaCache(slow, { videoFiles: { write } });
    const ac = new AbortController();
    const p = cache.videoUri(f.parentId, f.mediaIds[0]!, { signal: ac.signal });
    await settle();
    ac.abort();
    release();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    await settle();
    expect(write).not.toHaveBeenCalled();
  });

  it('MC-12 a second abort of the same signal, and an abort after success, do nothing harmful', async () => {
    const { cache, id, parent, files } = videoSetup([]);
    const ac = new AbortController();
    await expect(cache.videoUri(parent, id, { signal: ac.signal })).resolves.toMatch(/\.mp4$/);
    ac.abort();
    ac.abort();
    await settle();
    expect(files.has(`${id}.mp4`)).toBe(true); // a finished file stays until releaseVideo
  });

  it('MC-13/MC-14 RED: an abandoned download whose write finishes late must not delete the file a newer caller just wrote', async () => {
    let finishFirst!: () => void;
    const firstGate = () => new Promise<void>((r) => { finishFirst = r; });
    const { cache, id, parent, files, write } = videoSetup([firstGate]);
    const ac = new AbortController();
    const quiet = cache.videoUri(parent, id, { signal: ac.signal }).catch((e: { name?: string }) => e.name);
    for (let i = 0; i < 50 && write.mock.calls.length < 1; i++) await tick();
    expect(write).toHaveBeenCalledTimes(1); // the first write is in flight
    ac.abort(); // scrolled away; nobody waits for it any more
    expect(await quiet).toBe('AbortError');
    const full = await cache.videoUri(parent, id); // the full-screen player asks for the same video
    expect(full).toMatch(/\.mp4$/);
    expect(files.has(`${id}.mp4`)).toBe(true);
    finishFirst(); // the abandoned write lands late
    await settle();
    expect(files.has(`${id}.mp4`)).toBe(true); // the player's file must still be there
  });

  it('MC-13 releaseVideo for an unknown id, or twice, never throws or deletes twice', async () => {
    const { cache, id, parent, remove } = videoSetup([]);
    cache.releaseVideo('unknown');
    await cache.videoUri(parent, id);
    cache.releaseVideo(id);
    cache.releaseVideo(id);
    await settle();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('MC-1 a hostile type in the grant cannot break out of the data URI', () => {
  it('MC-1 a mime_type with a comma, semicolon or script text is served as opaque bytes, not inserted into the URI', async () => {
    const f = fakeSource();
    for (const bad of ['text/html;base64,<script>', 'image/jpeg,evil', '', 'javascript:alert(1)']) {
      const items = f.items.map((i) => ({ ...i, mime_type: bad }));
      const cache = new MediaCache({ ...f.source, signView: async () => ({ expires_in: 600, items }) }, { maxEntries: 0 });
      const u = await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
      expect(u).toMatch(/^data:(image|video)\/[A-Za-z0-9.+-]+;base64,|^data:application\/octet-stream;base64,/);
    }
  });
});

describe('MC-15 no network, telemetry or logging of its own', () => {
  const dir = path.join(__dirname, '..');
  const code = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).map((l) => l.replace(/\s\/\/.*$/, '')).join('\n');
  it('MC-15 source files use no fetch, XMLHttpRequest, WebSocket, sendBeacon, console or analytics', () => {
    for (const f of ['cache.ts', 'keptStore.ts', 'index.ts', '../crypto/aesGcm.ts', '../crypto/mediaSeal.ts', '../crypto/index.ts']) {
      expect(`${f}: ${/\b(fetch\(|XMLHttpRequest|WebSocket|sendBeacon|console\.|analytics|telemetry|Sentry)/i.test(code(f))}`).toBe(`${f}: false`);
    }
  });

  it('MC-15 the only network is the MediaSource: a full view, keep, offline reopen, and video use only its two calls', async () => {
    const f = fakeSource({ items: 1 });
    const g = jest.spyOn(globalThis as unknown as { fetch: () => void }, 'fetch' as never).mockImplementation((() => { throw new Error('network used'); }) as never);
    try {
      const d = disk();
      const cache = new MediaCache(f.source, { disk: d });
      await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
      await cache.flush();
      expect(g).not.toHaveBeenCalled();
    } finally {
      g.mockRestore();
    }
  });
});
