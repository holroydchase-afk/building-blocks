// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-UP (queue item 21, Dec 19, coverage floor): uploadStore.web.ts was the lowest-covered source file (functions 54%).
// These pin what the earlier tests never ran: the real raw-IndexedDB adapter (indexedDbUploadDb) over a hand-written
// IndexedDB stand-in, and the store's memoryOnly, unopenable-spec, failing-read and sign-out-mid-write paths.
import { createUploadStore, indexedDbUploadDb, type ByteSealer, type UploadDb, type UploadRecord } from '../uploadStore.web';
import { fakeIndexedDb } from './fakeIndexedDb';

const bytes = (...n: number[]) => Uint8Array.from(n);
const rec = (seed: number): UploadRecord => ({ v: 1, spec: bytes(seed, 1), display: bytes(seed, 2, 2), thumb: bytes(seed, 3) });

describe('COV-UP-1 indexedDbUploadDb over IndexedDB', () => {
  it('COV-UP-1 put, get, keys and delete round-trip, the store is created once and the connection is reused', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('app.uploads', idb);
    expect(await db.keys()).toEqual([]);
    await db.put('s1/0', rec(1));
    await db.put('s1/1', rec(2));
    expect(await db.get('s1/0')).toEqual(rec(1));
    expect(await db.get('nope')).toBeUndefined();
    expect((await db.keys()).sort()).toEqual(['s1/0', 's1/1']);
    await db.delete('s1/0');
    expect(await db.keys()).toEqual(['s1/1']);
    expect(c.opened).toEqual(['app.uploads']);
    expect(c.upgrades).toBe(1);
    expect([...c.dbs.get('app.uploads')!.keys()]).toEqual(['items']);
  });

  it('COV-UP-1 keys come back as strings', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    await db.keys();
    c.dbs.get('u')!.get('items')!.set(7, rec(7));
    expect(await db.keys()).toEqual(['7']);
  });

  it('COV-UP-2 without IndexedDB every read refuses and wipe does nothing', async () => {
    const db = indexedDbUploadDb('u', undefined);
    await expect(db.get('k')).rejects.toThrow('no IndexedDB');
    await expect(db.put('k', rec(1))).rejects.toThrow('no IndexedDB');
    await expect(db.wipe()).resolves.toBeUndefined();
  });

  it('COV-UP-3 a blocked or failed open rejects, and the next call opens again instead of keeping the failure', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    c.nextOpen = 'blocked';
    await expect(db.keys()).rejects.toThrow('blocked');
    c.nextOpen = 'error';
    await expect(db.keys()).rejects.toThrow('open failed');
    expect(await db.keys()).toEqual([]);
    expect(c.opened).toEqual(['u', 'u', 'u']);
  });

  it('COV-UP-4 another tab\'s versionchange closes the connection, and the next call reopens', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    await db.put('a', rec(1));
    c.versionChange();
    expect(c.closed).toBe(1);
    expect(await db.get('a')).toEqual(rec(1));
    expect(c.opened).toEqual(['u', 'u']);
  });

  it('COV-UP-5 a failed transaction rejects with its error; an abort with no error says aborted', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    c.nextTxn = 'error';
    await expect(db.put('a', rec(1))).rejects.toThrow('transaction failed');
    c.nextTxn = 'abort';
    await expect(db.put('a', rec(1))).rejects.toThrow('quota');
    c.nextTxn = 'abortNoError';
    await expect(db.get('a')).rejects.toThrow('aborted');
    expect(await db.keys()).toEqual([]);
  });

  it('COV-UP-6 wipe closes the open connection and deletes the database; the next call starts a fresh one', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    await db.put('a', rec(1));
    await db.wipe();
    expect(c.closed).toBe(1);
    expect(c.deleted).toEqual(['u']);
    expect(c.dbs.has('u')).toBe(false);
    expect(await db.keys()).toEqual([]);
    expect(c.upgrades).toBe(2);
  });

  it('COV-UP-6 wipe before any open deletes without closing anything, and a blocked or failed delete still settles', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    await db.wipe();
    expect(c.closed).toBe(0);
    c.nextDelete = 'blocked';
    await expect(db.wipe()).resolves.toBeUndefined();
    c.nextDelete = 'error';
    await expect(db.wipe()).resolves.toBeUndefined();
    expect(c.deleted).toEqual(['u', 'u', 'u']);
  });

  it('COV-UP-6 wipe after a failed open does not try to close the failed connection', async () => {
    const { idb, c } = fakeIndexedDb();
    const db = indexedDbUploadDb('u', idb);
    c.nextOpen = 'error';
    await db.keys().catch(() => undefined);
    await db.wipe();
    expect(c.closed).toBe(0);
    expect(c.deleted).toEqual(['u']);
  });

  it('COV-UP-7 the store works end to end over the real adapter: stage, open, release', async () => {
    const { idb } = fakeIndexedDb();
    const sealer = {
      sealBytes: async (_n: string, b: Uint8Array) => Uint8Array.from(b, (x) => x ^ 0x33),
      openBytes: async (_n: string, s: Uint8Array) => Uint8Array.from(s, (x) => x ^ 0x33),
    };
    const store = createUploadStore<{ uri: string }, { spec: unknown; display: Uint8Array; thumb: Uint8Array }>({
      db: indexedDbUploadDb('u', idb), sealer, report: () => {}, keeps: () => true, verify: () => {}, newId: () => 'stage1',
    });
    const r = await store.stage([{ uri: 'blob:1' }], async () => ({ spec: { w: 1 }, display: bytes(9, 9), thumb: bytes(8) }));
    expect(r).toEqual({ items: [{ uri: 'q:stage1/0' }], durable: true });
    expect(await store.open('q:stage1/0')).toEqual({ spec: { w: 1 }, display: bytes(9, 9), thumb: bytes(8) });
    await store.release(['q:stage1/0']);
    expect(await store.open('q:stage1/0')).toBeNull();
  });
});

