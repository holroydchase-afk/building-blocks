// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-SS (queue item 21, Dec 19, coverage floor): secureSession.web.ts was among the ten lowest-covered source files
// (functions 71%, branches 76%). These pin the real IndexedDB key store (indexedDbKeyStore) over a hand-written IndexedDB
// stand-in, and the session store's odd-storage paths: a listed name that reads as null, a plain copy beside a sealed one,
// a storage that throws, no localStorage at all, a key that went missing, and the byte sealer's refusals.
import { createSecureSessionStorage, indexedDbKeyStore, secureSessionStorage } from '../secureSession.web';
import { fakeIndexedDb } from './fakeIndexedDb';

const LEGACY = /^old\./;
const realLS = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

/** A Map localStorage with switches for the odd things browsers do. */
function storage(o: { keyThrows?: boolean; ghost?: string; getThrows?: (k: string) => boolean; setThrows?: boolean; removeThrows?: boolean } = {}) {
  const m = new Map<string, string>();
  const ls = {
    getItem: (k: string) => { if (o.getThrows?.(k)) throw new Error('denied'); return k === o.ghost ? null : (m.get(k) ?? null); },
    setItem: (k: string, v: string) => { if (o.setThrows) throw new Error('quota'); m.set(k, String(v)); },
    removeItem: (k: string) => { if (o.removeThrows) throw new Error('denied'); m.delete(k); },
    clear: () => m.clear(),
    key: (i: number) => { if (o.keyThrows) throw new Error('denied'); return o.ghost && i === m.size ? o.ghost : ([...m.keys()][i] ?? null); },
    get length() { return m.size + (o.ghost ? 1 : 0); },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: ls });
  return m;
}
function noStorage() { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: undefined }); }
afterEach(() => {
  if (realLS) Object.defineProperty(globalThis, 'localStorage', realLS); else delete (globalThis as { localStorage?: unknown }).localStorage;
});

function memoryKeys(o: { putThrows?: boolean } = {}) {
  let key: CryptoKey | null = null;
  return {
    get: async () => key,
    put: async (k: CryptoKey) => { if (o.putThrows) throw new Error('blocked'); key = k; },
    delete: async () => { key = null; },
    drop() { key = null; },
  };
}
const store = (keys = memoryKeys()) => createSecureSessionStorage({ keys, legacyKeys: LEGACY });

describe('COV-SS-1 indexedDbKeyStore over IndexedDB', () => {
  it('COV-SS-1 no key yet reads null; a key put is read back as the same CryptoKey; delete removes it', async () => {
    const { idb, c } = fakeIndexedDb();
    const ks = indexedDbKeyStore(idb, 'app.keys');
    expect(await ks.get()).toBeNull();
    const k = await globalThis.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await ks.put(k);
    expect(await ks.get()).toBe(k);
    await ks.delete();
    expect(await ks.get()).toBeNull();
    expect(c.opened).toEqual(['app.keys']);
    expect(c.upgrades).toBe(1);
  });

  it('COV-SS-1 a stored value that is not a CryptoKey reads as null', async () => {
    const { idb, c } = fakeIndexedDb();
    const ks = indexedDbKeyStore(idb);
    await ks.get();
    c.dbs.get('secure-session')!.get('keys')!.set('seal', 'raw key bytes');
    expect(await ks.get()).toBeNull();
  });

  it('COV-SS-2 without IndexedDB the key store refuses, so the session store runs from memory', async () => {
    const ks = indexedDbKeyStore(undefined);
    await expect(ks.get()).rejects.toThrow('no IndexedDB');
    const m = storage();
    const s = createSecureSessionStorage({ keys: ks });
    await s.setItem('a', 'value');
    expect(await s.getItem('a')).toBe('value');
    expect(m.size).toBe(0); // nothing written in plain text
  });

  it('COV-SS-3 a blocked or failed open rejects and the next call opens again', async () => {
    const { idb, c } = fakeIndexedDb();
    const ks = indexedDbKeyStore(idb);
    c.nextOpen = 'blocked';
    await expect(ks.get()).rejects.toThrow('blocked');
    c.nextOpen = 'error';
    await expect(ks.get()).rejects.toThrow('open failed');
    expect(await ks.get()).toBeNull();
  });

  it('COV-SS-4 a failed transaction rejects with its error; an abort with no error says aborted', async () => {
    const { idb, c } = fakeIndexedDb();
    const ks = indexedDbKeyStore(idb);
    c.nextTxn = 'error';
    await expect(ks.delete()).rejects.toThrow('transaction failed');
    c.nextTxn = 'abortNoError';
    await expect(ks.get()).rejects.toThrow('aborted');
  });

  it('COV-SS-5 the default store has no IndexedDB in this environment and keeps the visit in memory, writing nothing', async () => {
    const m = storage();
    await secureSessionStorage.setItem('cov-ss-5', 'v');
    expect(await secureSessionStorage.getItem('cov-ss-5')).toBe('v');
    expect(m.size).toBe(0);
    await secureSessionStorage.clear();
  });
});

