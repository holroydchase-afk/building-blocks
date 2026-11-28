// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-89 (pipeline), CL-90 (video flow, first half), CL-87 (unsupported policy), CL-91 (spec builder) from
// docs/product/SPEC-MEDIA-LAYER.md. Ported from the seed's pipeline tests, then extended with boundaries.
// Written first (red) by qa-tdd, 2026-11-28.
import { MediaError } from '../errors';
import {
  DISPLAY_LONG_EDGE, THUMB_LONG_EDGE, THUMB_MAX_BYTES, VIDEO_MAX_MS, buildMediaSpec, checkVideo, fitLongEdge, hasExif,
  processImage, processPoster, processVideo, type Manipulator,
} from '../pipeline';
import { MEDIA_POLICY, type MediaPolicy } from '../policy';
import { verifyClean } from '../clean';
import { verifyVideoClean } from '../cleanVideo';
import { SAMSUNG_TRAILER, contains, iosReencode, movie } from '../testing';
import { jpegOfSize, mockManipulator } from './helpers';

// Deeply frozen, as the pipeline now requires of any policy it is given (PS-R7).
const withCompression = (c: Partial<MediaPolicy['compression']>): MediaPolicy => Object.freeze({ ...MEDIA_POLICY, fields: Object.freeze({ ...MEDIA_POLICY.fields }), compression: Object.freeze({ ...MEDIA_POLICY.compression, ...c }) });

