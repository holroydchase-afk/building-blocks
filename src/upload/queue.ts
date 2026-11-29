// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Persistent upload queue.
//
//   draft ──createDraft──▶ uploading ──sign/encrypt/put──▶ finalizing ──finalize+publish──▶ published
//     ▲                        │                               │
//     └──── restart ◀──────────┴── grant lost/expired, ────────┘   (old draft deleted, new clientId)
//                                  media failed finalize
//   any step ──network/5xx/rate limit──▶ failed-retryable ──backoff timer / kick()──▶ the step it left
//   any step ──rule error (the classifier says not retryable)──▶ failed (shown with "Try again" / "Remove";
//                                                          one code-only onFailure call)
//
// Every transition is written to storage BEFORE the next network call, so an app kill at any point resumes from the
// last saved step. createDraft is idempotent on clientId, publish and delete are idempotent, so repeating a step never
// makes a duplicate. Upload grants (data keys + signed URLs) are kept in memory only: keys never touch disk. If the app
// dies after `sign` created media rows, those rows cannot be re-signed, so the job deletes its own unpublished draft and
// starts over under a fresh clientId.
import { encryptMediaAsync } from '../crypto';
import { randomBytes, type KV } from '../platform';
import { UploadError, defaultClassify, type Classified } from './errors';
import type {
  ActiveState, DraftInput, EnqueueInput, Failure, Job, Prepared, QueueDeps, QueuedItem, Step, UploadGrant,
} from './types';

export { batchLabel, jobLabel } from './words';

export const MAX_RESTARTS = 3;
/** A grant counts as expired this long before its `expires_in` runs out. */
export const GRANT_MARGIN_MS = 60_000;
/** Items sent at once; each one sends its display and thumbnail together. */
export const SEND_CONCURRENCY = 2;
/** Most jobs kept from storage; the newest win. A bigger saved list is cut on open. */
export const MAX_JOBS = 10_000;
/** Most items in one job. `enqueue` refuses more, and a stored job with more is dropped on open. */
export const MAX_ITEMS_PER_JOB = 10_000;
const MAX_BATCH = 100;
const STATES = ['draft', 'uploading', 'finalizing', 'published', 'failed-retryable', 'failed'];
const CODE = /^[A-Za-z0-9_]{1,20}$/;

/** Milliseconds to wait before attempt n: 2, 4, 8, 15, 30, then 30. */
export function backoffMs(attempt: number): number {
  const steps = [2_000, 4_000, 8_000, 15_000, 30_000];
  return steps[Math.min(Math.max(attempt, 1), steps.length) - 1]!;
}

const volatileUri = (uri: string): boolean => /^(blob|data):/i.test(uri);

