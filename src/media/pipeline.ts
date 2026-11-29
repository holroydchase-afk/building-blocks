// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// On-device media pipeline. Pure logic; the native image work is behind the Manipulator interface
// (an Expo adapter on device and web, a mock in unit tests).
//
// Privacy: every image is decoded and re-encoded as a fresh JPEG at the media policy's size and
// quality. The encoder may still write a small Exif block (iOS UIImage.jpegData writes ColorSpace
// and pixel size), so every output then goes through cleanImage (clean.ts), which keeps only what
// the policy keeps (by default the ICC colour profile), and verifyClean, which fails closed with
// META_<GROUP> if a stripped group survived. So `exif_stripped: true` is a verified claim.
// Orientation: the decoder applies the EXIF rotation on load, so the re-encoded pixels
// are already upright and no orientation tag is needed.
// A dependency that throws (file reader, encoder) is reported as MediaError('UNREADABLE'): its own text can hold a uri.
import { MediaError, guarded } from './errors';
import { cleanImage, verifyClean } from './clean';
import { cleanVideo, verifyVideoClean, videoMimeType } from './cleanVideo';
import { MEDIA_POLICY, assertPolicy, type MediaPolicy } from './policy';

/** What `prepareItem` puts in a spec: JSON-safe, snake_case so an app can pass it on unchanged. */
export interface MediaSpec {
  kind: 'image' | 'video';
  mime_type: string;
  width: number;
  height: number;
  duration_ms: number | null;
  byte_size: number;
  thumb_byte_size: number;
  /** Branded: only `buildMediaSpec` and `prepareItem` (after verification) can make one, so a hand-written `true` is a type error. */
  exif_stripped: VerifiedStripped;
}

/** `true` that only this layer mints, after a verified clean. */
export type VerifiedStripped = true & { readonly __verifiedStripped: 'exif-stripped' };
/** Mints the brand. Internal: call it only right after verifyClean / verifyVideoClean passed. */
export const verifiedStripped = (): VerifiedStripped => true as VerifiedStripped;

const DEFAULT_EDGE = MEDIA_POLICY.compression.long_edge;
/** Default display long edge (from MEDIA_POLICY). */
export const DISPLAY_LONG_EDGE: number = DEFAULT_EDGE === 'original' ? Number.POSITIVE_INFINITY : DEFAULT_EDGE;
export const DISPLAY_QUALITY = MEDIA_POLICY.compression.quality;
export const THUMB_LONG_EDGE = 480;
/** Small JPEGs carry more bytes per pixel than big ones; the guess is padded so it only skips steps that surely miss. */
const THUMB_GUESS_MARGIN = 1.5;
export const THUMB_TARGET_BYTES = MEDIA_POLICY.compression.thumb_target_bytes;
/** Hard cap for "about 40 KB". */
export const THUMB_MAX_BYTES = MEDIA_POLICY.compression.thumb_max_bytes;
export const VIDEO_MAX_MS = 60_000;

export interface LoadedImage { width: number; height: number; handle: unknown }
export interface Manipulator {
  /** Decode, applying EXIF orientation. width/height are the upright dimensions. */
  load(uri: string): Promise<LoadedImage>;
  /** Resize and encode as JPEG at quality 0..1. */
  render(img: LoadedImage, size: { width: number; height: number }, quality: number): Promise<{ uri: string; width: number; height: number }>;
  /** Optional: let go of what `load` made (a native image ref). Called once, on success and on error; a failure here is ignored. */
  release?(img: LoadedImage): void | Promise<void>;
}
export interface Encoded { uri: string; width: number; height: number; bytes: Uint8Array }
export interface ProcessedImage { kind: 'image'; mime_type: 'image/jpeg'; display: Encoded; thumb: Encoded }
export interface PipelineDeps {
  manipulator: Manipulator;
  readBytes: (uri: string) => Promise<Uint8Array>;
  /** Defaults to MEDIA_POLICY. Tests, or an app that ships its own frozen object at build time, pass one; the library reads none from anywhere else. */
  policy?: MediaPolicy;
}