describe('CL-89 fitLongEdge', () => {
  it.each([
    [4032, 3024, 2048, 1536], [3024, 4032, 1536, 2048], [4000, 3000, 2048, 1536], [4000, 1000, 2048, 512],
    [2048, 2048, 2048, 2048], [800, 600, 800, 600], [4031, 3023, 2048, 1536],
    [2048, 1, 2048, 1], [2049, 1, 2048, 1], [1, 100_000, 1, 2048], [1, 1, 1, 1],
  ])('CL-89 %ix%i -> %ix%i (never upscaled, never below 1 px)', (w, h, ew, eh) => {
    expect(fitLongEdge(w, h, 2048)).toEqual({ width: ew, height: eh });
  });

  it('CL-89 the long edge is exactly the limit (+-1 px) for many odd sizes', () => {
    for (let w = 2049; w < 9000; w += 997) {
      for (const h of [1, 333, 2048, 4321]) {
        const r = fitLongEdge(w, h, 2048);
        expect(Math.abs(Math.max(r.width, r.height) - 2048)).toBeLessThanOrEqual(1);
        expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe('CL-89 processImage', () => {
  it('CL-89 resizes a 12 MP image to a 2048 px long edge plus a thumbnail of about 40 KB, as a fresh JPEG', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 });
    const out = await processImage({ uri: 'file:///pick/IMG_1.HEIC' }, { manipulator: m, readBytes });
    expect(out.kind).toBe('image');
    expect(out.mime_type).toBe('image/jpeg');
    expect([out.display.width, out.display.height]).toEqual([2048, 1536]);
    expect(Math.max(out.display.width, out.display.height)).toBeLessThanOrEqual(DISPLAY_LONG_EDGE);
    expect(out.thumb.bytes.length).toBeLessThanOrEqual(THUMB_MAX_BYTES);
    expect([out.display.bytes[0], out.display.bytes[1]]).toEqual([0xff, 0xd8]);
    expect(out.display.uri).not.toBe('file:///pick/IMG_1.HEIC');
  });

  it('CL-89 every output passes verifyClean', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 }, { leaveExif: true });
    const out = await processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes });
    expect(() => verifyClean(out.display.bytes)).not.toThrow();
    expect(() => verifyClean(out.thumb.bytes)).not.toThrow();
  });

  it('CL-89 an upright portrait stays portrait', async () => {
    const { m, readBytes } = mockManipulator({ width: 3024, height: 4032 });
    const out = await processImage({ uri: 'file:///pick/portrait.jpg' }, { manipulator: m, readBytes });
    expect([out.display.width, out.display.height]).toEqual([1536, 2048]);
    expect(out.thumb.height).toBeGreaterThan(out.thumb.width);
  });

  it('CL-89 always re-encodes, even a small image, so metadata never rides along (and never upscales)', async () => {
    const { m, readBytes } = mockManipulator({ width: 800, height: 600 });
    const out = await processImage({ uri: 'file:///pick/small.jpg' }, { manipulator: m, readBytes });
    expect(m.render).toHaveBeenCalled();
    expect(out.display.uri).not.toBe('file:///pick/small.jpg');
    expect(out.display.width).toBe(800);
  });

  it('CL-89 boundary sizes: 1 x 1 and 2048 x 2048 and 1 x 100 000 are rendered at valid sizes, never 0, never over the edge', async () => {
    for (const [w, h] of [[1, 1], [2048, 2048], [1, 100_000], [100_000, 1]] as const) {
      const { m, readBytes, calls } = mockManipulator({ width: w, height: h });
      const out = await processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes });
      expect({ w, h, ok: out.display.width >= 1 && out.display.height >= 1 }).toEqual({ w, h, ok: true });
      for (const c of calls) {
        expect(Math.min(c.size.width, c.size.height)).toBeGreaterThanOrEqual(1);
        expect(Math.max(c.size.width, c.size.height)).toBeLessThanOrEqual(DISPLAY_LONG_EDGE);
      }
    }
  });

  it.each([[0, 0], [0, 100], [100, 0], [-5, 10], [10, -5], [Number.NaN, 100], [100, Number.NaN], [Number.POSITIVE_INFINITY, 10]] as const)(
    'CL-89 a decoder that reports %s x %s is refused, and render is never called with a bad size', async (w, h) => {
      const { m, readBytes } = mockManipulator({ width: w, height: h });
      await expect(processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes })).rejects.toBeInstanceOf(MediaError);
      expect(m.render).not.toHaveBeenCalled();
    });

  it('CL-89 the thumbnail steps down until it is under the cap', async () => {
    const { m, readBytes, calls } = mockManipulator({ width: 4032, height: 3024 }, { thumbBytes: (q, edge) => Math.round(160_000 * q * (edge / 480)) });
    const out = await processImage({ uri: 'file:///pick/busy.jpg' }, { manipulator: m, readBytes });
    expect(out.thumb.bytes.length).toBeLessThanOrEqual(THUMB_MAX_BYTES);
    expect(calls.length).toBeGreaterThan(2);
  });

  // A busy image used to be encoded up to 7 times to find a thumbnail size. The display JPEG's bytes per pixel predict the
  // thumbnail's, so the loop starts near the answer. The 4-second path: a test proves which path was chosen.
  const busyThumb = (displayBytes: number) => (q: number, edge: number) => Math.round((displayBytes / (2048 * 1536)) * edge * edge * 0.75 * (q / 0.82) * 1.3);

  it('CL-89 a busy image gets its thumbnail in at most 2 encodes, still under 40 KB (the size guess skips steps that surely miss)', async () => {
    const { m, readBytes, calls } = mockManipulator({ width: 4032, height: 3024 }, { displayBytes: 3_000_000, thumbBytes: busyThumb(3_000_000) });
    const out = await processImage({ uri: 'file:///pick/busy.jpg' }, { manipulator: m, readBytes });
    expect(calls.length - 1).toBeLessThanOrEqual(2);
    expect(out.thumb.bytes.length).toBeLessThanOrEqual(40_000);
  });

  it('CL-89 a plain image still gets the sharpest thumbnail first try (480 px)', async () => {
    const { m, readBytes, calls } = mockManipulator({ width: 4032, height: 3024 }, { displayBytes: 300_000, thumbBytes: busyThumb(300_000) });
    const out = await processImage({ uri: 'file:///pick/plain.jpg' }, { manipulator: m, readBytes });
    expect(calls.length).toBe(2);
    expect(Math.max(out.thumb.width, out.thumb.height)).toBe(THUMB_LONG_EDGE);
  });

  it('CL-89 steps skipped by the size guess never leave a thumbnail over the cap (a dense display image jumps to the last steps)', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 }, {
      displayBytes: 150_000, thumbBytes: (_q, edge) => (edge >= 200 ? 60_000 : 20_000),
    });
    const out = await processImage({ uri: 'file:///pick/dense.jpg' }, { manipulator: m, readBytes, policy: withCompression({ long_edge: 256 }) });
    expect(out.thumb.bytes.length).toBeLessThanOrEqual(THUMB_MAX_BYTES);
    expect(Math.max(out.thumb.width, out.thumb.height)).toBeLessThanOrEqual(200);
  });

  it('CL-89 an encoder that can never get under the cap does not hand back an oversize thumbnail (it refuses instead)', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 }, { thumbBytes: () => 90_000 });
    const r = await processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes }).then((v) => v, (e: unknown) => e);
    if (r instanceof Error) expect(r).toBeInstanceOf(MediaError);
    else expect((r as { thumb: { bytes: Uint8Array } }).thumb.bytes.length).toBeLessThanOrEqual(THUMB_MAX_BYTES);
  });

  it('CL-89 the policy sets the caps: a smaller thumb_max_bytes is honoured', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 }, { thumbBytes: (q, edge) => Math.round(160_000 * q * (edge / 480)) });
    const out = await processImage({ uri: 'file:///pick/busy.jpg' }, { manipulator: m, readBytes, policy: withCompression({ thumb_target_bytes: 20_000, thumb_max_bytes: 24_000 }) });
    expect(out.thumb.bytes.length).toBeLessThanOrEqual(24_000);
  });

  it('CL-89 an Exif block left by the encoder is cleaned, not refused', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 }, { leaveExif: true });
    const out = await processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes });
    expect([hasExif(out.display.bytes), hasExif(out.thumb.bytes)]).toEqual([false, false]);
  });

  it('CL-89 an iOS re-encode that carries ColorSpace and size tags is cleaned but keeps its colour profile', async () => {
    const files = new Map<string, Uint8Array>();
    const m: Manipulator = {
      load: async (uri) => ({ width: 4032, height: 3024, handle: uri }),
      render: async (_i, size) => { const uri = `file:///c/${files.size}.jpg`; files.set(uri, iosReencode(size.width, size.height, 64)); return { uri, ...size }; },
    };
    const out = await processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes: async (u) => files.get(u)! });
    expect(contains(out.display.bytes, 'ICC_PROFILE')).toBe(true);
    expect(hasExif(out.display.bytes)).toBe(false);
  });

  it('CL-89 an encoder output that is not a readable JPEG is refused with UNREADABLE, and nothing is returned', async () => {
    const { m } = mockManipulator({ width: 4032, height: 3024 });
    const readBytes = async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
    await expect(processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes })).rejects.toMatchObject({ code: 'UNREADABLE' });
  });

  it.each(['load', 'first render', 'thumbnail render', 'readBytes'] as const)('CL-101 a failing %s leaves nothing returned and the error carries nothing from it', async (where) => {
    const boom = new Error('boom at file:///secret/place.jpg');
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 }, { onRender: (n) => { if ((where === 'first render' && n === 1) || (where === 'thumbnail render' && n === 2)) throw boom; } });
    if (where === 'load') (m.load as jest.Mock).mockRejectedValue(boom);
    const rb = where === 'readBytes' ? async () => { throw boom; } : readBytes;
    const r = await processImage({ uri: 'file:///secret/place.jpg' }, { manipulator: m, readBytes: rb }).then(() => 'resolved', (e: unknown) => e);
    expect(r).not.toBe('resolved');
    expect(r).toBeInstanceOf(MediaError); // CL-101: what a dependency throws is never passed on (it can carry the uri)
    expect(JSON.stringify(r) + String((r as Error).message) + String((r as Error).stack)).not.toContain('secret');
  });
});

