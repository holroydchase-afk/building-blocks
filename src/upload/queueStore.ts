// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Adapter from the platform's byte store (`UploadStore`) to the queue's saved-copy guard (`QueueStore`): the queue asks
// whether a copy is there, frees it when a job publishes or is removed, and sweeps what no unpublished job points at.
import type { UploadStore } from '../platform';
import type { Job, QueueStore, QueuedItem } from './types';

export function queueStoreFrom<Item extends QueuedItem = QueuedItem, Meta = unknown>(store: UploadStore<Item>): QueueStore<Item, Meta> {
  return {
    has: (uri) => store.has(uri),
    release: (job: Job<Item, Meta>) => store.release(job.items.map((i) => i.uri)),
    sweep: (liveUris) => store.sweep(liveUris),
  };
}
