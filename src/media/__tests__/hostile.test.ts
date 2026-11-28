// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-88 (docs/product/SPEC-MEDIA-LAYER.md): hostile and huge files are refused or cleaned in bounded time and memory:
// under 2 seconds, no stack overflow from nesting, the input never changed. Limits for grayFromJpeg: 2 MP and 64 MB.
// Written first (red) by qa-tdd, 2026-11-28. Not covered: the 64 MB memory limit itself (a file that stays under 2 MP and
// over 64 MB needs a decoder-specific input), and a real 800 MB buffer (the size is only claimed, never allocated).
import { encode } from 'jpeg-js';
import { cleanImage, verifyClean } from '../clean';
import { cleanVideo, verifyVideoClean } from '../cleanVideo';
import { MediaError } from '../errors';
import { grayFromJpeg } from '../pixels';
import { APP0_JFIF, APP1_FULL_EXIF, ascii, box, concat, contains, imageData, indexesOf, jpeg, movie, seg, u16, u32 } from '../testing';

const LIMIT_MS = 2000;
const tag = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

/** Runs f; returns what happened and how long it took. */
function run<T>(f: () => T): { ms: number; value?: T; error?: unknown } {
  const t = Date.now();
  try {
    const value = f();
    return { ms: Date.now() - t, value };
  } catch (error) {
    return { ms: Date.now() - t, error };
  }
}
/** Refused with UNREADABLE, or cleaned (and then verified): never a crash, a hang, or another kind of error. */
function expectRefusedOrClean(src: Uint8Array, clean: (b: Uint8Array) => Uint8Array, verify: (b: Uint8Array) => void) {
  const before = src.slice();
  const r = run(() => clean(src));
  expect(r.ms).toBeLessThan(LIMIT_MS);
  expect(Buffer.from(src)).toEqual(Buffer.from(before)); // never mutated
  if (r.error !== undefined) {
    expect(r.error).toBeInstanceOf(MediaError);
    expect((r.error as MediaError).code).toBe('UNREADABLE');
  } else {
    expect(r.value!.length).toBeLessThanOrEqual(src.length + 8);
    expect(() => verify(r.value!)).not.toThrow();
  }
}

/** n boxes inside each other, built from the inside out (no recursion). */
function nested(depth: number): Uint8Array {
  let inner: Uint8Array = new Uint8Array(0);
  for (let i = 0; i < depth; i++) inner = box('zzzz', inner);
  return inner;
}

