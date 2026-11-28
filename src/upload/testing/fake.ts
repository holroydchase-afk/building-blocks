// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// An in-memory server for the upload queue: it keeps drafts, media rows and published sets, honours the idempotent calls,
// issues grants with keys and put URLs, and lets a test hang, fail or lose the answer of any call (`hook`).
import { randomBytes, toBase64 } from '../../platform';
import type { DraftInput, UploadApi, UploadGrant } from '..';
import type { Prepared } from '..';

export type UploadMethod = 'createDraft' | 'deleteDraft' | 'sign' | 'putObject' | 'finalize' | 'publish';
/** Runs instead of the real call: `real()` does the work, `n` counts calls of that method from 1. Return, throw or hang. */
export type HookFn = (real: () => Promise<unknown>, n: number) => Promise<unknown>;

export interface FakeDraft<Meta = unknown> {
  id: string;
  clientId: string;
  meta: Meta;
  batch?: { id: string; size: number };
  deleted: boolean;
  published: boolean;
  /** Media ids signed for this draft. */
  media: string[];
}

export interface FakeUploadApi extends UploadApi<unknown> {
  drafts(): FakeDraft[];
  published(): FakeDraft[];
  readonly calls: Record<string, number>;
  readonly puts: { url: string; byteLength: number }[];
  /** Replace a method with a hook, or clear it with `undefined`. */
  hook(method: UploadMethod, fn?: HookFn): void;
}

const coded = (code: string, message: string) => Object.assign(new Error(message), { code });

export function createFakeUploadApi(opts: { expiresIn?: number } = {}): FakeUploadApi {
  const expiresIn = opts.expiresIn ?? 3600;
  const list: FakeDraft[] = [];
  const media = new Map<string, { draftId: string; display: string; thumb: string; finalized: boolean }>();
  const have = new Set<string>();
  const calls: Record<string, number> = {};
  const puts: { url: string; byteLength: number }[] = [];
  const hooks = new Map<UploadMethod, HookFn>();
  let seq = 0;

  const run = <T>(m: UploadMethod, real: () => Promise<T>): Promise<T> => {
    const n = (calls[m] ?? 0) + 1;
    calls[m] = n;
    const h = hooks.get(m);
    return h ? (h(real, n) as Promise<T>) : real();
  };
  const copy = (d: FakeDraft): FakeDraft => ({ ...d, media: [...d.media] });
  const ready = (id: string) => { const m = media.get(id); return m !== undefined && have.has(m.display) && have.has(m.thumb); };

  return {
    calls,
    puts,
    drafts: () => list.map(copy),
    published: () => list.filter((d) => d.published).map(copy),
    hook: (method, fn) => { if (fn) hooks.set(method, fn); else hooks.delete(method); },

    createDraft: (input: DraftInput<unknown>) => run('createDraft', async () => {
      const hit = list.find((d) => d.clientId === input.clientId);
      if (hit) return hit.id;
      const d: FakeDraft = { id: `draft-${++seq}`, clientId: input.clientId, meta: input.meta, deleted: false, published: false, media: [], ...(input.batch ? { batch: { ...input.batch } } : {}) };
      list.push(d);
      return d.id;
    }),

    deleteDraft: (id) => run('deleteDraft', async () => {
      const d = list.find((x) => x.id === id);
      if (d) d.deleted = true;
    }),

    sign: (draftId, specs) => run('sign', async (): Promise<UploadGrant> => {
      const d = list.find((x) => x.id === draftId);
      if (!d || d.deleted) throw coded('NOT_FOUND', 'no such draft');
      const items = specs.map((_, i) => {
        const media_id = `media-${++seq}`;
        const display = `https://upload.example/put/${media_id}/display`;
        const thumb = `https://upload.example/put/${media_id}/thumb`;
        media.set(media_id, { draftId, display, thumb, finalized: false });
        d.media.push(media_id);
        return { media_id, item_index: i, dek: toBase64(randomBytes(32)), display_put_url: display, thumb_put_url: thumb, required_headers: { 'x-fake': 'yes' } };
      });
      return { expires_in: expiresIn, items };
    }),

    putObject: (url, bytes) => run('putObject', async () => {
      puts.push({ url, byteLength: bytes.byteLength });
      have.add(url);
    }),

    finalize: (ids) => run('finalize', async () => ids.map((media_id) => {
      const ok = ready(media_id);
      const m = media.get(media_id);
      if (ok && m) m.finalized = true;
      return { media_id, ok };
    })),

    publish: (id) => run('publish', async () => {
      const d = list.find((x) => x.id === id);
      if (!d || d.deleted) throw coded('NOT_FOUND', 'no such draft');
      if (d.published) return;
      if (d.media.some((m) => !media.get(m)?.finalized)) throw coded('NOT_READY', 'media is not ready');
      d.published = true;
    }),
  };
}

/** A prepared item with `n` display bytes, a small thumbnail and a JSON-safe spec. Deterministic. */
export function fakePrepared(n = 64): Prepared {
  const display = new Uint8Array(n);
  for (let i = 0; i < n; i++) display[i] = (i * 7 + 3) % 251;
  return { spec: { kind: 'fake', bytes: n }, display, thumb: new Uint8Array([9, 8, 7, 6]) };
}
