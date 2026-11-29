// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-90 (video flow: duration first, poster fallback, placeholder cleaned), CL-91 (sizeOf, Prepared shape, JSON-safe spec)
// and CL-83 (nothing echoed, nothing logged) for prepareItem. Ported from the seed's video poster tests; the upload queue
// and the cache parts of those tests stay in the product. Written first (red) by qa-tdd, 2026-11-28.
import fs from 'node:fs';
import path from 'node:path';
import * as api from '..';
import { verifyClean } from '../clean';
import { cleanVideo, verifyVideoClean } from '../cleanVideo';
import { MediaError } from '../errors';
import { THUMB_LONG_EDGE, THUMB_MAX_BYTES, hasExif } from '../pipeline';
import { prepareItem, type MediaQueueItem } from '../prepare';
import { APP0_JFIF, APP1_IOS_EXIF, SAMSUNG_TRAILER, contains, imageData, jpeg, movie } from '../testing';
import { phone } from './helpers';

const VIDEO_URI = 'file:///picked/CLIP_0001.mov';
const IMAGE_URI = 'file:///picked/IMG_0001.heic';
const videoItem = (over: Partial<MediaQueueItem> = {}): MediaQueueItem => ({ uri: VIDEO_URI, kind: 'video', width: 1280, height: 720, durationMs: 12_000, ...over });
const imageItem = (over: Partial<MediaQueueItem> = {}): MediaQueueItem => ({ uri: IMAGE_URI, kind: 'image', width: 4032, height: 3024, ...over });

/** The long edge of a JPEG, read from its SOF segment. */
function jpegSize(b: Uint8Array): { width: number; height: number } {
  let i = 2;
  while (i + 9 < b.length && b[i] === 0xff) {
    const m = b[i + 1]!;
    const len = (b[i + 2]! << 8) | b[i + 3]!;
    if (m === 0xc0 || m === 0xc2) return { height: (b[i + 5]! << 8) | b[i + 6]!, width: (b[i + 7]! << 8) | b[i + 8]! };
    i += 2 + len;
  }
  throw new Error('no SOF');
}

const quiet = () => (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => {}));
afterEach(() => jest.restoreAllMocks());

describe('CL-90 prepareItem for a video', () => {
  it('CL-90 returns the cleaned MP4 as display and a poster JPEG as thumb', async () => {
    const p = phone();
    const src = movie({ trailer: SAMSUNG_TRAILER });
    p.files.set(VIDEO_URI, src);
    const out = await prepareItem(videoItem(), p.deps);
    expect(out.display).toEqual(cleanVideo(src));
    expect(() => verifyVideoClean(out.display)).not.toThrow();
    expect(contains(out.display, '+35.6895')).toBe(false);
    expect([out.thumb[0], out.thumb[1]]).toEqual([0xff, 0xd8]);
    expect(p.makePoster).toHaveBeenCalledWith(VIDEO_URI, 1000);
  });

  it('CL-90 a clip shorter than 1 s uses its first frame; exactly 1 s uses the frame at 1 s', async () => {
    const p = phone();
    p.files.set(VIDEO_URI, movie());
    await prepareItem(videoItem({ durationMs: 600 }), p.deps);
    expect(p.makePoster).toHaveBeenLastCalledWith(VIDEO_URI, 0);
    await prepareItem(videoItem({ durationMs: 1000 }), p.deps);
    expect(p.makePoster).toHaveBeenLastCalledWith(VIDEO_URI, 1000);
    await prepareItem(videoItem({ durationMs: 999 }), p.deps);
    expect(p.makePoster).toHaveBeenLastCalledWith(VIDEO_URI, 0);
  });

  it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY, 60_001, 61_000])('CL-90 duration %s: VIDEO_TOO_LONG before anything is read or a poster made', async (d) => {
    const p = phone();
    p.files.set(VIDEO_URI, movie());
    await expect(prepareItem(videoItem({ durationMs: d as number | undefined }), p.deps)).rejects.toMatchObject({ code: 'VIDEO_TOO_LONG' });
    expect(p.readBytes).not.toHaveBeenCalled();
    expect(p.makePoster).not.toHaveBeenCalled();
    expect(p.placeholderPoster).not.toHaveBeenCalled();
  });

  it('CL-90 exactly 60 s and a 0 ms clip are accepted', async () => {
    for (const durationMs of [60_000, 0]) {
      const p = phone();
      p.files.set(VIDEO_URI, movie());
      await expect(prepareItem(videoItem({ durationMs }), p.deps)).resolves.toBeDefined();
    }
  });

  it('CL-90 a file the cleaner cannot read still fails closed with UNREADABLE (never sent as it is)', async () => {
    const p = phone();
    p.files.set(VIDEO_URI, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));
    await expect(prepareItem(videoItem(), p.deps)).rejects.toMatchObject({ code: 'UNREADABLE' });
    expect(p.makePoster).not.toHaveBeenCalled();
  });
});