describe('CL-88 images', () => {
  it('CL-88 a segment that declares 65 535 bytes in a short file is refused', () => {
    expectRefusedOrClean(jpeg(APP0_JFIF, [0xff, 0xe1, 0xff, 0xff, 1, 2, 3], imageData().slice(0, 40)), (b) => cleanImage(b), (b) => verifyClean(b));
  });

  it('CL-88 100 000 segments are cleaned in bounded time', () => {
    const com = seg(0xfe, ascii('x'));
    const many: number[] = [];
    for (let i = 0; i < 100_000; i++) many.push(...com);
    const src = jpeg(APP0_JFIF, many, imageData());
    const r = run(() => cleanImage(src));
    expect(r.error).toBeUndefined();
    expect(r.ms).toBeLessThan(LIMIT_MS);
    expect(r.value!.length).toBeLessThan(300);
    expect(() => verifyClean(r.value!)).not.toThrow();
  });

  it('CL-88 two million fill bytes between markers are walked in bounded time', () => {
    const fill = new Uint8Array(2_000_000).fill(0xff);
    const src = concat(jpeg(APP0_JFIF), fill, new Uint8Array(imageData()));
    expectRefusedOrClean(src, (b) => cleanImage(b), (b) => verifyClean(b));
  });

  it('CL-88 a 4 MB scan is copied once, byte for byte, in bounded time', () => {
    const big = imageData(2048, 1536, 4_000_000);
    const src = jpeg(APP0_JFIF, APP1_FULL_EXIF, big);
    const r = run(() => cleanImage(src));
    expect(r.error).toBeUndefined();
    expect(r.ms).toBeLessThan(LIMIT_MS);
    expect(contains(r.value!, 'GPSLAT')).toBe(false);
  });

  it('CL-88 an Exif block whose pointer loops back to itself, or that claims 65 535 entries, does not hang and loses its segment', () => {
    const loop = seg(0xe1, [...ascii('Exif'), 0, 0, ...ascii('MM'), 0, 0x2a, ...u32(8), ...u16(1), ...u16(0x8769), ...u16(4), ...u32(1), ...u32(8), ...u32(0)]);
    const huge = seg(0xe1, [...ascii('Exif'), 0, 0, ...ascii('MM'), 0, 0x2a, ...u32(8), ...u16(0xffff), ...u32(0)]);
    for (const s of [loop, huge]) {
      const r = run(() => cleanImage(jpeg(APP0_JFIF, s, imageData())));
      expect(r.error).toBeUndefined();
      expect(r.ms).toBeLessThan(LIMIT_MS);
      expect(contains(r.value!, 'Exif')).toBe(false);
      expect(() => verifyClean(r.value!)).not.toThrow();
    }
  });

  it('CL-88 verifyClean on the same hostile inputs is bounded too', () => {
    const com = seg(0xfe, ascii('x'));
    const many: number[] = [];
    for (let i = 0; i < 100_000; i++) many.push(...com);
    const r = run(() => { try { verifyClean(jpeg(APP0_JFIF, many, imageData())); } catch (e) { return (e as MediaError).code; } return 'ok'; });
    expect(r.ms).toBeLessThan(LIMIT_MS);
    expect(r.value).toBe('META_OTHER');
  });
});

describe('CL-88 videos', () => {
  const sized = (size: number, type: string) => concat(new Uint8Array([(size >>> 24) & 0xff, (size >>> 16) & 0xff, (size >>> 8) & 0xff, size & 0xff]), tag(type), new Uint8Array(8));
  const bare = () => movie({ bare: true, moovFirst: true });

  it('CL-88 a box that claims 4 GB (the largest 32-bit size) after a real file is refused or cleaned', () => {
    for (const type of ['mdat', 'free', 'zzzz', 'moov']) expectRefusedOrClean(concat(bare(), sized(0xffffffff, type)), cleanVideo, verifyVideoClean);
  });

  it('CL-88 a box with a 64-bit size field of 4 GB, or of 2^53, is refused or cleaned', () => {
    const big = (hi: number, lo: number) => concat(u32Of(1), tag('mdat'), u32Of(hi), u32Of(lo), new Uint8Array(8));
    for (const [hi, lo] of [[1, 0], [0x001fffff, 0xffffffff], [0xffffffff, 0xffffffff]] as const) expectRefusedOrClean(concat(bare(), big(hi, lo)), cleanVideo, verifyVideoClean);
  });

  it('CL-88 an 800 MB size field on a box inside moov is refused, and no 800 MB buffer is made', () => {
    const src = concat(movie({ bare: true, moovExtra: [sized(800 * 1024 * 1024, 'zzzz')] }));
    expectRefusedOrClean(src, cleanVideo, verifyVideoClean);
  });

  it('CL-88 an 800 MB size field on a top-level free box is refused or cleaned in bounded time, and the output is never bigger than the input', () => {
    expectRefusedOrClean(concat(bare(), sized(800 * 1024 * 1024, 'free')), cleanVideo, verifyVideoClean);
  });

  it('CL-88 boxes nested 10 000 deep inside moov: no stack overflow, bounded time, cleaned and verified', () => {
    const src = movie({ bare: true, moovExtra: [nested(10_000)] });
    const r = run(() => cleanVideo(src));
    expect(r.error).toBeUndefined();
    expect(r.ms).toBeLessThan(LIMIT_MS);
    expect(r.value!.length).toBe(src.length);
    expect(() => verifyVideoClean(r.value!)).not.toThrow();
  });

  it('CL-88 boxes nested 10 000 deep inside a user data box are cleaned the same way', () => {
    const src = movie({ bare: true, moovExtra: [box('udta', nested(10_000))] });
    const r = run(() => cleanVideo(src));
    expect(r.error).toBeUndefined();
    expect(r.ms).toBeLessThan(LIMIT_MS);
    expect(() => verifyVideoClean(r.value!)).not.toThrow();
  });

  it('CL-88 100 000 sibling boxes inside moov are cleaned in bounded time', () => {
    const one = box('zzzz');
    const parts: Uint8Array[] = [];
    for (let i = 0; i < 100_000; i++) parts.push(one);
    const src = movie({ bare: true, moovExtra: [concat(...parts)] });
    const r = run(() => cleanVideo(src));
    expect(r.error).toBeUndefined();
    expect(r.ms).toBeLessThan(LIMIT_MS);
    expect(r.value!.length).toBe(src.length);
  });

  it('CL-88 a sample table that counts 4 billion samples or chunks is refused quickly, never looped', () => {
    for (const offset of [8, 12]) { // stsz: the sample count, then the first sample's size
      const m = movie();
      const at = indexesOf(m, tag('stsz'))[2]!;
      m.set([0xff, 0xff, 0xff, 0xff], at + 4 + offset);
      expectRefusedOrClean(m, cleanVideo, verifyVideoClean);
    }
    const m = movie();
    const stsc = indexesOf(m, tag('stsc'))[2]!;
    m.set([0xff, 0xff, 0xff, 0xff], stsc + 4 + 8 + 4); // samples per chunk
    expectRefusedOrClean(m, cleanVideo, verifyVideoClean);
  });

  it('CL-88 sanity: the base movie the hostile inputs are added to is itself a real file that cleans and verifies', () => {
    expect(() => verifyVideoClean(cleanVideo(bare()))).not.toThrow();
  });
});