/** Refuses a decoder size that is zero, negative or not finite, before any render is asked for. */
export function checkedSize(img: { width: number; height: number }): void {
  const ok = (n: number) => Number.isFinite(n) && n >= 1;
  if (!ok(img.width) || !ok(img.height)) throw new MediaError('UNREADABLE');
}

/** An unsafe or malformed policy (PS-R7), compression off, or a format other than JPEG ("clean the original" is not built): refused before any file is read. */
function assertSupported(policy: MediaPolicy): void {
  assertPolicy(policy);
  const c = policy.compression;
  if (!c.enabled || c.format !== 'jpeg') throw new MediaError('UNSUPPORTED_POLICY');
}

export function fitLongEdge(w: number, h: number, max: number): { width: number; height: number } {
  const long = Math.max(w, h);
  if (long <= max) return { width: w, height: h };
  const s = max / long;
  return w >= h
    ? { width: max, height: Math.max(1, Math.round(h * s)) }
    : { width: Math.max(1, Math.round(w * s)), height: max };
}

/** True if a JPEG has an APP1 Exif or XMP segment, or a PNG has an eXIf chunk. */
export function hasExif(b: Uint8Array): boolean {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const marker = b[i + 1]!;
      if (marker === 0xda || marker === 0xd9) return false; // start of scan: no more metadata
      const len = (b[i + 2]! << 8) | b[i + 3]!;
      if (marker === 0xe1) {
        const sig = String.fromCharCode(...b.subarray(i + 4, i + 4 + 4));
        if (sig === 'Exif' || sig === 'http') return true; // Exif or XMP ("http://ns.adobe.com/xap/")
      }
      i += 2 + len;
    }
    return false;
  }
  // PNG: look for an eXIf chunk name.
  for (let i = 8; i + 4 <= b.length; i++) {
    if (b[i] === 0x65 && b[i + 1] === 0x58 && b[i + 2] === 0x49 && b[i + 3] === 0x66) return true;
  }
  return false;
}

async function encode(deps: PipelineDeps, policy: MediaPolicy, img: LoadedImage, size: { width: number; height: number }, q: number): Promise<Encoded> {
  const out = await deps.manipulator.render(img, size, q);
  const bytes = cleanImage(await deps.readBytes(out.uri), policy);
  verifyClean(bytes, policy);
  return { uri: out.uri, width: out.width, height: out.height, bytes };
}

/** Lets go of a loaded image through the manipulator's optional hook. Never throws: its text could hold a uri. */
async function releaseImage(deps: PipelineDeps, img: LoadedImage): Promise<void> {
  try {
    await deps.manipulator.release?.(img);
  } catch {
    /* nothing to do, and nothing to say */
  }
}

export async function processImage(src: { uri: string }, deps: PipelineDeps): Promise<ProcessedImage> {
  const policy = deps.policy ?? MEDIA_POLICY;
  assertSupported(policy);
  return guarded(async () => {
    const c = policy.compression;
    const img = await deps.manipulator.load(src.uri);
    try {
      checkedSize(img);
      const edge = c.long_edge === 'original' ? Math.max(img.width, img.height) : c.long_edge;
      const display = await encode(deps, policy, img, fitLongEdge(img.width, img.height, edge), c.quality);

      // Skip thumb steps the display JPEG already says are too big, so a busy image isn't encoded 7 times.
      const thumb = await encodeThumb(deps, policy, img, display.bytes.length / (display.width * display.height));
      return { kind: 'image', mime_type: 'image/jpeg', display, thumb } as const;
    } finally {
      await releaseImage(deps, img);
    }
  });
}

/**
 * Thumbnail: step quality, then size, down until it's about 40 KB (measured after cleaning). With `bytesPerPixel`
 * (from the display JPEG), steps that surely miss are skipped; without it every step is tried in order.
 */
