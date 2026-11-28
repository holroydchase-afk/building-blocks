// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Encrypted files kept on the phone so items open instantly and offline. Files hold exactly the ciphertext from the object
// store (aes-256-gcm-chunked-v1); the keys that open them live in a separate keychain-backed store and go at sign-out.
// On the phone use createFileFolder (platform) with a strict name rule; the web keeps no files (its twin returns null).

/** Where kept ciphertext files go. Names are `<media_id>.<thumb|display>`. A FolderStore from createFileFolder fits. */
export interface KeptStore {
  read(name: string): Promise<Uint8Array | null>;
  write(name: string, bytes: Uint8Array): Promise<unknown>;
  remove(name: string): Promise<void>;
  list(): Promise<string[]>;
  clear(): Promise<void>;
}

/** An in-memory store for tests: `dump()` shows what was kept. */
export function memoryKeptStore(): KeptStore & { dump(): Record<string, Uint8Array> } {
  const m = new Map<string, Uint8Array>();
  return {
    read: async (n) => m.get(n) ?? null,
    write: async (n, b) => { m.set(n, Uint8Array.from(b)); },
    remove: async (n) => { m.delete(n); },
    list: async () => [...m.keys()],
    clear: async () => { m.clear(); },
    dump: () => Object.fromEntries(m),
  };
}
