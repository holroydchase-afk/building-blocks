// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A queued item -> cleaned bytes plus a spec, using the real pipeline, with everything platform-specific injected.
//
// Video: the cleaned MP4 is `display` and a JPEG poster is `thumb`. The length is checked before anything is read
// (VIDEO_TOO_LONG); the file is cleaned and verified (cleanVideo.ts) and fails closed with UNREADABLE if it can't be
// read. The poster is a frame at 1 s (the first frame for clips under 1 s), re-encoded through the image thumb steps so
// it carries no Exif. If no frame can be made (web, a codec the device can't decode), the placeholder the caller
// injects is cleaned and used and the video still sends; nothing about the file is logged or put in a thrown value.
// The library ships no placeholder bytes: `placeholderPoster` is required.
// Type-only, written as an import type so the platform layer's no-deep-import rule (PL-1) is not tripped: the shapes are
// the platform's own (spec/uploadStoreTypes), reused rather than copied (CL-82 allows exactly this path).
type QueuedItem = import('../platform/uploadStoreTypes').QueuedItem;
type Prepared = import('../platform/uploadStoreTypes').Prepared;
import { cleanImage, verifyClean } from './clean';
import { MediaError, guarded } from './errors';
import { buildMediaSpec, checkVideo, processImage, processPoster, processVideo, verifiedStripped, type MediaSpec, type Manipulator } from './pipeline';
import type { MediaPolicy } from './policy';

/** A queued item the media layer can prepare. Anything else on the item (a caption, a name, an id) is never read. */
export interface MediaQueueItem extends QueuedItem {
  kind: 'image' | 'video';
  width?: number | undefined;
  height?: number | undefined;
  durationMs?: number | null | undefined;
  /** ISO instant the item was taken; carried by the caller, not read here. */
  takenAt?: string | undefined;
}

export interface PrepareDeps {
  readBytes: (uri: string) => Promise<Uint8Array>;
  manipulator: Manipulator;
  /** A local JPEG of the frame at `atMs`, or null. */
  makePoster: (videoUri: string, atMs: number) => Promise<string | null>;
  /** Bytes of a plain poster used when no frame can be made. Required: the library ships none. */
  placeholderPoster: () => Promise<Uint8Array>;
  /** Plain byte count -> stored byte count for the spec (default identity). */
  sizeOf?: (plainBytes: number) => number;
  /** Defaults to MEDIA_POLICY. */
  policy?: MediaPolicy;
}

/** About 1 s in, past a fade from black; the first frame for shorter clips. */
const POSTER_AT_MS = 1000;

/** The poster, and its shape (only used when the picker gave no video size; the spec wants 1 or more). */
async function poster(item: MediaQueueItem, deps: PrepareDeps): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const atMs = (item.durationMs ?? 0) < POSTER_AT_MS ? 0 : POSTER_AT_MS;
  try {
    const frame = await deps.makePoster(item.uri, atMs);
    if (frame) {
      const p = await processPoster(frame, deps);
      return { bytes: p.bytes, width: p.width, height: p.height };
    }
  } catch (e) {
    if (e instanceof MediaError && e.code === 'UNSUPPORTED_POLICY') throw e;
    // No frame (or it wouldn't re-encode): fall through to the placeholder; nothing is logged.
  }
  const bytes = cleanImage(await guarded(() => deps.placeholderPoster()), deps.policy);
  verifyClean(bytes, deps.policy);
  return { bytes, width: 16, height: 9 };
}

export function prepareItem<Item extends MediaQueueItem>(item: Item, deps: PrepareDeps): Promise<Prepared & { spec: MediaSpec }> {
  const sizeOf = deps.sizeOf ?? ((n: number) => n);
  return guarded(async () => {
    if (item.kind === 'video') {
      checkVideo({ durationMs: item.durationMs ?? null });
      const v = await processVideo({ uri: item.uri, durationMs: item.durationMs }, deps);
      const p = await poster(item, deps);
      return {
        display: v.bytes,
        thumb: p.bytes,
        spec: {
          kind: 'video', mime_type: v.mime_type, width: item.width || p.width, height: item.height || p.height, duration_ms: v.duration_ms,
          byte_size: sizeOf(v.bytes.length), thumb_byte_size: sizeOf(p.bytes.length), exif_stripped: verifiedStripped(),
        },
      };
    }
    const p = await processImage({ uri: item.uri }, deps);
    return { spec: buildMediaSpec(p, { sizeOf }), display: p.display.bytes, thumb: p.thumb.bytes };
  });
}
