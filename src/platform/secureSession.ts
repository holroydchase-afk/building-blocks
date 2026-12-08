// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Encrypted session storage. Sessions can exceed SecureStore's ~2 KB comfort limit, so the value is AES-256-GCM
// encrypted into a KV and only the 32-byte key lives in the Keychain / Keystore (the "large secure store" pattern).
import { gcm } from '@noble/ciphers/aes.js';
import { fromBase64, toBase64 } from './base64';
import type { KV } from './kv';
import { randomBytes } from './random';

/** Holds the 32-byte keys (as base64). On a phone this is expo-secure-store. */
export interface KeyStore {
  get(name: string): Promise<string | null>;
  set(name: string, valueBase64: string): Promise<void>;
  delete(name: string): Promise<void>;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
// Key names may only hold A-Z a-z 0-9 . - _ (expo-secure-store's rule). A name with none of the odd characters and no `_`
// keeps its key name; `_` becomes `__` and any other character becomes `_x<hex>_`, so two different item names never share a key.
const safe = (k: string) => k.replace(/_|[^A-Za-z0-9._-]/gu, (c) => (c === '_' ? '__' : `_x${c.codePointAt(0)!.toString(16)}_`));

export function createSecureSessionStorage(opts: { kv: KV; keys: KeyStore; prefix?: string }): KV {
  const { kv, keys } = opts;
  const prefix = opts.prefix ?? 'bb_';
  const blobName = (key: string) => `${prefix}s_${key}`;
  const keyName = (key: string) => `${prefix}k_${safe(key)}`;

  const decodeKey = (b64: string | null): Uint8Array | null => {
    if (!b64) return null;
    try {
      const k = fromBase64(b64);
      return k.length === 32 ? k : null;
    } catch {
      return null;
    }
  };
  // First-time key creation is serialised per item name so concurrent setItem calls share one key.
  const creating = new Map<string, Promise<Uint8Array>>();

  async function keyFor(key: string, create: boolean): Promise<Uint8Array | null> {
    const name = keyName(key);
    const existing = decodeKey(await keys.get(name));
    if (existing || !create) return existing;
    const pending = creating.get(name);
    if (pending) return pending;
    const p = (async () => {
      const again = decodeKey(await keys.get(name));
      if (again) return again;
      const fresh = randomBytes(32);
      await keys.set(name, toBase64(fresh));
      return fresh;
    })();
    creating.set(name, p);
    try {
      return await p;
    } finally {
      creating.delete(name);
    }
  }

  // One operation at a time per item name, so a write and a remove that overlap never leave an orphan key or blob.
  const queues = new Map<string, Promise<unknown>>();
  const serial = <T>(key: string, f: () => Promise<T>): Promise<T> => {
    const prev = queues.get(key) ?? Promise.resolve();
    const p = prev.then(f, f);
    const tail = p.then(() => undefined, () => undefined);
    queues.set(key, tail);
    void tail.then(() => { if (queues.get(key) === tail) queues.delete(key); });
    return p;
  };

  return {
    getItem: (key) => serial(key, async () => {
      try {
        const blob = await kv.getItem(blobName(key));
        const k = await keyFor(key, false);
        if (!blob || !k) return null;
        const raw = fromBase64(blob);
        return dec.decode(gcm(k, raw.subarray(0, 12)).decrypt(raw.subarray(12)));
      } catch {
        return null;
      }
    }),
    setItem: (key, value) => serial(key, async () => {
      const k = (await keyFor(key, true))!;
      const nonce = randomBytes(12);
      const ct = gcm(k, nonce).encrypt(enc.encode(value));
      const out = new Uint8Array(12 + ct.length);
      out.set(nonce);
      out.set(ct, 12);
      await kv.setItem(blobName(key), toBase64(out));
    }),
    removeItem: (key) => serial(key, async () => {
      await kv.removeItem(blobName(key));
      await keys.delete(keyName(key));
    }),
  };
}

type AsyncStore = Pick<typeof import('@react-native-async-storage/async-storage').default, 'getItem' | 'setItem' | 'removeItem'>;
// The native modules are loaded on first use, so importing the factory (or this file in a test) needs no native module. Each require sits
// inside try/catch (as in native/datepickerNative.tsx) so Metro still bundles an app without the optional peer, and a missing package
// fails at first use with a clear message.
const asyncStorage = () => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('@react-native-async-storage/async-storage') as { default?: AsyncStore } & AsyncStore;
    return m.default ?? m;
  } catch {
    throw new Error('Install @react-native-async-storage/async-storage to use secureSessionStorage.');
  }
};
const secureStore = () => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-secure-store') as typeof import('expo-secure-store');
  } catch {
    throw new Error('Install expo-secure-store to use secureSessionStorage or secureStoreKeys.');
  }
};

/**
 * The phone's key store over expo-secure-store. `keychainAccessible` is passed to every call (for example
 * `SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY` keeps keys out of backups and device transfers); left out, the vendor default applies.
 */
export function secureStoreKeys(opts: { keychainAccessible?: number } = {}): KeyStore {
  const o = opts.keychainAccessible === undefined ? undefined : { keychainAccessible: opts.keychainAccessible };
  return {
    get: (n) => (o ? secureStore().getItemAsync(n, o) : secureStore().getItemAsync(n)),
    set: (n, v) => (o ? secureStore().setItemAsync(n, v, o) : secureStore().setItemAsync(n, v)),
    delete: (n) => (o ? secureStore().deleteItemAsync(n, o) : secureStore().deleteItemAsync(n)),
  };
}

/** Default: blob in AsyncStorage, key in expo-secure-store, prefix `bb_`. */
export const secureSessionStorage: KV = createSecureSessionStorage({
  kv: {
    getItem: (k) => asyncStorage().getItem(k),
    setItem: (k, v) => asyncStorage().setItem(k, v),
    removeItem: (k) => asyncStorage().removeItem(k),
  },
  keys: secureStoreKeys(),
});