describe('CL-90 the poster', () => {
  it('CL-90 is a JPEG with no Exif, XMP or maker note, at most 48 KB, long edge at most the thumbnail edge, and re-encoded by the manipulator', async () => {
    const p = phone({ frame: { width: 1280, height: 720 } });
    p.files.set(VIDEO_URI, movie());
    const { thumb } = await prepareItem(videoItem(), p.deps);
    expect(hasExif(thumb)).toBe(false);
    expect(() => verifyClean(thumb)).not.toThrow();
    expect(thumb.length).toBeLessThanOrEqual(THUMB_MAX_BYTES);
    const s = jpegSize(thumb);
    expect(Math.max(s.width, s.height)).toBeLessThanOrEqual(THUMB_LONG_EDGE);
    expect(p.manipulator.load).toHaveBeenCalled();
  });
});

describe('CL-90 no poster frame: the injected placeholder is used, cleaned and verified', () => {
  it.each(['throws', 'null', 'missing', 'rendererThrows'] as const)('CL-90 when the frame %s, the placeholder poster is used, nothing is logged and nothing is in the result', async (how) => {
    const spies = quiet();
    const p = phone({ poster: how });
    p.files.set(VIDEO_URI, movie());
    const out = await prepareItem(videoItem(), p.deps);
    expect(p.placeholderPoster).toHaveBeenCalled();
    expect(out.thumb).toEqual(p.placeholder);
    expect((out.spec as { thumb_byte_size: number }).thumb_byte_size).toBe(p.placeholder.length);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    expect(JSON.stringify(out.spec)).not.toMatch(/CLIP_0001|file:|grabber/);
  });

  it('CL-90 on a platform with no frame grabber (makePoster gives null, as on the web) prepareItem does not throw', async () => {
    const p = phone({ poster: 'null' });
    p.files.set(VIDEO_URI, movie());
    await expect(prepareItem(videoItem(), p.deps)).resolves.toBeDefined();
  });

  it('CL-90 a placeholder with an Exif block is cleaned before it leaves the phone', async () => {
    const p = phone({ poster: 'throws' });
    p.files.set(VIDEO_URI, movie());
    p.placeholderPoster.mockResolvedValue(jpeg(APP0_JFIF, APP1_IOS_EXIF, imageData(480, 270, 64)));
    const out = await prepareItem(videoItem(), p.deps);
    expect(hasExif(out.thumb)).toBe(false);
    expect(() => verifyClean(out.thumb)).not.toThrow();
  });

  it('CL-90 a placeholder that is not a readable JPEG fails closed with UNREADABLE, and no video bytes are returned', async () => {
    const p = phone({ poster: 'null' });
    p.files.set(VIDEO_URI, movie());
    p.placeholderPoster.mockResolvedValue(new Uint8Array([1, 2, 3]));
    await expect(prepareItem(videoItem(), p.deps)).rejects.toMatchObject({ code: 'UNREADABLE' });
  });

  it('CL-90 the placeholder bytes are injected: the library ships none (no base64 image blob in the source, no default)', () => {
    const sources = fs.readdirSync(path.join(__dirname, '..')).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
    expect(sources.length).toBeGreaterThan(5);
    for (const src of sources) expect(src).not.toMatch(/[A-Za-z0-9+/]{200,}={0,2}/);
    for (const [k, v] of Object.entries(api as Record<string, unknown>)) expect({ k, bytes: typeof v === 'string' && v.length > 200 }).toEqual({ k, bytes: false });
  });

  it('CL-90 placeholderPoster is required: leaving it out is a type error (checked by tsc)', () => {
    const p = phone();
    const { placeholderPoster: _omit, ...rest } = p.deps;
    // @ts-expect-error PrepareDeps.placeholderPoster is required
    const call = () => prepareItem(videoItem(), rest);
    expect(typeof call).toBe('function');
  });
});