describe('CL-87 unsupported policy is refused before any file is read', () => {
  it.each([
    ['compression off', withCompression({ enabled: false })],
    ['a PNG format', withCompression({ format: 'png' as unknown as 'jpeg' })],
    ['a WebP format', withCompression({ format: 'webp' as unknown as 'jpeg' })],
  ])('CL-87 %s: processImage throws UNSUPPORTED_POLICY and calls nothing', async (_n, policy) => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 });
    await expect(processImage({ uri: 'file:///pick/x.jpg' }, { manipulator: m, readBytes, policy })).rejects.toMatchObject({ code: 'UNSUPPORTED_POLICY' });
    expect(m.load).not.toHaveBeenCalled();
    expect(m.render).not.toHaveBeenCalled();
    expect(readBytes).not.toHaveBeenCalled();
  });

  it('CL-87 processPoster refuses the same policies', async () => {
    const { m, readBytes } = mockManipulator({ width: 640, height: 360 });
    await expect(processPoster('file:///frames/1.jpg', { manipulator: m, readBytes, policy: withCompression({ enabled: false }) })).rejects.toMatchObject({ code: 'UNSUPPORTED_POLICY' });
    expect(m.load).not.toHaveBeenCalled();
  });
});

describe('CL-89 hasExif', () => {
  it('CL-89 finds an APP1 Exif segment and ignores a clean JPEG', () => {
    expect(hasExif(jpegOfSize(1000, true))).toBe(true);
    expect(hasExif(jpegOfSize(1000, false))).toBe(false);
  });
  it('CL-89 an empty or tiny input is simply false', () => {
    expect(hasExif(new Uint8Array(0))).toBe(false);
    expect(hasExif(new Uint8Array([0xff, 0xd8]))).toBe(false);
  });
});

