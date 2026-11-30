// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Viewing media: ask the media source for a short-lived grant (URLs plus a key per item), fetch ciphertext, decrypt in
// memory, hand back a data: URI. Decrypted bytes never touch disk except an explicit save by the app.
// With `disk`, the ciphertext is also kept on the phone and its key in a keychain-backed store, so an item seen before opens
// instantly and offline. prune() follows the list the app shows; clearDisk() runs at sign-out.
// A video is decrypted into a short-lived file for the player (videoUri), never kept as ciphertext either (too big for the
// store); releaseVideo() deletes it when the player closes.
import { toBase64, type KV } from '../platform';
import { decryptMediaAsync } from '../crypto';
import type { KeptStore } from './keptStore';

const MARGIN_MS = 60_000;

/** One item the grant opens: where its ciphertext is, and the key (base64) that opens it. */
export interface ViewGrantItem { id: string; mime_type: string; thumb_url: string; display_url: string; dek: string }
export interface ViewGrant { expires_in: number; items: ViewGrantItem[] }

/** What the app supplies: the only network this layer does is through these two calls. */
export interface MediaSource {
  /** A grant for everything on one parent (an album, a message...). Throws when the caller may not view it. */
  signView(parentId: string): Promise<ViewGrant>;
  getObject(url: string): Promise<Uint8Array>;
}

export interface DiskOptions {
  store: KeptStore;
  /** Keychain-backed (createSecureSessionStorage). Never the plain app storage. */
  keys: KV;
  userId: string;
  /** Kept files, oldest dropped first. */
  maxFiles?: number;
  /** Start of the key store's name, `<keyPrefix>.<userId>`. Default `bb.mediaKeys.v1`; an app passes its old name to keep keys it already stored. */
  keyPrefix?: string;
}
type KeyEntry = { dek: string; mime: string; at: number };

/** Where a decrypted video is put for the player (createFileFolder on the phone, createBlobUrls on the web). Returns the uri to play. */
export interface VideoFiles {
  write(name: string, bytes: Uint8Array): Promise<string>;
  remove?(name: string): Promise<void>;
  clear?(): Promise<void>;
}

export class MediaCache {
  private grants = new Map<string, { at: Promise<ViewGrant>; expiresAt: number }>();
  private uris = new Map<string, Promise<string>>();
  private readonly now: () => number;
  private readonly max: number;
  private readonly disk: DiskOptions | null;
  private readonly videoFiles: VideoFiles | null;
  /** One shared download per video. `waiters`: callers still wanting it; a caller with a signal leaves when it
   *  aborts, and only when nobody is left (and it isn't finished) is the download itself stopped . */
  private videos = new Map<string, VideoJob>();
  private keyMap: Promise<Record<string, KeyEntry>> | null = null;
  /** Disk writes run one after another; flush() waits for them. */
  private chain: Promise<void> = Promise.resolve();

  private readonly notFound: () => Error;

  constructor(private api: MediaSource, o: { now?: () => number; maxEntries?: number; disk?: DiskOptions | null; videoFiles?: VideoFiles | null; notFound?: () => Error } = {}) {
    this.notFound = o.notFound ?? (() => Object.assign(new Error('not found'), { code: 'P0002' }));
    this.now = o.now ?? Date.now;
    this.max = o.maxEntries ?? 60;
    this.disk = o.disk ?? null;
    this.videoFiles = o.videoFiles ?? null;
  }

  private get keysName(): string {
    return `${this.disk!.keyPrefix ?? 'bb.mediaKeys.v1'}.${this.disk!.userId}`;
  }

