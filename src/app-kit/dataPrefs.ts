// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Two choices about data use, kept on this phone only (one key, never sent anywhere): autoplay (default on) and
// save data (null until the question has been answered on this phone). Built on createPrefs.
import type { KV } from '../platform';
import { createPrefs, pickBoolean, type Prefs } from './prefs';

export interface DataPrefs {
  autoplay: boolean;
  /** null: the question was never answered on this phone. */
  saveData: boolean | null;
}

export function defaultDataPrefs(): DataPrefs {
  return { autoplay: true, saveData: null };
}

export function createDataPrefs(o: { kv: KV; key: string }): Prefs<DataPrefs> {
  const inner = createPrefs<DataPrefs>({
    kv: o.kv,
    key: () => o.key,
    defaults: defaultDataPrefs,
    sanitize: (raw, d) => {
      const p = raw as Record<string, unknown>;
      return {
        autoplay: pickBoolean(p.autoplay, d.autoplay),
        saveData: typeof p.saveData === 'boolean' ? p.saveData : d.saveData,
      };
    },
  });
  return {
    load: () => inner.load(),
    // Only the two known fields are ever written.
    save: (p) => inner.save({ autoplay: p.autoplay, saveData: p.saveData }),
  };
}

/** Videos play by themselves only with the switch on, save data not on and the phone's reduce motion off. */
export function autoplayOn(p: DataPrefs, reduceMotion: boolean): boolean {
  return p.autoplay && p.saveData !== true && !reduceMotion;
}