describe('CL-90 checkVideo: the length is checked before anything else', () => {
  it('CL-90 allows 0 to 60 s and refuses 60 001 ms', () => {
    expect(VIDEO_MAX_MS).toBe(60_000);
    for (const d of [0, 1, 59_999, 60_000]) expect({ d, ok: (() => { try { checkVideo({ durationMs: d }); return true; } catch { return false; } })() }).toEqual({ d, ok: true });
    expect(() => checkVideo({ durationMs: 60_001 })).toThrow(expect.objectContaining({ code: 'VIDEO_TOO_LONG' }));
  });

  it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY, 61_000])('CL-90 %s is refused with VIDEO_TOO_LONG', (d) => {
    expect(() => checkVideo({ durationMs: d })).toThrow(expect.objectContaining({ code: 'VIDEO_TOO_LONG' }));
  });

  it.each([-1, -60_000, Number.NEGATIVE_INFINITY])('CL-101 a negative duration (%s) is not a real length: it is refused with a MediaError', (d) => {
    expect(() => checkVideo({ durationMs: d })).toThrow(MediaError);
  });
});

describe('CL-90 processVideo', () => {
  it('CL-90 reads the picked file, cleans it on the phone and names its type from the file', async () => {
    const src = movie({ brand: 'isom', moovFirst: true, trailer: SAMSUNG_TRAILER });
    const readBytes = jest.fn(async () => src);
    const v = await processVideo({ uri: 'file:///pick.mp4', durationMs: 12_000 }, { readBytes });
    expect(readBytes).toHaveBeenCalledWith('file:///pick.mp4');
    expect([v.kind, v.mime_type, v.duration_ms]).toEqual(['video', 'video/mp4', 12_000]);
    expect(contains(v.bytes, '+35.6895')).toBe(false);
    expect(v.bytes.length).toBe(src.length);
    expect(() => verifyVideoClean(v.bytes)).not.toThrow();
  });

  it.each([null, undefined, Number.NaN, 61_000])('CL-90 duration %s: refused with VIDEO_TOO_LONG before a single byte is read', async (d) => {
    const readBytes = jest.fn(async () => movie());
    await expect(processVideo({ uri: 'file:///long.mov', durationMs: d }, { readBytes })).rejects.toMatchObject({ code: 'VIDEO_TOO_LONG' });
    expect(readBytes).not.toHaveBeenCalled();
  });

  it('CL-90 a file it cannot read is refused with UNREADABLE', async () => {
    await expect(processVideo({ uri: 'file:///x.mov', durationMs: 5_000 }, { readBytes: async () => new Uint8Array([1, 2, 3]) })).rejects.toMatchObject({ code: 'UNREADABLE' });
  });
});

describe('CL-91 buildMediaSpec', () => {
  it('CL-91 an image spec says kind image, the display size, byte sizes and exif_stripped: true (default sizeOf is identity)', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 });
    const out = await processImage({ uri: 'file:///pick/IMG_1.jpg' }, { manipulator: m, readBytes });
    expect(buildMediaSpec(out)).toEqual({
      kind: 'image', mime_type: 'image/jpeg', width: 2048, height: 1536, duration_ms: null,
      byte_size: out.display.bytes.length, thumb_byte_size: out.thumb.bytes.length, exif_stripped: true,
    });
  });

  it('CL-91 sizeOf maps plain sizes to stored sizes for both parts', async () => {
    const { m, readBytes } = mockManipulator({ width: 4032, height: 3024 });
    const out = await processImage({ uri: 'file:///pick/IMG_1.jpg' }, { manipulator: m, readBytes });
    const spec = buildMediaSpec(out, { sizeOf: (n) => n + 28 });
    expect([spec.byte_size, spec.thumb_byte_size]).toEqual([out.display.bytes.length + 28, out.thumb.bytes.length + 28]);
  });
});
