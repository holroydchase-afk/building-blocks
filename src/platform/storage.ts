// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Phone key/value store: AsyncStorage behind the KV interface. The .web.ts twin uses localStorage instead.
// AsyncStorage is loaded on first use so importing the platform entry never needs the native module.
import type { KV } from './kv';

type AsyncStore = Pick<typeof import('@react-native-async-storage/async-storage').default, 'getItem' | 'setItem' | 'removeItem'>;
// A plain require inside try/catch (as in native/datepickerNative.tsx): Metro resolves every require string at bundle time, so a bare one
// would break the bundle of an app that did not install this optional peer. A missing package fails at first use with a clear message.
const store = (): AsyncStore => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('@react-native-async-storage/async-storage') as { default?: AsyncStore } & AsyncStore;
    return m.default ?? m;
  } catch {
    throw new Error('Install @react-native-async-storage/async-storage to use asyncStorageKV.');
  }
};

export const asyncStorageKV: KV = {
  getItem: (k) => store().getItem(k),
  setItem: (k, v) => store().setItem(k, v),
  removeItem: (k) => store().removeItem(k),
};