  private keys(): Promise<Record<string, KeyEntry>> {
    this.keyMap ??= this.disk!.keys.getItem(this.keysName)
      .then((raw) => {
        const v: unknown = raw ? JSON.parse(raw) : {};
        return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, KeyEntry>) : {}; // wrong shape starts fresh
      })
      .catch(() => ({}));
    return this.keyMap;
  }

  private queue(fn: () => Promise<void>): void {
    this.chain = this.chain.then(fn).catch(() => {});
  }

  /** Wait for kept-file writes (tests, sign-out). */
  async flush(): Promise<void> {
    let seen: Promise<void>;
    do {
      seen = this.chain;
      await seen;
    } while (seen !== this.chain); // a task may queue another (persistKeys)
  }

  private async fromDisk(name: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
    if (!this.disk) return null;
    try {
      const k = (await this.keys())[name];
      if (!k) return null;
      const cipher = await this.disk.store.read(name);
      if (!cipher) return null;
      return { bytes: await decryptMediaAsync(cipher, k.dek), mime: k.mime };
    } catch {
      return null; // damaged or stale: fetch it again
    }
  }

  private keep(name: string, cipher: Uint8Array, dek: string, mime: string, gen: number): void {
    const d = this.disk;
    if (!d || gen !== this.gen) return;
    this.queue(async () => {
      if (gen !== this.gen) return;
      const map = await this.keys();
      await d.store.write(name, cipher);
      map[name] = { dek, mime, at: this.now() };
      const names = Object.keys(map).sort((a, b) => map[a]!.at - map[b]!.at);
      for (const old of names.slice(0, Math.max(0, names.length - (d.maxFiles ?? 400)))) {
        delete map[old];
        await d.store.remove(old);
      }
      this.persistKeys(); // queued behind any keeps already waiting, so one write covers them all
    });
  }

  /** Bumped at sign-out: work that began before it must not keep anything afterwards. */
  private gen = 0;
  private persistPending = false;
  /** One keychain-store write for a burst of kept files (a scroll keeps many at once). */
  private persistKeys(): void {
    const d = this.disk;
    if (!d || this.persistPending) return;
    this.persistPending = true;
    this.queue(async () => {
      this.persistPending = false;
      await d.keys.setItem(this.keysName, JSON.stringify(await this.keys()));
    });
  }

  /** Keep only files for items still wanted (deleted ones and lost access go). */
  prune(keepMediaIds: Set<string>): Promise<void> {
    const d = this.disk;
    if (!d) return Promise.resolve();
    this.queue(async () => {
      const map = await this.keys();
      for (const name of new Set([...Object.keys(map), ...(await d.store.list())])) {
        if (keepMediaIds.has(name.split('.')[0]!)) continue;
        delete map[name];
        await d.store.remove(name);
      }
      await d.keys.setItem(this.keysName, JSON.stringify(map));
    });
    return this.flush();
  }

  /** Sign-out: every kept file and key goes. */
  clearDisk(): Promise<void> {
    this.gen++;
    this.grants.clear();
    this.uris.clear();
    const videosGone = this.clearVideos();
    const d = this.disk;
    if (!d) return videosGone;
    this.queue(async () => {
      await videosGone;
      await d.store.clear();
      await d.keys.removeItem(this.keysName);
      this.keyMap = Promise.resolve({});
    });
    return this.flush();
  }

  private grant(parentId: string): Promise<ViewGrant> {
    const g = this.grants.get(parentId);
    if (g && g.expiresAt > this.now()) return g.at;
    const started = this.now();
    const at = this.api.signView(parentId);
    this.grants.set(parentId, { at, expiresAt: started + 10 * 60 * 1000 - MARGIN_MS });
    at.then((v) => this.grants.set(parentId, { at, expiresAt: started + v.expires_in * 1000 - MARGIN_MS }))
      .catch(() => this.grants.delete(parentId));
    return at;
  }

  private async item(parentId: string, mediaId: string): Promise<ViewGrantItem> {
    const g = await this.grant(parentId);
    const it = g.items.find((i) => i.id === mediaId);
    if (!it) throw this.notFound();
    return it;
  }

  private async plain(parentId: string, mediaId: string, which: 'thumb' | 'display'): Promise<{ bytes: Uint8Array; mime: string }> {
    const name = `${mediaId}.${which}`;
    const gen = this.gen;
    const kept = await this.fromDisk(name);
    if (kept) return kept;
    const it = await this.item(parentId, mediaId);
    const cipher = await this.api.getObject(which === 'thumb' ? it.thumb_url : it.display_url);
    const mime = which === 'thumb' ? 'image/jpeg' : safeMime(it.mime_type);
    const bytes = await decryptMediaAsync(cipher, it.dek);
    this.keep(name, cipher, it.dek, mime, gen);
    return { bytes, mime };
  }

  uri(parentId: string, mediaId: string, which: 'thumb' | 'display'): Promise<string> {
    const key = `${mediaId}:${which}`;
    const hit = this.uris.get(key);
    if (hit) return hit;
    const p = this.plain(parentId, mediaId, which).then(({ bytes, mime }) => `data:${mime};base64,${toBase64(bytes)}`);
    p.catch(() => this.uris.delete(key));
    if (this.max > 0) {
      this.uris.set(key, p);
      while (this.uris.size > this.max) this.uris.delete(this.uris.keys().next().value!);
    }
    return p;
  }

  /** Plaintext display bytes, for a save action. */
  bytes(parentId: string, mediaId: string): Promise<{ bytes: Uint8Array; mime: string }> {
    return this.plain(parentId, mediaId, 'display');
  }

  /**
   * A local uri the player can open: the video decrypted into `<media_id>.mp4` (the player wants .mp4,
   * even for an iPhone .mov, which is the same format). Without videoFiles (tests), a data: URI.
   */
  videoUri(parentId: string, mediaId: string, opts: { signal?: AbortSignal } = {}): Promise<string> {
    const { signal } = opts;
    // A video the caller no longer wants stops; nothing is written and the failure is never kept.
    if (signal?.aborted) return Promise.reject(abortError());
    const job = this.videos.get(mediaId) ?? this.startVideo(parentId, mediaId);
    job.waiters++;
    if (!signal) return job.p;
    return new Promise<string>((resolve, reject) => {
      const onAbort = () => {
        reject(abortError());
        job.waiters--;
        // a finished file stays known until releaseVideo deletes it; an unfinished one with nobody left
        // waiting is stopped (and anything it writes is deleted).
        if (!job.settled && job.waiters <= 0) {
          job.stop.abort();
          if (this.videos.get(mediaId) === job) this.videos.delete(mediaId);
        }
      };
      signal.addEventListener('abort', onAbort, { once: true });
      job.p.then(
        (v) => { signal.removeEventListener('abort', onAbort); resolve(v); },
        (e: unknown) => { signal.removeEventListener('abort', onAbort); reject(e); },
      );
    });
  }

  private startVideo(parentId: string, mediaId: string): VideoJob {
    const stop = new AbortController();
    const stopIfAborted = () => { if (stop.signal.aborted) throw abortError(); };
    const name = `${mediaId}.mp4`;
    const job: VideoJob = { stop, waiters: 0, settled: false, p: Promise.resolve('') };
    job.p = (async () => {
      const it = await this.item(parentId, mediaId);
      stopIfAborted();
      const cipher = await this.api.getObject(it.display_url);
      stopIfAborted();
      const bytes = await decryptMediaAsync(cipher, it.dek);
      stopIfAborted();
      if (!this.videoFiles) return `data:video/mp4;base64,${toBase64(bytes)}`;
      let uri: string;
      try {
        uri = await this.videoFiles.write(name, bytes);
      } catch (e) {
        if (this.isCurrent(mediaId, job)) await this.videoFiles.remove?.(name).catch(() => {}); // a half-written file never stays
        throw e;
      }
      if (stop.signal.aborted) {
        // stopped while the file was being written: it never stays on the phone.
        // Unless a newer download of the same video has taken the name over: its file is the player's now.
        if (this.isCurrent(mediaId, job)) await this.videoFiles.remove?.(name).catch(() => {});
        throw abortError();
      }
      return uri;
    })();
    job.p.then(() => { job.settled = true; }, () => {
      job.settled = true;
      if (this.videos.get(mediaId) === job) this.videos.delete(mediaId);
    });
    this.videos.set(mediaId, job);
    return job;
  }

  /** True when no newer download has taken over this video's file name. */
  private isCurrent(mediaId: string, job: VideoJob): boolean {
    const cur = this.videos.get(mediaId);
    return !cur || cur === job;
  }

  /** The player closed: delete the decrypted file. */
  releaseVideo(mediaId: string): void {
    const job = this.videos.get(mediaId);
    if (!job) return;
    const p = job.p;
    this.videos.delete(mediaId);
    const files = this.videoFiles;
    // After the write finishes, so a file still being written is deleted too.
    p.then(() => files?.remove?.(`${mediaId}.mp4`)).catch(() => {});
  }

  /** Every decrypted video file goes (sign-out, start-up). */
  clearVideos(): Promise<void> {
    for (const job of this.videos.values()) if (!job.settled) job.stop.abort(); // a download in flight must not write after this
    this.videos.clear();
    return this.videoFiles?.clear?.().catch(() => {}) ?? Promise.resolve();
  }

  /** Warm the next items. */
  prefetch(parentId: string, mediaIds: string[]): void {
    for (const m of mediaIds) this.uri(parentId, m, 'display').catch(() => {});
  }
}

/** The type in a grant is only trusted when it is an image or a video; anything else is opaque bytes. */
function safeMime(m: string): string {
  return /^(image|video)\/[A-Za-z0-9.+-]{1,60}$/.test(m) ? m : 'application/octet-stream';
}

interface VideoJob { p: Promise<string>; stop: AbortController; waiters: number; settled: boolean }

function abortError(): Error {
  const e = new Error('The video download was stopped.');
  e.name = 'AbortError';
  return e;
}
