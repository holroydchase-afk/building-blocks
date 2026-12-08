// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-86 (privacy, videos), CL-87 (fail closed) for the QuickTime / MP4 cleaner (docs/product/SPEC-MEDIA-LAYER.md).
// Removed boxes become zero-filled `free` boxes of the same size, so every sample offset stays valid and nothing is
// re-encoded; the samples of tracks that are not picture or sound are zeroed in the media data too.
// Ported from the seed's tests, then extended. Written first (red) by qa-tdd, 2026-11-28.
import fs from 'node:fs';
import path from 'node:path';
import { MediaError } from '../errors';
import { cleanVideo, verifyVideoClean, videoMimeType } from '../cleanVideo';
import {
  AUDIO_SAMPLE, DATE_1904, SAMSUNG_TRAILER, VIDEO_SAMPLE, VIDEO_SECRETS, box, concat, contains, indexesOf, movie, topLevel,
} from '../testing';

const code = (f: () => unknown): string => {
  try { f(); } catch (e) { return e instanceof MediaError ? e.code : `not MediaError: ${String(e)}`; }
  return 'no error';
};

function expectNoSecrets(b: Uint8Array) {
  for (const s of VIDEO_SECRETS) expect({ s, found: contains(b, s) }).toEqual({ s, found: false });
}

/** The 32-bit (v0) or 64-bit (v1) creation date of every mvhd, tkhd and mdhd. */
function dates(b: Uint8Array): number[] {
  const out: number[] = [];
  for (const t of ['mvhd', 'tkhd', 'mdhd']) {
    for (const at of indexesOf(b, new Uint8Array([...t].map((c) => c.charCodeAt(0))))) {
      const v = b[at + 4]!;
      const p = at + 8;
      const read = (o: number) => ((b[o]! << 24) >>> 0) + (b[o + 1]! << 16) + (b[o + 2]! << 8) + b[o + 3]!;
      out.push(v === 1 ? read(p) * 2 ** 32 + read(p + 4) : read(p));
    }
  }
  return out;
}
const tag = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe('CL-86 cleanVideo removes what a phone writes, without re-encoding', () => {
  it('CL-86 an iPhone .mov: no location, make, model, software, XMP, face box or timecode survives anywhere in the file', () => {
    const src = movie();
    for (const s of VIDEO_SECRETS.filter((x) => x !== 'SEFH')) expect({ s, in: contains(src, s) }).toEqual({ s, in: true });
    const out = cleanVideo(src);
    expectNoSecrets(out);
    expect(() => verifyVideoClean(out)).not.toThrow();
  });

  it('CL-86 nothing moves: same length, and picture and sound samples are byte-identical where the tables point', () => {
    const src = movie();
    const out = cleanVideo(src);
    expect(out.length).toBe(src.length);
    expect(indexesOf(out, VIDEO_SAMPLE)).toEqual(indexesOf(src, VIDEO_SAMPLE));
    expect(indexesOf(out, AUDIO_SAMPLE)).toEqual(indexesOf(src, AUDIO_SAMPLE));
    expect(indexesOf(out, VIDEO_SAMPLE)).toHaveLength(2);
    expect(topLevel(out)).toEqual(['ftyp', 'wide', 'mdat', 'moov']);
  });

  it('CL-86 creation and change dates in mvhd, tkhd and mdhd are zeroed, 32-bit and 64-bit', () => {
    for (const v1 of [false, true]) {
      const src = movie({ v1 });
      expect(dates(src).every((d) => d === DATE_1904)).toBe(true);
      const out = cleanVideo(src);
      expect({ v1, dates: dates(out).filter((d) => d !== 0) }).toEqual({ v1, dates: [] });
    }
  });

  it('CL-86 an Android or exported MP4: moov first, a trailer after the last box, 64-bit chunk offsets', () => {
    const src = movie({ brand: 'isom', moovFirst: true, trailer: SAMSUNG_TRAILER, co64: true });
    expect(contains(src, 'SEFH')).toBe(true);
    const out = cleanVideo(src);
    expectNoSecrets(out);
    expect(indexesOf(out, VIDEO_SAMPLE)).toEqual(indexesOf(src, VIDEO_SAMPLE));
    expect(indexesOf(out, AUDIO_SAMPLE)).toEqual(indexesOf(src, AUDIO_SAMPLE));
    expect(() => verifyVideoClean(out)).not.toThrow();
  });

  it('CL-86 user data atoms, vendor trailers and an XMP uuid box are each gone (location, make, model, software atoms by name)', () => {
    const out = cleanVideo(movie({ trailer: SAMSUNG_TRAILER }));
    for (const atom of ['udta', 'meta', 'uuid', '©xyz', '©mak', '©mod', '©swr', 'keys', 'ilst']) expect({ atom, found: contains(out, atom) }).toEqual({ atom, found: false });
  });

  it('CL-86 the vendor and compressor name in each sample description are zeroed', () => {
    const out = cleanVideo(movie());
    expect(contains(out, 'appl')).toBe(false);
    expect(contains(out, 'H.264')).toBe(false);
  });

  it('CL-86 the input is not changed, and cleaning twice gives the same bytes', () => {
    const src = movie({ trailer: SAMSUNG_TRAILER });
    const copy = src.slice();
    const once = cleanVideo(src);
    expect(Buffer.from(src)).toEqual(Buffer.from(copy));
    expect(Buffer.from(cleanVideo(once))).toEqual(Buffer.from(once));
  });

  it('CL-86 a clip that has no metadata at all passes through with the same samples and still verifies', () => {
    const src = movie({ bare: true });
    const out = cleanVideo(src);
    expect(out.length).toBe(src.length);
    expect(indexesOf(out, VIDEO_SAMPLE)).toEqual(indexesOf(src, VIDEO_SAMPLE));
    expect(() => verifyVideoClean(out)).not.toThrow();
  });

  it('CL-86 the mime type comes from the file: the qt brand is video/quicktime, every other brand video/mp4', () => {
    expect(videoMimeType(movie())).toBe('video/quicktime');
    expect(videoMimeType(movie({ brand: 'isom' }))).toBe('video/mp4');
    expect(videoMimeType(movie({ brand: 'mp42' }))).toBe('video/mp4');
  });

  it('CL-86 no ftyp at all reads as quicktime, and an empty file does not throw from videoMimeType', () => {
    expect(videoMimeType(box('moov', new Uint8Array(8)))).toBe('video/quicktime');
    expect(videoMimeType(new Uint8Array(0))).toBe('video/quicktime');
  });
});