/** A Map database with optional hooks, for the store's own paths. */
function mapDb(h: { get?: (k: string) => void; put?: () => void | Promise<void>; keys?: () => void } = {}): UploadDb & { m: Map<string, UploadRecord> } {
  const m = new Map<string, UploadRecord>();
  return {
    m,
    get: async (k) => { h.get?.(k); return m.get(k); },
    put: async (k, r) => { await h.put?.(); m.set(k, r); },
    delete: async (k) => { m.delete(k); },
    keys: async () => { const ks = [...m.keys()]; h.keys?.(); return ks; },
    wipe: async () => { m.clear(); },
  };
}
const xor: ByteSealer = { sealBytes: async (_n: string, b: Uint8Array) => Uint8Array.from(b, (x) => x ^ 1), openBytes: async (_n: string, s: Uint8Array) => Uint8Array.from(s, (x) => x ^ 1) };
type Item = { uri: string };
type P = { spec: unknown; display: Uint8Array; thumb: Uint8Array };
const prep = async (): Promise<P> => ({ spec: { k: 1 }, display: bytes(1, 2, 3), thumb: bytes(4) });
const make = (db: UploadDb, sealer = xor) => createUploadStore<Item, P>({ db, sealer, report: () => {}, keeps: () => true, verify: () => {}, scheme: 't:' });

describe('COV-UP-8 the store\'s remaining paths', () => {
  it('COV-UP-8 memoryOnly is true only for a post kept in memory this visit', async () => {
    const blocked = make(mapDb(), { ...xor, sealBytes: async () => null });
    const kept = await blocked.stage([{ uri: 'blob:1' }], prep);
    expect(kept.durable).toBe(false);
    expect(blocked.memoryOnly(kept.items[0]!.uri)).toBe(true);
    const saved = make(mapDb());
    const ok = await saved.stage([{ uri: 'blob:2' }], prep);
    expect(saved.memoryOnly(ok.items[0]!.uri)).toBe(false);
    expect(blocked.memoryOnly('blob:1')).toBe(false);
    expect(blocked.memoryOnly('t:')).toBe(false);
  });

  it('COV-UP-9 open is null when any one sealed part will not open (here the spec)', async () => {
    const db = mapDb();
    const store = make(db, { ...xor, openBytes: async (n, s) => (n.endsWith('/spec') ? null : xor.openBytes(n, s)) });
    const r = await store.stage([{ uri: 'blob:1' }], prep);
    expect(await store.open(r.items[0]!.uri)).toBeNull();
  });

  it('COV-UP-10 has() is false, not a throw, when the database read fails', async () => {
    const db = mapDb();
    const store = make(db);
    const r = await store.stage([{ uri: 'blob:1' }], prep);
    const failing = make({ ...db, get: async () => { throw new Error('blocked'); } });
    expect(await store.has(r.items[0]!.uri)).toBe(true);
    expect(await failing.has(r.items[0]!.uri)).toBe(false);
  });

  it('COV-UP-11 a sign-out while the first stage is still counting what is saved keeps nothing and says signed out', async () => {
    const ref: { store?: ReturnType<typeof make> } = {};
    const db = mapDb({ get: () => { void ref.store!.wipe(); } });
    db.m.set('old/0', rec(1));
    const store = (ref.store = make(db));
    await expect(store.stage([{ uri: 'blob:1' }], prep)).rejects.toThrow('signed out');
    expect([...db.m.keys()]).toEqual([]);
  });

  it('COV-UP-11 a sign-out while the saved records are being listed keeps nothing and says signed out', async () => {
    const ref: { store?: ReturnType<typeof make> } = {};
    const db = mapDb({ keys: () => { void ref.store!.wipe(); } });
    db.m.set('old/0', rec(1));
    const store = (ref.store = make(db));
    await expect(store.stage([{ uri: 'blob:1' }], prep)).rejects.toThrow('signed out');
    expect(db.m.size).toBe(0);
  });

  it('COV-UP-12 a sign-out while a record is being written deletes it again and says signed out', async () => {
    const ref: { store?: ReturnType<typeof make> } = {};
    const db = mapDb({ put: () => { void ref.store!.wipe(); } });
    const store = (ref.store = make(db));
    await expect(store.stage([{ uri: 'blob:1' }], prep)).rejects.toThrow('signed out');
    expect(db.m.size).toBe(0);
    expect(store.memoryOnly('t:anything/0')).toBe(false);
  });
});