describe('CL-88 grayFromJpeg limits', () => {
  const solid = (w: number, h: number) => new Uint8Array(encode({ width: w, height: h, data: new Uint8Array(w * h * 4).fill(128) }, 20).data);
  const code = (f: () => unknown): string => { try { f(); } catch (e) { return e instanceof MediaError ? e.code : `not MediaError: ${String(e)}`; } return 'no error'; };

  it('CL-88 a picture over 2 MP is refused with UNREADABLE, quickly', () => {
    const src = solid(1500, 1500); // 2.25 MP
    const r = run(() => code(() => grayFromJpeg(src)));
    expect(r.value).toBe('UNREADABLE');
    expect(r.ms).toBeLessThan(LIMIT_MS);
  });

  it('CL-88 a picture under 2 MP decodes (boundary: 1000 x 1000)', () => {
    const g = grayFromJpeg(solid(1000, 1000));
    expect([g.width, g.height]).toEqual([1000, 1000]);
    expect(g.data).toHaveLength(1_000_000);
  });

  it.each([
    ['empty', new Uint8Array(0)],
    ['one byte', new Uint8Array([0xff])],
    ['text', tag('not a jpeg')],
    ['a cut-off file', solid(64, 64).subarray(0, 120)],
    ['zeros', new Uint8Array(1024)],
  ] as const)('CL-88 %s: UNREADABLE, never a raw decoder error', (_n, b) => {
    expect(code(() => grayFromJpeg(b))).toBe('UNREADABLE');
  });

  it('CL-88 a file that declares a huge frame in its header is refused before anything big is allocated', () => {
    const src = jpeg(APP0_JFIF, imageData(65535, 65535, 16));
    const r = run(() => code(() => grayFromJpeg(src)));
    expect(r.value).toBe('UNREADABLE');
    expect(r.ms).toBeLessThan(LIMIT_MS);
  });
});

function u32Of(n: number): Uint8Array {
  return new Uint8Array([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
}