function v4(): string {
  const b = randomBytes(16);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const looksLikeJob = (x: unknown): boolean => {
  if (typeof x !== 'object' || x === null) return false;
  const j = x as Record<string, unknown>;
  return typeof j.id === 'string' && typeof j.userId === 'string' && typeof j.state === 'string' && STATES.includes(j.state);
};

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const ACTIVE = ['draft', 'uploading', 'finalizing'];

/**
 * Checks a stored job and makes its numbers safe, or returns null to drop it. Items must be an array of objects with a
 * string uri, at most MAX_ITEMS_PER_JOB, and an unpublished job needs at least one. Counters and progress become finite.
 */
function sanitize<Item extends QueuedItem, Meta>(x: unknown): Job<Item, Meta> | null {
  if (!looksLikeJob(x)) return null;
  const j = x as unknown as Job<Item, Meta>;
  const items: unknown = j.items;
  if (!Array.isArray(items) || items.length > MAX_ITEMS_PER_JOB) return null;
  if (items.length === 0 && j.state !== 'published') return null;
  for (const i of items as unknown[]) if (typeof i !== 'object' || i === null || typeof (i as { uri?: unknown }).uri !== 'string') return null;
  if (typeof j.clientId !== 'string') return null;
  j.attempts = finite(j.attempts) && j.attempts >= 0 ? j.attempts : 0;
  j.restarts = finite(j.restarts) && j.restarts >= 0 ? j.restarts : 0;
  j.createdAt = finite(j.createdAt) ? j.createdAt : 0;
  const done = finite(j.progress?.done) ? Math.min(Math.max(j.progress.done, 0), items.length) : 0;
  j.progress = { done, total: items.length };
  if (j.nextAttemptAt !== undefined && !finite(j.nextAttemptAt)) j.nextAttemptAt = undefined;
  if (j.draftId !== undefined && typeof j.draftId !== 'string') j.draftId = undefined;
  if (j.mediaIds !== undefined && !(Array.isArray(j.mediaIds) && j.mediaIds.every((m) => typeof m === 'string'))) j.mediaIds = undefined;
  if (j.resumeAt !== undefined && !ACTIVE.includes(j.resumeAt)) j.resumeAt = undefined;
  return j;
}

/** A parse that drops every `__proto__` key, however it was written, so stored data can never reach a prototype. */
const parseStored = (raw: string): unknown => JSON.parse(raw, (k, v: unknown) => (k === '__proto__' ? undefined : v));

class Killed extends Error {}
/** The job was removed while a step ran; the step stops at its next check. */
class Cancelled extends Error {}
/** The grant ran out in the middle of a send. */
class Expired extends Error {}

/** True when a grant is complete, indexes 0..n-1 once each, and expires in a positive, finite time. */
function grantOk(g: unknown, n: number): g is UploadGrant {
  if (typeof g !== 'object' || g === null) return false;
  const { expires_in: exp, items } = g as { expires_in?: unknown; items?: unknown };
  if (!finite(exp) || exp <= 0 || !Array.isArray(items) || items.length !== n) return false;
  const seen = new Set<number>();
  for (const it of items as unknown[]) {
    if (typeof it !== 'object' || it === null) return false;
    const i = it as Record<string, unknown>;
    if (!Number.isInteger(i.item_index) || (i.item_index as number) < 0 || (i.item_index as number) >= n || seen.has(i.item_index as number)) return false;
    seen.add(i.item_index as number);
    if (typeof i.media_id !== 'string' || typeof i.dek !== 'string' || typeof i.display_put_url !== 'string' || typeof i.thumb_put_url !== 'string') return false;
    if (typeof i.required_headers !== 'object' || i.required_headers === null) return false;
  }
  return true;
}

export class UploadQueue<Item extends QueuedItem = QueuedItem, Meta = unknown> {
  private all: Job<Item, Meta>[] = [];
  private listeners = new Set<() => void>();
  private grants = new Map<string, { grant: UploadGrant; expiresAt: number }>();
  /** Prepared bytes per job, as a promise so the next job can be prepared while this one sends. */
  private prepared = new Map<string, Promise<Prepared[]>>();
  private timer: (() => void) | null = null;
  private loop: Promise<void> | null = null;
  private again = false;
  /** The step a job is in, for a failure report (never saved). */
  private step: Step = 'create';
  private stopped = false;
  /** Jobs removed while a step was running (by object, since the list no longer holds them). */
  private removed = new WeakSet<Job<Item, Meta>>();
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => () => void;
  private readonly newId: () => string;
  private readonly encrypt: (p: Uint8Array, k: string) => Uint8Array | Promise<Uint8Array>;
  private readonly concurrency: number;
  private readonly maxRestarts: number;
  private readonly maxBatch: number;
  private readonly volatile: (uri: string) => boolean;

  private constructor(private d: QueueDeps<Item, Meta>) {
    this.now = d.now ?? Date.now;
    this.setTimer = d.setTimer ?? ((fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); });
    this.newId = d.uuid ?? v4;
    this.encrypt = d.encrypt ?? ((p, k) => encryptMediaAsync(p, k));
    this.concurrency = Math.max(1, d.sendConcurrency ?? SEND_CONCURRENCY);
    this.maxRestarts = d.maxRestarts ?? MAX_RESTARTS;
    this.maxBatch = d.maxBatch ?? MAX_BATCH;
    this.volatile = d.isVolatile ?? volatileUri;
  }

  static async open<Item extends QueuedItem = QueuedItem & Record<string, unknown>, Meta = unknown>(d: QueueDeps<Item, Meta>): Promise<UploadQueue<Item, Meta>> {
    const q = new UploadQueue<Item, Meta>(d);
    try {
      const raw = await d.kv.getItem(d.storageKey);
      const parsed: unknown = raw ? parseStored(raw) : [];
      if (Array.isArray(parsed)) {
        for (const entry of (parsed as unknown[]).slice(-MAX_JOBS)) {
          try {
            const job = d.migrate ? d.migrate(entry) : (entry as Job<Item, Meta>);
            const owner = typeof entry === 'object' && entry !== null ? (entry as { userId?: unknown }).userId : undefined;
            // `migrate` may fix a job's shape, never hand it to another person.
            if (typeof owner === 'string' && (job as { userId?: unknown } | null)?.userId !== owner) continue;
            const clean = sanitize<Item, Meta>(job);
            if (clean) q.all.push(clean);
          } catch { /* one bad entry never costs the others */ }
        }
      }
    } catch {
      q.all = [];
    }
    // Anything that was mid-flight when the app died is due now.
    for (const j of q.mine()) if (j.state === 'failed-retryable') j.nextAttemptAt = q.now();
    try { await q.checkSaved(); } catch { /* housekeeping never stops the queue from opening */ }
    q.kick();
    return q;
  }

  /**
   * Before the first send, drop saved bytes no unpublished job points at (a crash between put and save), then end as failed
   * any unpublished job whose saved copy is gone (a dead uri, or a record lost with the site data), so it never shows
   * "Sending…" forever.
   */
  private async checkSaved(): Promise<void> {
    const store = this.d.store;
    if (!store) return;
    const open = this.all.filter((j) => j.state !== 'published');
    try { await store.sweep(open.flatMap((j) => j.items.map((i) => i.uri))); } catch { /* the sweep is housekeeping */ }
    let changed = false;
    for (const j of open) {
      if (j.userId !== this.d.userId || j.state === 'failed') continue;
      try {
      let gone = false;
      for (const i of j.items) {
        if (this.volatile(i.uri)) { gone = true; break; }
        let there = false;
        try { there = await store.has(i.uri); } catch { there = false; }
        if (!there) { gone = true; break; }
      }
      if (!gone) continue;
      j.resumeAt = (j.state === 'failed-retryable' ? j.resumeAt : j.state) as ActiveState | undefined;
      j.state = 'failed';
      j.itemGone = true;
      j.errorCode = 'UNKNOWN';
      j.nextAttemptAt = undefined;
      changed = true;
      await this.dropDraft(j); // the unpublished draft goes, so nothing of this job is left on the server
      this.report('UNKNOWN', 'saved copy', j.id, new Error('UNKNOWN')); // code only
      } catch { /* one job's check never costs the others */ }
    }
    if (changed) { try { await this.save(); } catch { /* stopped */ } }
  }

  private draftInput(j: Job<Item, Meta>): DraftInput<Meta> {
    return { clientId: j.clientId, meta: j.meta, ...(j.batchId ? { batch: { id: j.batchId, size: j.batchSize ?? 1 } } : {}) };
  }

  /**
   * Deletes a job's unpublished draft. The app may have died between createDraft and saving the draft id, so when the id is
   * unknown, createDraft is repeated: it is idempotent on the job's client id and hands back the same draft.
   */
  private async dropDraft(j: Job<Item, Meta>): Promise<void> {
    try {
      const id = j.draftId ?? await this.d.api.createDraft(this.draftInput(j));
      await this.d.api.deleteDraft(id);
    } catch { /* offline or already gone: an unpublished draft is never shown to anyone */ }
    j.draftId = undefined;
    j.mediaIds = undefined;
  }

  /** This user's jobs, oldest first. */
  jobs(): Job<Item, Meta>[] {
    return this.mine().map((j) => ({ ...j, progress: { ...j.progress } }));
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private newJob(input: EnqueueInput<Item, Meta>, extra: Partial<Job<Item, Meta>> = {}): Job<Item, Meta> {
    return {
      id: this.newId(), userId: this.d.userId, clientId: this.newId(), meta: input.meta, items: [...input.items],
      state: 'draft', attempts: 0, restarts: 0, progress: { done: 0, total: input.items.length }, createdAt: this.now(), ...extra,
    };
  }

  /** Throws `UploadError('NO_ITEMS')` for an empty job and `TOO_MANY_ITEMS` over MAX_ITEMS_PER_JOB; nothing is written. */
  async enqueue(input: EnqueueInput<Item, Meta>): Promise<Job<Item, Meta>> {
    if (input.items.length === 0) throw new UploadError('NO_ITEMS');
    if (input.items.length > MAX_ITEMS_PER_JOB) throw new UploadError('TOO_MANY_ITEMS');
    const job = this.newJob(input);
    this.all.push(job);
    await this.save();
    this.kick();
    return { ...job };
  }

  /**
   * Enqueue a whole batch under one batch id. All jobs are saved in one write before anything is sent, so an app kill at
   * any point resumes the whole batch. Throws `UploadError('BATCH_SIZE')` (writing nothing) for none or too many. Returns the batch id.
   */
  async enqueueBatch(entries: EnqueueInput<Item, Meta>[]): Promise<string> {
    const list = entries.filter((e) => e.items.length > 0);
    if (list.length === 0 || list.length > this.maxBatch) throw new UploadError('BATCH_SIZE');
    if (list.some((e) => e.items.length > MAX_ITEMS_PER_JOB)) throw new UploadError('TOO_MANY_ITEMS');
    const batchId = this.newId();
    for (const e of list) this.all.push(this.newJob(e, { batchId, batchSize: list.length }));
    await this.save();
    this.kick();
    return batchId;
  }

  /** Items sent so far / items in the batch, across all its jobs. */
  batchProgress(batchId: string): { done: number; total: number } {
    let done = 0, total = 0;
    for (const j of this.mine()) {
      if (j.batchId !== batchId) continue;
      total += j.items.length;
      done += j.state === 'published' || j.state === 'finalizing' ? j.items.length : Math.min(j.progress.done, j.items.length);
    }
    return { done, total };
  }

  /** Batches that still have something to send. */
  activeBatches(): { batchId: string; done: number; total: number }[] {
    const ids = [...new Set(this.mine().filter((j) => j.batchId && j.state !== 'published').map((j) => j.batchId!))];
    return ids.map((batchId) => ({ batchId, ...this.batchProgress(batchId) }));
  }

  /** Run due jobs now (app came to the front, network came back, timer fired). */
  kick(): void {
    if (this.stopped) return;
    for (const j of this.mine()) if (j.state === 'failed-retryable') j.nextAttemptAt = Math.min(j.nextAttemptAt ?? 0, this.now());
    if (this.loop) { this.again = true; return; }
    this.loop = this.runLoop().finally(() => { this.loop = null; });
  }

  async idle(): Promise<void> {
    await Promise.resolve();
    while (this.loop) await this.loop;
  }

  retry(id: string): void {
    const j = this.find(id);
    if (!j || (j.state !== 'failed' && j.state !== 'failed-retryable')) return;
    j.state = 'failed-retryable';
    j.resumeAt ??= 'draft';
    j.nextAttemptAt = this.now();
    j.errorCode = undefined;
    this.kick(); // the loop persists the transition before any network call
  }

  remove(id: string): void {
    const j = this.find(id);
    if (!j) return;
    if (j.draftId && j.state !== 'published') {
      try { void Promise.resolve(this.d.api.deleteDraft(j.draftId)).catch(() => {}); } catch { /* best effort */ }
    }
    if (j.state !== 'published') this.releaseBytes(j); // a published job's bytes went when it published
    this.removed.add(j); // a running step stops at its next check and deletes its own draft
    this.all = this.all.filter((x) => x.id !== id);
    this.grants.delete(id);
    this.prepared.delete(id);
    this.save().catch(() => {});
  }

  /** Simulates / handles process death in tests and on sign-out: nothing more is written. */
  stop(): void {
    this.stopped = true;
    this.timer?.();
    this.timer = null;
  }

  // ---------------- internals ----------------
  private mine(): Job<Item, Meta>[] {
    return this.all.filter((j) => j.userId === this.d.userId);
  }
  /** Free a job's saved bytes; never lets a failure touch the queue. */
  private releaseBytes(job: Job<Item, Meta>): void {
    try { void Promise.resolve(this.d.store?.release({ ...job })).catch(() => {}); } catch { /* never break the queue */ }
  }
  private find(id: string): Job<Item, Meta> | undefined {
    return this.mine().find((j) => j.id === id);
  }
  private emit(): void {
    this.listeners.forEach((f) => f());
  }
  private async save(): Promise<void> {
    if (this.stopped) throw new Killed();
    const kv: KV = this.d.kv;
    await kv.setItem(this.d.storageKey, JSON.stringify(this.all));
    if (this.stopped) throw new Killed();
    this.emit();
  }

  /** Throws when the job was removed, so a running step never goes on to sign, send or publish it. */
  private alive(job: Job<Item, Meta>): void {
    if (this.stopped) throw new Killed();
    if (this.removed.has(job)) throw new Cancelled();
  }

  private due(): Job<Item, Meta> | undefined {
    const now = this.now();
    return this.mine().find((j) =>
      j.state === 'draft' || j.state === 'uploading' || j.state === 'finalizing' ||
      (j.state === 'failed-retryable' && (j.nextAttemptAt ?? 0) <= now));
  }

  private async runLoop(): Promise<void> {
    try {
      do {
        this.again = false;
        let job: Job<Item, Meta> | undefined;
        while (!this.stopped && (job = this.due())) await this.runJob(job);
      } while (this.again && !this.stopped);
    } catch (e) {
      if (!(e instanceof Killed)) throw e;
      return;
    }
    this.schedule();
  }

  private schedule(): void {
    this.timer?.();
    this.timer = null;
    if (this.stopped) return;
    const waits = this.mine().filter((j) => j.state === 'failed-retryable').map((j) => (j.nextAttemptAt ?? 0) - this.now());
    if (!waits.length) return;
    this.timer = this.setTimer(() => { this.timer = null; this.kick(); }, Math.max(0, Math.min(...waits)));
  }

  /** The classifier's answer, with the code checked: a short code or UNKNOWN, never a message or a uri. */
  private classify(e: unknown): Classified {
    if (e instanceof UploadError) return { code: e.code, retryable: false };
    let r: Classified;
    try { r = (this.d.classify ?? defaultClassify)(e); } catch { r = defaultClassify(e); }
    return { code: typeof r?.code === 'string' && CODE.test(r.code) ? r.code : 'UNKNOWN', retryable: r?.retryable === true };
  }

  private async runJob(job: Job<Item, Meta>): Promise<void> {
    if (job.state === 'failed-retryable') {
      job.state = job.resumeAt ?? 'draft';
      job.resumeAt = undefined;
      await this.save();
    }
    try {
      while (job.state === 'draft' || job.state === 'uploading' || job.state === 'finalizing') {
        this.alive(job);
        if (job.state === 'draft') await this.stepDraft(job);
        else if (job.state === 'uploading') await this.stepUpload(job);
        else await this.stepFinalize(job);
      }
    } catch (raw) {
      if (raw instanceof Killed) throw raw;
      if (this.stopped) throw new Killed();
      if (this.removed.has(job) || raw instanceof Cancelled) {
        await this.dropDraft(job); // removed mid-step: the unpublished draft goes (createDraft is repeated if its id is unknown)
        return;
      }
      const c = this.classify(raw);
      const at = job.state as ActiveState;
      job.attempts += 1;
      job.errorCode = c.code;
      if (c.retryable) {
        job.state = 'failed-retryable';
        job.resumeAt = at;
        job.nextAttemptAt = this.now() + backoffMs(job.attempts);
      } else {
        job.state = 'failed';
        job.resumeAt = at;
        this.report(c.code, this.step, job.id, raw);
      }
      await this.save();
    }
  }

  /**
   * One code-only report when a job fails for good. It holds the code, the step and the job id; `error` is the thrown value
   * itself, for the app to classify (the app sends only its type and code). Fire and forget: a hook that throws or rejects
   * never changes the job.
   */
  private report(code: string, step: Step, jobId: string, error: unknown): void {
    const hook = this.d.onFailure;
    if (!hook) return;
    const f: Failure = { code, step, jobId, error };
    try { void Promise.resolve(hook(f)).catch(() => {}); } catch { /* never let reporting break the queue */ }
  }

  private async stepDraft(job: Job<Item, Meta>): Promise<void> {
    this.step = 'create';
    const draftId = await this.d.api.createDraft(this.draftInput(job));
    if (this.stopped) throw new Killed();
    job.draftId = draftId;
    this.alive(job);
    job.state = 'uploading';
    await this.save();
  }

  /** Prepare every item of a job once; a failed run is forgotten so a retry starts fresh. */
  private prepareJob(job: Job<Item, Meta>): Promise<Prepared[]> {
    const hit = this.prepared.get(job.id);
    if (hit) return hit;
    const p = (async () => {
      const out: Prepared[] = [];
      for (const item of job.items) out.push(await this.d.prepare(item));
      return out;
    })();
    this.prepared.set(job.id, p);
    p.catch(() => { if (this.prepared.get(job.id) === p) this.prepared.delete(job.id); });
    return p;
  }

  /** Start preparing the next job while this one sends (the phone's work overlaps the network). */
  private prepareAhead(current: Job<Item, Meta>): void {
    const next = this.mine().find((j) => j.id !== current.id && j.state === 'draft' && !this.prepared.has(j.id));
    if (next) this.prepareJob(next).catch(() => {});
  }

  private grantFor(job: Job<Item, Meta>): UploadGrant | null {
    const g = this.grants.get(job.id);
    return g && g.expiresAt - GRANT_MARGIN_MS > this.now() ? g.grant : null;
  }

  /** Throw away the unpublished draft and start again under a new clientId. */
  private async restart(job: Job<Item, Meta>): Promise<void> {
    this.step = 'restart';
    if (job.restarts >= this.maxRestarts) throw new UploadError('TOO_MANY_RESTARTS');
    const old = job.draftId;
    if (old) await Promise.resolve().then(() => this.d.api.deleteDraft(old)).catch(() => {});
    this.alive(job);
    job.restarts += 1;
    job.clientId = this.newId();
    job.draftId = undefined;
    job.mediaIds = undefined;
    job.signing = undefined;
    job.publishing = undefined;
    job.progress = { done: 0, total: job.items.length };
    job.state = 'draft';
    this.grants.delete(job.id);
    await this.save();
  }

  private async stepUpload(job: Job<Item, Meta>): Promise<void> {
    let grant = this.grantFor(job);
    if (!grant && (job.signing || job.mediaIds)) return this.restart(job);

    this.step = 'prepare';
    const prepared = await this.prepareJob(job);
    this.alive(job);
    this.prepareAhead(job);
    if (!grant) {
      job.signing = true;
      await this.save();
      this.step = 'sign';
      const got: unknown = await this.d.api.sign(job.draftId!, prepared.map((p) => p.spec));
      this.alive(job);
      // The server's answer is checked before it is trusted: a bad one starts over (bounded by maxRestarts).
      if (!grantOk(got, job.items.length)) return this.restart(job);
      grant = got;
      this.grants.set(job.id, { grant, expiresAt: this.now() + grant.expires_in * 1000 });
      job.mediaIds = [...grant.items].sort((a, b) => a.item_index - b.item_index).map((i) => i.media_id);
      job.progress = { done: 0, total: job.items.length };
      await this.save();
      this.alive(job);
    }
    // Up to `concurrency` items in flight, each sending its display and thumbnail together.
    // Progress counts only items sent in order, so a resume never skips one.
    this.step = 'send';
    const order = [...grant.items].sort((a, b) => a.item_index - b.item_index).filter((g) => g.item_index >= job.progress.done);
    const finished = new Set<number>();
    let next = 0;
    let failure: unknown = null;
    const send = async (g: UploadGrant['items'][number]) => {
      const p = prepared[g.item_index]!;
      const put = async (url: string, plain: Uint8Array) => this.d.api.putObject(url, await this.encrypt(plain, g.dek), g.required_headers);
      await Promise.all([put(g.display_put_url, p.display), put(g.thumb_put_url, p.thumb)]);
      this.alive(job);
      finished.add(g.item_index);
      let done = job.progress.done;
      while (finished.has(done)) done += 1;
      job.progress = { done, total: job.items.length };
      this.emit();
    };
    const worker = async () => {
      while (failure === null && next < order.length) {
        const g = order[next++]!;
        try {
          this.alive(job);
          if (!this.grantFor(job)) throw new Expired(); // the links ran out mid-send: never use dead ones
          await send(g);
        } catch (e) { failure ??= e; }
      }
    };
    await Promise.all(Array.from({ length: this.concurrency }, worker));
    if (failure instanceof Expired) return this.restart(job);
    if (failure !== null) throw failure;
    this.alive(job);
    job.state = 'finalizing';
    await this.save();
  }

  private async stepFinalize(job: Job<Item, Meta>): Promise<void> {
    // A job that never saved one media id per item must not publish a short set: start over.
    if (!job.publishing && (job.mediaIds?.length ?? 0) !== job.items.length) return this.restart(job);
    const ids = job.mediaIds ?? [];
    // True when no publish was ever sent for this draft, so a "not ready" answer is a clean refusal and not an ambiguous one.
    const firstPublish = !job.publishing;
    this.step = 'finalize';
    // Once publish may have been sent, the result may exist: never finalize again, never start over, only retry publish.
    if (!job.publishing) {
      const res = await this.d.api.finalize(ids);
      this.alive(job);
      // Rows already finalized in an earlier run are not pending, so finalize skips them.
      if (res.some((r) => !r.ok)) return this.restart(job);
      job.publishing = true;
      await this.save();
    }
    this.alive(job);
    this.step = 'publish';
    try {
      await this.d.api.publish(job.draftId!);
    } catch (e) {
      // Media not ready (e.g. a row from a run that died mid-sign): start over cleanly. Never once publish was sent.
      if (this.notReady(e) && firstPublish) return this.restart(job);
      throw e;
    }
    if (this.stopped) throw new Killed();
    job.state = 'published';
    job.errorCode = undefined;
    job.publishing = undefined;
    this.prepared.delete(job.id);
    this.grants.delete(job.id);
    await this.save();
    this.releaseBytes(job);
    try { this.d.onPublished?.({ ...job }); } catch { /* the app's hook never breaks the queue */ }
  }

  private notReady(e: unknown): boolean {
    try { return this.d.notReady?.(e) === true; } catch { return false; }
  }
}