describe('CL-91 the spec and the Prepared shape', () => {
  it.each([
    ['iPhone .mov (qt brand)', movie(), 'video/quicktime'],
    ['Android .mp4 (isom brand)', movie({ brand: 'isom', moovFirst: true }), 'video/mp4'],
  ])('CL-91 %s: kind video, mime from the file, duration, the video\'s own size, sizes, exif_stripped', async (_n, src, mime) => {
    const p = phone({ frame: { width: 640, height: 360 } });
    p.files.set(VIDEO_URI, src);
    const out = await prepareItem(videoItem(), p.deps);
    expect(out.spec).toEqual({
      kind: 'video', mime_type: mime, width: 1280, height: 720, duration_ms: 12_000,
      byte_size: out.display.length, thumb_byte_size: out.thumb.length, exif_stripped: true,
    });
  });

  it('CL-91 an image gets kind image, image/jpeg, no duration, and the processed sizes', async () => {
    const p = phone({ frame: { width: 4032, height: 3024 } });
    p.files.set(IMAGE_URI, new Uint8Array([0])); // the manipulator's load only needs the uri to exist
    const out = await prepareItem(imageItem(), p.deps);
    expect(out.spec).toMatchObject({ kind: 'image', mime_type: 'image/jpeg', duration_ms: null, exif_stripped: true, width: 2048, height: 1536 });
    expect(() => verifyClean(out.display)).not.toThrow();
    expect(() => verifyClean(out.thumb)).not.toThrow();
  });

  it('CL-91 sizeOf is used for byte_size and thumb_byte_size, for video and image', async () => {
    const p = phone();
    p.files.set(VIDEO_URI, movie());
    p.files.set(IMAGE_URI, new Uint8Array([0]));
    const sizeOf = (n: number) => n + 28;
    const v = await prepareItem(videoItem(), { ...p.deps, sizeOf });
    expect(v.spec).toMatchObject({ byte_size: v.display.length + 28, thumb_byte_size: v.thumb.length + 28 });
    const i = await prepareItem(imageItem(), { ...p.deps, sizeOf });
    expect(i.spec).toMatchObject({ byte_size: i.display.length + 28, thumb_byte_size: i.thumb.length + 28 });
  });

  it('CL-91 the Prepared shape is exactly { spec, display, thumb }, and the spec is JSON-safe with whole, positive sizes', async () => {
    const p = phone();
    p.files.set(VIDEO_URI, movie());
    const out = await prepareItem(videoItem(), p.deps);
    expect(Object.keys(out).sort()).toEqual(['display', 'spec', 'thumb']);
    expect(out.display).toBeInstanceOf(Uint8Array);
    expect(out.thumb).toBeInstanceOf(Uint8Array);
    expect(JSON.parse(JSON.stringify(out.spec))).toEqual(out.spec);
    const spec = out.spec as unknown as Record<string, unknown>;
    for (const k of ['width', 'height', 'byte_size', 'thumb_byte_size']) expect({ k, ok: Number.isInteger(spec[k]) && (spec[k] as number) >= 1 }).toEqual({ k, ok: true });
    expect(Object.keys(spec).sort()).toEqual(['byte_size', 'duration_ms', 'exif_stripped', 'height', 'kind', 'mime_type', 'thumb_byte_size', 'width']);
  });

  it('CL-91 a video that arrives with no size gets the poster\'s size (at least 1 x 1), never 0', async () => {
    for (const size of [{ width: undefined, height: undefined }, { width: 0, height: 0 }]) {
      const p = phone({ poster: 'null' });
      p.files.set(VIDEO_URI, movie());
      const out = await prepareItem(videoItem(size), p.deps);
      const spec = out.spec as { width: number; height: number };
      expect(spec.width).toBeGreaterThanOrEqual(1);
      expect(spec.height).toBeGreaterThanOrEqual(1);
    }
  });

  it('CL-91 the app\'s own fields on the item (a caption, a name, an id) travel nowhere: not in the spec, the bytes or any error', async () => {
    const p = phone();
    p.files.set(VIDEO_URI, movie());
    const item = { ...videoItem(), caption: 'SECRETCAPTION', name: 'SECRETNAME.mov', id: 'q-123' };
    const out = await prepareItem(item, p.deps);
    expect(JSON.stringify(out.spec)).not.toMatch(/SECRET|q-123/);
    expect(contains(out.display, 'SECRET')).toBe(false);
    expect(contains(out.thumb, 'SECRET')).toBe(false);
  });
});

