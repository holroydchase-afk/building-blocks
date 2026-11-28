// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Open P2 hardening (PS-R2, PS-R3, QA-R1..R3 web session, QA-R6 save timer). Written first (red).
import { memoryKV } from '../kv';
import { createSecureSessionStorage, type KeyStore } from '../secureSession';
import * as web from '../secureSession.web';
import { createSaveToPhone as webSave } from '../saveToPhone.web';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function slowKeys() {
  const m = new Map<string, string>();
  const keys: KeyStore = {
    get: async (k) => { await delay(2); return m.get(k) ?? null; },
    set: async (k, v) => { await delay(2); m.set(k, v); },
    delete: async (k) => { await delay(2); m.delete(k); },
  };
  return { keys, m };
}

describe('PS-R3 key names cannot collide', () => {
  it.each([['a/b', 'a_b'], ['a b', 'a_b'], ['a/b', 'a b'], ['a_x20_b', 'a b'], ['a__b', 'a_b']])('%j and %j get different key names', async (x, y) => {
    const kv = memoryKV();
    const { keys, m } = slowKeys();
    const s = createSecureSessionStorage({ kv, keys });
    await s.setItem(x, 'one');
    await s.setItem(y, 'two');
    expect(m.size).toBe(2);
    expect(await s.getItem(x)).toBe('one');
    expect(await s.getItem(y)).toBe('two');
  });

  it('a plain name keeps its old key name (bb_k_session)', async () => {
    const { keys, m } = slowKeys();
    await createSecureSessionStorage({ kv: memoryKV(), keys }).setItem('session', 'v');
    expect([...m.keys()]).toEqual(['bb_k_session']);
  });
});

describe('PS-R3 one operation at a time per item', () => {
  it('a setItem followed at once by a removeItem leaves no blob and no orphan key', async () => {
    const kv = memoryKV();
    const { keys, m } = slowKeys();
    const s = createSecureSessionStorage({ kv, keys });
    await Promise.all([s.setItem('s', 'v'), s.removeItem('s')]);
    expect(Object.keys(kv.dump())).toHaveLength(0);
    expect(m.size).toBe(0);
    expect(await s.getItem('s')).toBeNull();
  });

  it('a removeItem followed at once by a setItem keeps the new value readable', async () => {
    const kv = memoryKV();
    const { keys } = slowKeys();
    const s = createSecureSessionStorage({ kv, keys });
    await s.setItem('s', 'old');
    await Promise.all([s.removeItem('s'), s.setItem('s', 'new')]);
    expect(await s.getItem('s')).toBe('new');
  });
});

describe('PS-R2 keychain accessibility option', () => {
  it('secureStoreKeys passes keychainAccessible to every expo-secure-store call', async () => {
    jest.resetModules();
    const calls: { fn: string; options: unknown }[] = [];
    jest.doMock('expo-secure-store', () => ({
      WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
      getItemAsync: async (_k: string, o?: unknown) => { calls.push({ fn: 'get', options: o }); return null; },
      setItemAsync: async (_k: string, _v: string, o?: unknown) => { calls.push({ fn: 'set', options: o }); },
      deleteItemAsync: async (_k: string, o?: unknown) => { calls.push({ fn: 'delete', options: o }); },
    }));
    const mod = require('../secureSession') as typeof import('../secureSession');
    const keys = mod.secureStoreKeys({ keychainAccessible: 6 });
    await keys.get('k'); await keys.set('k', 'v'); await keys.delete('k');
    expect(calls).toEqual([
      { fn: 'get', options: { keychainAccessible: 6 } },
      { fn: 'set', options: { keychainAccessible: 6 } },
      { fn: 'delete', options: { keychainAccessible: 6 } },
    ]);
    jest.dontMock('expo-secure-store');
  });

  it('with no option nothing extra is passed (the vendor default)', async () => {
    jest.resetModules();
    const seen: unknown[] = [];
    jest.doMock('expo-secure-store', () => ({
      getItemAsync: async (_k: string, o?: unknown) => { seen.push(o); return null; },
      setItemAsync: async () => undefined,
      deleteItemAsync: async () => undefined,
    }));
    const mod = require('../secureSession') as typeof import('../secureSession');
    await mod.secureStoreKeys().get('k');
    expect(seen).toEqual([undefined]);
    jest.dontMock('expo-secure-store');
  });
});

// ---- web session store (QA-R1..R3) ----
function fakeLS() {
  const m = new Map<string, string>();
  const ls = {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
  return { m, ls };
}
function memKeys(opts: { broken?: { on: boolean } } = {}) {
  let key: CryptoKey | null = null;
  return {
    get: async () => { if (opts.broken?.on) throw new Error('blocked'); return key; },
    put: async (k: CryptoKey) => { if (opts.broken?.on) throw new Error('blocked'); key = k; },
    delete: async () => { key = null; },
  };
}
const realLS = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let ls: ReturnType<typeof fakeLS>;
beforeEach(() => { ls = fakeLS(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: ls.ls }); });
afterEach(() => { if (realLS) Object.defineProperty(globalThis, 'localStorage', realLS); else delete (globalThis as { localStorage?: unknown }).localStorage; });

