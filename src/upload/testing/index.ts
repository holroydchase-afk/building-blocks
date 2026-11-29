// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The upload layer's test fixtures (`@holroyd/building-blocks/upload/testing`): an in-memory server with hooks to hang, fail
// or lose answers, a manual clock, and a one-call queue setup. Not for production code.
export { createFakeUploadApi, fakePrepared, type FakeDraft, type FakeUploadApi, type HookFn, type UploadMethod } from './fake';
export { manualClock, tick, until, type ManualClock } from './clock';
export { FAKE_STORAGE_KEY, FAKE_USER, makeQueue, reopen, type HarnessOptions } from './harness';