describe('CL-83 prepareItem never echoes the uri, the caption, the name or bytes, and never logs', () => {
  const secretItem = (over: Partial<MediaQueueItem> = {}) => ({ ...videoItem({ uri: 'file:///picked/SECRETNAME-clip.mov', ...over }), caption: 'SECRETCAPTION', name: 'SECRETNAME' });
  const everyText = (e: unknown) => [String(e), (e as Error).message, JSON.stringify(e), JSON.stringify(e, Object.getOwnPropertyNames(e as object))].join('\n');

  it.each([
    ['too long', (p: ReturnType<typeof phone>) => { p.files.set('file:///picked/SECRETNAME-clip.mov', movie()); return secretItem({ durationMs: 99_000 }); }],
    ['unreadable video', (p: ReturnType<typeof phone>) => { p.files.set('file:///picked/SECRETNAME-clip.mov', new Uint8Array(ascii('SECRETBYTES not a movie'))); return secretItem(); }],
    ['file missing (CL-101)', () => secretItem()],
    ['bad placeholder', (p: ReturnType<typeof phone>) => { p.files.set('file:///picked/SECRETNAME-clip.mov', movie()); p.placeholderPoster.mockResolvedValue(new Uint8Array(ascii('SECRETBYTES'))); return secretItem(); }],
  ])('CL-83 %s: the thrown value is a MediaError carrying only a code, with nothing private in it', async (_n, setup) => {
    const spies = quiet();
    const p = phone({ poster: 'null' });
    const item = setup(p);
    const r = await prepareItem(item, p.deps).then(() => null, (e: unknown) => e);
    expect(r).toBeInstanceOf(MediaError);
    expect(everyText(r)).not.toMatch(/SECRET|picked|file:/);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });

  it('CL-101 a dependency that throws with the uri in its message (the file system, the frame grabber) is not passed on', async () => {
    const p = phone();
    p.deps.readBytes.mockRejectedValue(new Error('ENOENT: no such file file:///picked/SECRETNAME-clip.mov'));
    const r = await prepareItem(secretItem(), p.deps).then(() => null, (e: unknown) => e);
    expect(r).toBeInstanceOf(MediaError);
    expect(everyText(r)).not.toMatch(/SECRET|picked|file:/);
  });

  it('CL-83 a good run logs nothing either', async () => {
    const spies = quiet();
    const p = phone();
    p.files.set(VIDEO_URI, movie());
    await prepareItem(videoItem(), p.deps);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});

function ascii(s: string): number[] { return [...s].map((c) => c.charCodeAt(0)); }