describe('QA-R1 web clear() resets the visit', () => {
  it('after memory mode, clear() lets the next write be sealed in localStorage again', async () => {
    const broken = { on: true };
    const s = web.createSecureSessionStorage({ keys: memKeys({ broken }) });
    await s.setItem('a', 'in memory');
    expect(ls.m.size).toBe(0); // memory mode, nothing written
    broken.on = false;
    await s.clear();
    await s.setItem('a', 'sealed');
    expect([...ls.m.keys()]).toEqual(['hs.a']);
    expect(await s.getItem('a')).toBe('sealed');
  });

  it('after clear(), a legacy plain value written again is sealed and the plain copy removed', async () => {
    const s = web.createSecureSessionStorage({ keys: memKeys(), legacyKeys: /^old\./ });
    await s.getItem('x'); // first use runs the migration
    await s.clear();
    ls.m.set('old.n', 'plain');
    expect(await s.getItem('old.n')).toBe('plain');
    expect(ls.m.has('old.n')).toBe(false);
    expect(ls.m.has('hs.old.n')).toBe(true);
  });
});

describe('QA-R2 web sealed values are bound to their name', () => {
  it('a value copied under another name does not open', async () => {
    const s = web.createSecureSessionStorage({ keys: memKeys() });
    await s.setItem('one', 'secret');
    ls.m.set('hs.two', ls.m.get('hs.one')!);
    expect(await s.getItem('two')).toBeNull();
    expect(ls.m.has('hs.two')).toBe(false); // the bad copy is dropped
    expect(await s.getItem('one')).toBe('secret');
  });

  it('sealBytes output does not open under another name', async () => {
    const s = web.createSecureSessionStorage({ keys: memKeys() });
    const sealed = (await s.sealBytes('a', Uint8Array.from([1, 2, 3])))!;
    expect(await s.openBytes('b', sealed)).toBeNull();
    expect(Array.from((await s.openBytes('a', sealed))!)).toEqual([1, 2, 3]);
  });
});

describe('QA-R3 web unicode and large values', () => {
  it('round-trips unicode, emoji and a 1 MB value', async () => {
    const s = web.createSecureSessionStorage({ keys: memKeys() });
    const uni = 'é☃😀 日本語 \u0000 end';
    await s.setItem('u', uni);
    expect(await s.getItem('u')).toBe(uni);
    const big = 'ab😀'.repeat(250_000);
    await s.setItem('big', big);
    expect(await s.getItem('big')).toBe(big);
  });

  it('round-trips 1 MB of bytes through sealBytes', async () => {
    const s = web.createSecureSessionStorage({ keys: memKeys() });
    const bytes = new Uint8Array(1_000_000).map((_, i) => i % 251);
    const out = (await s.openBytes('n', (await s.sealBytes('n', bytes))!))!;
    expect(out.length).toBe(bytes.length);
    expect(out[999_999]).toBe(bytes[999_999]);
  });
});

describe('QA-R6 web save timer', () => {
  it('revokes the object URL after 10 s, not before', async () => {
    jest.useFakeTimers();
    const revoked: string[] = [];
    const g = globalThis as unknown as { URL: { createObjectURL: unknown; revokeObjectURL: unknown }; document: unknown };
    const realCreate = g.URL.createObjectURL, realRevoke = g.URL.revokeObjectURL;
    g.URL.createObjectURL = () => 'blob:t';
    g.URL.revokeObjectURL = (u: string) => { revoked.push(u); };
    g.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild: () => {} } };
    try {
      await webSave()(Uint8Array.from([1]), 'pic');
      jest.advanceTimersByTime(9_999);
      expect(revoked).toEqual([]);
      jest.advanceTimersByTime(1);
      expect(revoked).toEqual(['blob:t']);
    } finally {
      jest.useRealTimers();
      g.URL.createObjectURL = realCreate; g.URL.revokeObjectURL = realRevoke;
    }
  });

  it('does not keep the process alive for the revoke timer', async () => {
    const unref = jest.fn();
    const spy = jest.spyOn(globalThis, 'setTimeout').mockImplementation((() => ({ unref })) as unknown as typeof setTimeout);
    const g = globalThis as unknown as { URL: { createObjectURL: unknown }; document: unknown };
    const realCreate = g.URL.createObjectURL;
    g.URL.createObjectURL = () => 'blob:t';
    g.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild: () => {} } };
    try {
      await webSave()(Uint8Array.from([1]), 'pic');
      expect(unref).toHaveBeenCalled();
    } finally { spy.mockRestore(); g.URL.createObjectURL = realCreate; }
  });
});
