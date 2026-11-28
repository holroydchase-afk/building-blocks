// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The queue's own error and the default way to sort a thrown value into "retry later" or "give up". The error carries a
// code and a fixed message only, so nothing a caller passes (a uri, text, bytes) can ride along into a report.

export type UploadErrorCode = 'BATCH_SIZE' | 'TOO_MANY_RESTARTS' | 'NO_ITEMS' | 'TOO_MANY_ITEMS';

const MESSAGES: Record<UploadErrorCode, string> = {
  BATCH_SIZE: 'a batch has too few or too many entries',
  TOO_MANY_RESTARTS: 'the upload started over too many times',
  NO_ITEMS: 'a job needs at least one item',
  TOO_MANY_ITEMS: 'a job has too many items',
};

export class UploadError extends Error {
  readonly code: UploadErrorCode;
  /** The message is looked up from the code; there is no way to give another one. */
  constructor(code: UploadErrorCode) {
    super(MESSAGES[code]);
    Object.setPrototypeOf(this, new.target.prototype);
    this.code = code;
  }
}
// On the prototype, so `name` is not an own field and an error serialises as `{ code }` only.
Object.defineProperty(UploadError.prototype, 'name', { value: 'UploadError', writable: true, configurable: true });

/** What a classifier answers: a short code, and whether waiting and trying again can help. */
export interface Classified { code: string; retryable: boolean }

const RETRYABLE = new Set(['NETWORK', 'UNKNOWN', 'AUTH']);

/**
 * The default classifier. A thrown value with no `code` string, or with the code NETWORK, UNKNOWN or AUTH, is retryable;
 * any other code is a rule error and ends the job. The code is returned as thrown (the queue checks its shape).
 */
export function defaultClassify(e: unknown): Classified {
  const code = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined;
  if (typeof code !== 'string' || code === '') return { code: 'UNKNOWN', retryable: true };
  return { code, retryable: RETRYABLE.has(code) };
}
