// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The upload layer's one public entry (`@holroyd/building-blocks/upload`): a saved queue that sends prepared items to a server
// in steps that survive an app kill, never duplicate and never keep keys on disk. All I/O goes through the injected
// `UploadApi`. The in-memory server and helpers are a separate entry (`./upload/testing`).
export { GRANT_MARGIN_MS, MAX_ITEMS_PER_JOB, MAX_JOBS, MAX_RESTARTS, SEND_CONCURRENCY, UploadQueue, backoffMs } from './queue';
export { UploadError, defaultClassify, type Classified, type UploadErrorCode } from './errors';
export { batchLabel, defaultWords, jobLabel, type UploadWords } from './words';
export { queueStoreFrom } from './queueStore';
export type {
  ActiveState, DraftInput, EnqueueInput, Failure, GrantItem, Job, JobState, Prepared, QueueDeps, QueueStore, QueuedItem, Step, UploadApi, UploadGrant,
} from './types';