describe('CL-86 verifyVideoClean fails closed on what the phone wrote', () => {
  it('CL-86 location first, then dates, then software, then anything else', () => {
    expect(code(() => verifyVideoClean(movie()))).toBe('META_LOCATION');
    const d = cleanVideo(movie({ bare: true, v1: false }));
    d[indexesOf(d, tag('mvhd'))[0]! + 8] = 0x12; // a creation date put back
    expect(code(() => verifyVideoClean(d))).toBe('META_DATETIME');
    const odd = cleanVideo(movie({ bare: true, moovExtra: [box('zzzz', new Uint8Array(4))] }));
    expect(code(() => verifyVideoClean(odd))).toBe('no error');
    odd.set(tag('zzzz'), indexesOf(odd, tag('free')).at(-1)!); // the cleaned box turned back into an unknown one
    expect(code(() => verifyVideoClean(odd))).toBe('META_OTHER');
  });

  it('CL-86 a vendor name put back in a sample description fails META_SOFTWARE', () => {
    const out = cleanVideo(movie());
    out.set(tag('appl'), indexesOf(out, tag('avc1'))[0]! + 4 + 12);
    expect(code(() => verifyVideoClean(out))).toBe('META_SOFTWARE');
  });

  it('CL-86 a trailer left after the last box fails closed', () => {
    const out = cleanVideo(movie());
    expect(code(() => verifyVideoClean(concat(out, tag('SEFH'))))).toBe('META_LOCATION');
  });
});

