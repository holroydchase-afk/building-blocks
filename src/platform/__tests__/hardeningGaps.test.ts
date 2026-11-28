// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA post-build tests for the platform hardening change (PS-R3 key names and queue).
import { memoryKV } from '../kv';
import { createSecureSessionStorage, type KeyStore } from '../secureSession';

function fakeKeys(opts: { failSet?: { on: boolean } } = {}) {
  const m = new Map<string, string>();
  const keys: KeyStore = {
    get: async (k) => m.get(k) ?? null,
    set: async (k, v) => { if (opts.failSet?.on) throw new Error('keychain locked'); m.set(k, v); },
    delete: async (k) => { m.delete(k); },
  };
  return { keys, m };
}

describe('QA-R1 PS-R3 key names', () => {
  it.each(['', '😀', '\ud83d', 'é', 'ab', 'a.b', 'a-b', '_', '__', '_x5f_'])('%j round-trips and its key name is expo-safe', async (name) => {
    const { keys, m } = fakeKeys();
    const s = createSecureSessionStorage({ kv: memoryKV(), keys });
    await s.setItem(name, 'v');
    expect(await s.getItem(name)).toBe('v');
    for (const k of m.keys()) expect(k).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it('many distinct odd names never share a key name', async () => {
    const { keys, m } = fakeKeys();
    const s = createSecureSessionStorage({ kv: memoryKV(), keys });
    const names = ['a', 'a_', '_a', 'a__', 'a b', 'a_x20_', 'a_x20', 'a/', 'a\\', '😀', '_x1f600_', 'é', '_xe9_'];
    for (const n of names) await s.setItem(n, n);
    expect(m.size).toBe(names.length);
    for (const n of names) expect(await s.getItem(n)).toBe(n);
  });

  // Gap: a name with an underscore used key bb_k_my_key before this change and now uses bb_k_my__key,
  // so a session saved by the older build cannot be opened (the user is signed out once). The spec is silent.
  it.failing('a blob and key written by the previous build under an underscore name still open (upgrade)', async () => {
    const kv = memoryKV();
    const { keys, m } = fakeKeys();
    const old = createSecureSessionStorage({ kv, keys });
    await old.setItem('plain', 'v'); // same format; now fake the old key name by moving the key
    const keyBytes = m.get('bb_k_plain')!;
    m.delete('bb_k_plain');
    // previous build: item 'my_key' -> key name bb_k_my_key
    await kv.setItem('bb_s_my_key', (await kv.getItem('bb_s_plain'))!);
    m.set('bb_k_my_key', keyBytes);
    const s = createSecureSessionStorage({ kv, keys });
    expect(await s.getItem('my_key')).toBe('v');
  });
});

describe('QA-R2 PS-R3 per-item queue', () => {
  it('a failed setItem does not block the next operation on the same item', async () => {
    const failSet = { on: true };
    const { keys } = fakeKeys({ failSet });
    const s = createSecureSessionStorage({ kv: memoryKV(), keys });
    const first = s.setItem('s', 'v');
    const second = s.setItem('s', 'ok');
    await expect(first).rejects.toThrow('keychain locked');
    failSet.on = false;
    await second.catch(() => undefined); // queued behind the failure while the key store still fails
    await s.setItem('s', 'ok');
    expect(await s.getItem('s')).toBe('ok');
  });

  it('overlapping writes to one item end with the last one written', async () => {
    const { keys } = fakeKeys();
    const s = createSecureSessionStorage({ kv: memoryKV(), keys });
    await Promise.all([s.setItem('s', '1'), s.setItem('s', '2'), s.setItem('s', '3')]);
    expect(await s.getItem('s')).toBe('3');
  });

  it('different items do not wait for each other', async () => {
    const { keys } = fakeKeys();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const slow: KeyStore = { ...keys, get: async (k) => { if (k === 'bb_k_slow') await gate; return keys.get(k); } };
    const s = createSecureSessionStorage({ kv: memoryKV(), keys: slow });
    await s.setItem('fast', 'f');
    const blocked = s.getItem('slow');
    expect(await s.getItem('fast')).toBe('f'); // not stuck behind 'slow'
    release();
    await blocked;
  });
});