async function encodeThumb(deps: PipelineDeps, policy: MediaPolicy, img: LoadedImage, bytesPerPixel: number | null): Promise<Encoded> {
  const c = policy.compression;
  const attempts: [number, number][] = [[THUMB_LONG_EDGE, 0.6], [THUMB_LONG_EDGE, 0.45], [400, 0.4], [320, 0.4], [256, 0.35], [200, 0.3]];
  const guess = ([edge, q]: [number, number]) => {
    const s = fitLongEdge(img.width, img.height, edge);
    return bytesPerPixel! * s.width * s.height * (q / c.quality) * THUMB_GUESS_MARGIN;
  };
  const first = bytesPerPixel == null ? 0 : attempts.findIndex((a) => guess(a) <= c.thumb_target_bytes);
  let thumb: Encoded | null = null;
  for (const [edge, q] of attempts.slice(first < 0 ? attempts.length - 1 : first)) {
    thumb = await encode(deps, policy, img, fitLongEdge(img.width, img.height, edge), q);
    if (thumb.bytes.length <= c.thumb_target_bytes) break;
  }
  if (!thumb || thumb.bytes.length > c.thumb_max_bytes) {
    // Last resort: tiny. Never ship a heavy thumbnail on a slow connection.
    thumb = await encode(deps, policy, img, fitLongEdge(img.width, img.height, 160), 0.3);
  }
  if (thumb.bytes.length > c.thumb_max_bytes) throw new MediaError('UNREADABLE'); // refused, never returned over the cap
  return thumb;
}

/**
 * A video's poster frame (a local JPEG the frame grabber wrote) goes through the same thumb steps as an
 * image: decoded and re-encoded by the manipulator, cleaned and verified, about 40 KB, long edge at most 480.
 * Refuses the same unsupported policies as processImage.
 */
export async function processPoster(frameUri: string, deps: PipelineDeps): Promise<Encoded> {
  const policy = deps.policy ?? MEDIA_POLICY;
  assertSupported(policy);
  return guarded(async () => {
    const img = await deps.manipulator.load(frameUri);
    try {
      checkedSize(img);
      return await encodeThumb(deps, policy, img, null);
    } finally {
      await releaseImage(deps, img);
    }
  });
}

export function checkVideo(a: { durationMs: number | null | undefined }): void {
  // null, undefined, NaN, negative and over the limit are all refused (a negative length is not a real one).
  if (a.durationMs == null || !(a.durationMs >= 0 && a.durationMs <= VIDEO_MAX_MS)) {
    throw new MediaError('VIDEO_TOO_LONG');
  }
}

/** The largest video file read into memory (256 MiB). A longer file than that is refused with UNREADABLE before it is cleaned. */
export const MAX_VIDEO_BYTES = 256 * 1024 * 1024;

export interface ProcessedVideo { kind: 'video'; mime_type: 'video/mp4' | 'video/quicktime'; bytes: Uint8Array; duration_ms: number }

/**
 * A picked video, cleaned on the device (cleanVideo.ts: no location, dates or software names; no re-encode)
 * and verified, so `exif_stripped: true` is a verified claim for video too. The length is checked before reading.
 */
export async function processVideo(src: { uri: string; durationMs: number | null | undefined }, deps: Pick<PipelineDeps, 'readBytes'>): Promise<ProcessedVideo> {
  checkVideo({ durationMs: src.durationMs });
  const read = await guarded(() => deps.readBytes(src.uri));
  if (read.length > MAX_VIDEO_BYTES) throw new MediaError('UNREADABLE');
  const bytes = cleanVideo(read, { inPlace: true }); // `read` is ours (just read), so no second copy is made
  verifyVideoClean(bytes);
  return { kind: 'video', mime_type: videoMimeType(bytes), bytes, duration_ms: src.durationMs! };
}

export interface SpecOptions {
  /** Maps a plain byte count to the count stored or sent (for example plain plus the size of an encryption wrapper). Default: identity. */
  sizeOf?: (plainBytes: number) => number;
}

/** The spec for a processed image; `exif_stripped: true` is only ever written after verification (encode verifies every output). */
export function buildMediaSpec(p: ProcessedImage, o: SpecOptions = {}): MediaSpec {
  const sizeOf = o.sizeOf ?? ((n: number) => n);
  return {
    kind: p.kind,
    mime_type: p.mime_type,
    width: p.display.width,
    height: p.display.height,
    duration_ms: null,
    byte_size: sizeOf(p.display.bytes.length),
    thumb_byte_size: sizeOf(p.thumb.bytes.length),
    exif_stripped: verifiedStripped(),
  };
}
