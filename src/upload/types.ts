// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The shapes of the upload layer: the server port (`UploadApi`), the grant it hands out, the saved job, the saved-copy guard
// and the options of the queue. No class here and no product type: an app maps its own server to the six-call port.
import type { KV, Prepared, QueuedItem } from '../platform';

export type { Prepared, QueuedItem };

export type JobState = 'draft' | 'uploading' | 'finalizing' | 'published' | 'failed-retryable' | 'failed';
export type ActiveState = 'draft' | 'uploading' | 'finalizing';
/** Where a job was when it failed, for a report. A fixed list: never free text. */
export type Step = 'create' | 'prepare' | 'sign' | 'send' | 'finalize' | 'publish' | 'restart' | 'saved copy';

/** One item of a grant: where and how to put its two byte sets, and the key to seal them with. Kept in memory only. */
export interface GrantItem {
  media_id: string;
  item_index: number;
  dek: string;
  display_put_url: string;
  thumb_put_url: string;
  required_headers: Record<string, string>;
}
export interface UploadGrant { expires_in: number; items: GrantItem[] }

export interface DraftInput<Meta = unknown> { clientId: string; meta: Meta; batch?: { id: string; size: number } }

/** The server, as the queue sees it. Every call may be repeated: `createDraft` is idempotent on `clientId`, `deleteDraft` and `publish` on the id. */
export interface UploadApi<Meta = unknown> {
  createDraft(input: DraftInput<Meta>): Promise<string>;
  deleteDraft(id: string): Promise<void>;
  /** `specs` are the `Prepared.spec` values, in item order, passed on unchanged. */
  sign(draftId: string, specs: unknown[]): Promise<UploadGrant>;
  putObject(url: string, bytes: Uint8Array, headers: Record<string, string>): Promise<void>;
  finalize(mediaIds: string[]): Promise<{ media_id: string; ok: boolean }[]>;
  publish(draftId: string): Promise<void>;
}

export interface Job<Item extends QueuedItem = QueuedItem, Meta = unknown> {
  id: string;
  userId: string;
  clientId: string;
  /** The app's own JSON-safe data. The queue never reads, trims, logs or reports it. */
  meta: Meta;
  items: Item[];
  state: JobState;
  /** Where a failed or retrying job picks up again. */
  resumeAt?: ActiveState;
  draftId?: string;
  /** Set before `sign` is called: media rows may exist from here on. */
  signing?: boolean;
  mediaIds?: string[];
  /** Set (and saved) before `publish` is called: the result may exist from here on, so the job never starts over, it only retries publish. */
  publishing?: boolean;
  attempts: number;
  restarts: number;
  nextAttemptAt?: number;
  progress: { done: number; total: number };
  /** The classifier's code (1 to 20 letters, digits or underscores), else UNKNOWN. */
  errorCode?: string;
  createdAt: number;
  batchId?: string;
  batchSize?: number;
  /** The saved copy of an item is gone and cannot come back: retrying can only fail again. */
  itemGone?: boolean;
}

export interface EnqueueInput<Item extends QueuedItem = QueuedItem, Meta = unknown> { meta: Meta; items: Item[] }

/** Where an app keeps the bytes of items that have no lasting file path (the web). Absent on phones. */
export interface QueueStore<Item extends QueuedItem = QueuedItem, Meta = unknown> {
  has(uri: string): Promise<boolean>;
  release(job: Job<Item, Meta>): Promise<void> | void;
  sweep(liveUris: string[]): Promise<void>;
}

/** What a failure hook receives. Never `meta`, a uri, text or bytes. `error` is the thrown value, for the app to classify. */
export interface Failure { code: string; step: Step; jobId: string; error: unknown }

export interface QueueDeps<Item extends QueuedItem = QueuedItem, Meta = unknown> {
  api: UploadApi<Meta>;
  kv: KV;
  userId: string;
  /** Where the jobs are saved. Required: there is no default, so no product name is baked in. */
  storageKey: string;
  /** Resize, clean, thumbnail. Returns the plain bytes and the spec the server wants. */
  prepare: (item: Item) => Promise<Prepared>;
  /** Defaults to `encryptMediaAsync` from the crypto layer. */
  encrypt?: (plain: Uint8Array, dek: string) => Uint8Array | Promise<Uint8Array>;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => () => void;
  uuid?: () => string;
  onPublished?: (job: Job<Item, Meta>) => void;
  /** Called once when a job fails for good and once when a saved copy is found gone. A hook that throws changes nothing. */
  onFailure?: (f: Failure) => void | Promise<void>;
  /** Sorts a thrown value into a code and retryable or not. Default: `defaultClassify`. */
  classify?: (e: unknown) => { code: string; retryable: boolean };
  /** True when publishing failed because media was not ready: start over. Default: never. */
  notReady?: (e: unknown) => boolean;
  /** Runs over every stored entry on open; null drops it. Default keeps entries with a string id, userId and a known state. */
  migrate?: (raw: unknown) => Job<Item, Meta> | null;
  store?: QueueStore<Item, Meta>;
  /** True when a uri can never come back after a restart. Default: `blob:` and `data:` uris. */
  isVolatile?: (uri: string) => boolean;
  /** Items in flight at once (default 2). */
  sendConcurrency?: number;
  /** Starts over at most this often (default 3). */
  maxRestarts?: number;
  /** Largest batch (default 100). */
  maxBatch?: number;
}
