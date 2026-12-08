// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The last choices a person made from a list, kept on this device: one key per person (`${keyPrefix}.${userId}`) so two
// people on one phone never inherit each other's picks. Nothing here throws.
import type { KV } from '../platform';

export interface LastPicks {
  /** The saved ids that are still in `available` (strings only, order kept); [] when missing or damaged. */
  load(userId: string, available: string[]): Promise<string[]>;
  save(userId: string, ids: string[]): Promise<void>;
}

export function createLastPicks(o: { kv: KV; keyPrefix: string }): LastPicks {
  const key = (u: string): string => `${o.keyPrefix}.${u}`;
  return {
    async load(userId, available) {
      try {
        const raw = await o.kv.getItem(key(userId));
        if (!raw) return [];
        const ids: unknown = JSON.parse(raw);
        if (!Array.isArray(ids)) return [];
        const ok = new Set(available);
        return ids.filter((x): x is string => typeof x === 'string' && ok.has(x));
      } catch {
        return [];
      }
    },
    async save(userId, ids) {
      try { await o.kv.setItem(key(userId), JSON.stringify(ids)); } catch { /* not worth bothering anyone about */ }
    },
  };
}
