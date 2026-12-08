// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// One-call setup for a queue over a memory KV, the fake server and the manual clock; `reopen` simulates an app kill.
import { memoryKV } from '../../platform';
import { UploadQueue, type QueueDeps } from '..';
import { manualClock, type ManualClock } from './clock';
import { createFakeUploadApi, fakePrepared, type FakeUploadApi } from './fake';

export const FAKE_USER = 'user-test';
export const FAKE_STORAGE_KEY = 'test.uploadQueue';

export type HarnessOptions = Partial<Omit<QueueDeps, 'api' | 'kv'>> & { api?: FakeUploadApi; kv?: ReturnType<typeof memoryKV>; clock?: ManualClock };

function openQueue(kv: ReturnType<typeof memoryKV>, o: HarnessOptions) {
  const { api: a, kv: _kv, clock: c, ...rest } = o;
  const api = a ?? createFakeUploadApi();
  const clock = c ?? manualClock();
  const q = UploadQueue.open({ userId: FAKE_USER, storageKey: FAKE_STORAGE_KEY, prepare: async () => fakePrepared(), now: clock.now, setTimer: clock.setTimer, ...rest, api, kv });
  return q.then((queue) => ({ q: queue, api, clock }));
}

/** A queue over a fresh memory KV with the fake server, the manual clock and a fixed user id. */
export async function makeQueue(o: HarnessOptions = {}) {
  const kv = o.kv ?? memoryKV();
  const r = await openQueue(kv, o);
  return { ...r, kv, userId: o.userId ?? FAKE_USER };
}

/** A new queue on the same KV, as after an app kill. Pass the same `api` and `clock` to keep the server and time. */
export function reopen(kv: ReturnType<typeof memoryKV>, o: Omit<HarnessOptions, 'kv'> = {}): Promise<UploadQueue> {
  return openQueue(kv, o).then((r) => r.q);
}