describe('COV-SS-6 the session store over odd storage', () => {
  it('COV-SS-6 a legacy name listed by key() but read back as null is skipped', async () => {
    const m = storage({ ghost: 'old.ghost' });
    m.set('old.real', 'plain');
    const s = store();
    expect(await s.getItem('old.real')).toBe('plain');
    expect(await s.getItem('old.ghost')).toBeNull();
    expect(m.has('old.real')).toBe(false);
  });

  it('COV-SS-7 a plain legacy copy beside a sealed one is dropped, and the sealed value wins', async () => {
    const m = storage();
    const keys = memoryKeys();
    await store(keys).setItem('old.token', 'sealed-value');
    m.set('old.token', 'stale-plain');
    const s = store(keys);
    expect(await s.getItem('old.token')).toBe('sealed-value');
    expect(m.has('old.token')).toBe(false);
  });

  it('COV-SS-8 a storage whose key() throws skips the migration but still works', async () => {
    const m = storage({ keyThrows: true });
    m.set('old.token', 'plain');
    const s = store();
    await s.setItem('n', 'v');
    expect(await s.getItem('n')).toBe('v');
    expect(m.get('old.token')).toBe('plain'); // could not be listed, so it was not touched
  });

  it('COV-SS-9 a legacy value whose read throws is removed and not kept', async () => {
    const m = storage({ getThrows: (k) => k === 'old.bad' });
    m.set('old.bad', 'plain');
    const s = store();
    expect(await s.getItem('other')).toBeNull();
    expect(m.has('old.bad')).toBe(false);
  });

  it('COV-SS-10 no localStorage at all: a first read goes to memory and finds nothing', async () => {
    noStorage();
    const s = store();
    expect(await s.getItem('a')).toBeNull();
    await s.setItem('a', 'v');
    expect(await s.getItem('a')).toBe('v');
  });

  it('COV-SS-11 a plain value read when the key cannot be saved is kept in memory and the plain copy still goes', async () => {
    const m = storage();
    m.set('plain-name', 'v1');
    const s = store(memoryKeys({ putThrows: true }));
    expect(await s.getItem('plain-name')).toBe('v1');
    expect(m.has('plain-name')).toBe(false);
    expect(await s.getItem('plain-name')).toBe('v1'); // from memory now
    expect([...m.keys()]).toEqual([]);
  });

  it('COV-SS-12 a read that throws sends the visit to memory instead of failing', async () => {
    const m = storage({ getThrows: (k) => k.startsWith('hs.') });
    const s = store();
    expect(await s.getItem('x')).toBeNull();
    await s.setItem('x', 'v');
    expect(await s.getItem('x')).toBe('v');
    expect(m.size).toBe(0);
  });

  it('COV-SS-13 when sealing fails and the old sealed copy cannot be removed, the write still lands in memory', async () => {
    storage({ setThrows: true, removeThrows: true });
    const s = store();
    await expect(s.setItem('x', 'v')).resolves.toBeUndefined();
    expect(await s.getItem('x')).toBe('v');
  });

  it('COV-SS-14 a key that went missing purges every sealed value and leaves other names alone', async () => {
    const m = storage();
    const keys = memoryKeys();
    await store(keys).setItem('a', '1');
    m.set('unrelated', 'keep');
    keys.drop();
    const s = store(keys);
    expect(await s.getItem('a')).toBeNull();
    expect([...m.keys()]).toEqual(['unrelated']);
  });
});

describe('COV-SS-15 the byte sealer refuses rather than guessing', () => {
  it('COV-SS-15 sealBytes gives null once the visit is in memory mode, and stays that way', async () => {
    noStorage();
    const s = store(memoryKeys({ putThrows: true }));
    expect(await s.sealBytes('n', Uint8Array.from([1, 2, 3]))).toBeNull(); // the key cannot be kept: memory mode
    expect(await s.sealBytes('n', Uint8Array.from([1, 2, 3]))).toBeNull();
  });

  it('COV-SS-16 openBytes gives null for bytes shorter than a nonce and a tag, without asking for the key', async () => {
    let asked = 0;
    const keys = { ...memoryKeys(), get: async () => { asked += 1; return null; } };
    const s = store(keys);
    expect(await s.openBytes('n', new Uint8Array(27))).toBeNull();
    expect(asked).toBe(0);
  });

  it('COV-SS-16 sealed bytes round-trip, and the wrong name does not open them', async () => {
    storage();
    const s = store();
    const sealed = (await s.sealBytes('n', Uint8Array.from([5, 6, 7])))!;
    expect(sealed.length).toBe(12 + 3 + 16);
    expect(Array.from((await s.openBytes('n', sealed))!)).toEqual([5, 6, 7]);
    expect(await s.openBytes('other', sealed)).toBeNull();
  });
});