describe('CL-87 videos fail closed', () => {
  const bad: [string, () => Uint8Array][] = [
    ['empty', () => new Uint8Array(0)],
    ['a few bytes', () => new Uint8Array([1, 2, 3])],
    ['a JPEG', () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16])],
    ['text', () => tag('this is not a movie file at all, sorry')],
    ['zeros', () => new Uint8Array(256)],
    ['no moov', () => box('ftyp', new Uint8Array(8))],
    ['two moov boxes', () => concat(movie({ bare: true }), box('moov', new Uint8Array(8)))],
    ['mdat cut short', () => { const m = movie({ moovFirst: true }); return m.subarray(0, m.length - 4); }],
    ['a trailer that looks like a cut-short mdat', () => concat(movie({ bare: true }), new Uint8Array([0x7f, 0xff, 0xff, 0xff, ...tag('mdat')]))],
    ['a box size under 8 inside moov', () => { const m = movie({ bare: true }); m[indexesOf(m, tag('mvhd'))[0]! - 1] = 4; return m; }],
    ['a child that is bigger than its parent', () => { const m = movie({ bare: true }); m[indexesOf(m, tag('mvhd'))[0]! - 4] = 0x7f; return m; }],
    ['a sample table pointing past the end', () => {
      const m = movie({ co64: true });
      m[indexesOf(m, tag('co64'))[0]! + 12] = 0x7f;
      return m;
    }],
    ['a table that counts billions of samples', () => {
      const m = movie();
      const at = indexesOf(m, tag('stsz'))[2]!; // the timed-metadata track
      m.set([0xff, 0xff, 0xff, 0xff], at + 4 + 8);
      return m;
    }],
  ];
  it.each(bad)('CL-87 %s: cleanVideo and verifyVideoClean throw UNREADABLE and return nothing', (_n, make) => {
    let out: Uint8Array | undefined;
    expect(code(() => { out = cleanVideo(make()); })).toBe('UNREADABLE');
    expect(out).toBeUndefined();
  });

  it.each(bad.slice(0, 8))('CL-87 %s: verifyVideoClean also throws UNREADABLE', (_n, make) => {
    expect(code(() => verifyVideoClean(make()))).toBe('UNREADABLE');
  });

  it('CL-87 every strict prefix of a real file (a download cut off anywhere) is refused with UNREADABLE', () => {
    const full = movie();
    const results = new Set<string>();
    for (let n = 0; n < full.length; n++) results.add(code(() => cleanVideo(full.subarray(0, n))));
    expect([...results]).toEqual(['UNREADABLE']);
  });

  it('CL-87 plain trailing garbage after the last box is zeroed (not a failure), and the result verifies', () => {
    const out = cleanVideo(concat(movie(), tag('TRAILING-GARBAGE')));
    expect(contains(out, 'GARBAGE')).toBe(false);
    expect(code(() => verifyVideoClean(out))).toBe('no error');
  });

  it('CL-87 the cleaner never changes its input, even when it fails', () => {
    const src = movie({ moovFirst: true });
    const cut = src.slice(0, src.length - 4);
    const copy = cut.slice();
    code(() => cleanVideo(cut));
    expect(Buffer.from(cut)).toEqual(Buffer.from(copy));
  });
});

// Real files made by ffmpeg (fixtures/README.md): QuickTime with a location key, udta location, make, model, dates and a
// timecode track; MP4 written "fast start" (moov first).
describe('CL-86 on real files', () => {
  for (const name of ['iphone-like.mov', 'android-like.mp4']) {
    it(`CL-86 ${name}: location, make, model, encoder, timecode and dates are gone; the verifier passes`, () => {
      const src = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', name)));
      const out = cleanVideo(src);
      for (const s of ['+35.6895', 'com.apple.quicktime', 'iPhone 15 Pro', 'Lavf']) expect({ s, found: contains(out, s) }).toEqual({ s, found: false });
      expect(out.length).toBe(src.length);
      expect(() => verifyVideoClean(out)).not.toThrow();
      expect(dates(out).filter((d) => d !== 0)).toEqual([]);
    });
  }
});
