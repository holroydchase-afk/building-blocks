// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-85 (privacy matrix, every field group), CL-87 (fail closed) for images (docs/product/SPEC-MEDIA-LAYER.md).
// The pure-TS cleaner copies a JPEG segment by segment, keeping JFIF, the ICC profile (when the policy keeps it),
// the image tables and the scan; the verifier fails closed with META_<GROUP> only if a stripped group survives.
// Ported from the seed's clean tests, then extended. Written first (red) by qa-tdd, 2026-11-28.
import { cleanImage, verifyClean } from '../clean';
import { MediaError, type MediaErrorCode } from '../errors';
import { hasExif } from '../pipeline';
import { MEDIA_POLICY, type FieldGroup, type MediaPolicy } from '../policy';
import {
  APP0_JFIF, APP1_FULL_EXIF, APP1_IOS_EXIF, APP2_ICC, APP13_IPTC, APP15_UNKNOWN, COM, SECRETS,
  ascii, contains, everything, exifApp1, imageData, iosReencode, jpeg, segments, seg, startsWith, str, u16,
} from '../testing';

const withFields = (f: Partial<MediaPolicy['fields']>): MediaPolicy => Object.freeze({ ...MEDIA_POLICY, fields: Object.freeze({ ...MEDIA_POLICY.fields, ...f }), compression: Object.freeze({ ...MEDIA_POLICY.compression }) });

const code = (f: () => unknown): string => {
  try { f(); } catch (e) { return e instanceof MediaError ? e.code : `not MediaError: ${String(e)}`; }
  return 'no error';
};

/** Markers allowed before the scan in a cleaned file: APP0 JFIF, APP2 ICC, DQT, SOF0-2, DHT, DRI. */
function expectOnlyAllowedSegments(b: Uint8Array) {
  for (const s of segments(b).head) {
    const ok = (s.marker === 0xe0 && startsWith(s.payload, 'JFIF'))
      || (s.marker === 0xe2 && startsWith(s.payload, 'ICC_PROFILE'))
      || [0xdb, 0xc0, 0xc1, 0xc2, 0xc4, 0xdd].includes(s.marker);
    expect({ marker: s.marker.toString(16), ok }).toEqual({ marker: s.marker.toString(16), ok: true });
  }
}

describe('CL-85 cleanImage: what is kept and what goes', () => {
  it('CL-85 an iOS re-encode block (ColorSpace + pixel size only) is cleaned: no APP1, image data byte-identical', () => {
    const src = iosReencode();
    expect(hasExif(src)).toBe(true);
    const out = cleanImage(src);
    expect(hasExif(out)).toBe(false);
    expect(segments(out).head.some((s) => s.marker === 0xe1)).toBe(false);
    expectOnlyAllowedSegments(out);
    expect(Buffer.from(segments(out).scan)).toEqual(Buffer.from(segments(src).scan));
    const tables = (b: Uint8Array) => segments(b).head.filter((s) => [0xdb, 0xc0, 0xc4].includes(s.marker)).map((s) => Buffer.from(s.payload));
    expect(tables(out)).toEqual(tables(src));
  });

  it('CL-85 GPS, makernote content id, serials, XMP faces, IPTC, COM and unknown APPn are all gone (byte search of every SECRETS string)', () => {
    const src = everything();
    for (const s of SECRETS) expect({ s, inSource: contains(src, s) }).toEqual({ s, inSource: true }); // the fixture really has them
    const out = cleanImage(src);
    const markers = segments(out).head.map((s) => s.marker);
    for (const m of [0xe1, 0xed, 0xfe, 0xef]) expect(markers).not.toContain(m);
    expectOnlyAllowedSegments(out);
    for (const s of SECRETS) expect({ s, found: contains(out, s) }).toEqual({ s, found: false });
    expect(() => verifyClean(out)).not.toThrow();
  });

  it('CL-85 the ICC colour profile survives byte-for-byte when the policy keeps it, and JFIF stays first', () => {
    const out = cleanImage(everything());
    const icc = segments(out).head.filter((s) => s.marker === 0xe2);
    expect(icc.map((s) => Buffer.from(s.payload))).toEqual([Buffer.from(APP2_ICC.slice(4))]);
    expect(segments(out).head[0]!.marker).toBe(0xe0);
  });

  it('CL-85 a JPEG with nothing to remove comes out unchanged, and cleaning twice gives the same bytes', () => {
    const src = jpeg(APP0_JFIF, APP2_ICC, imageData());
    expect(Buffer.from(cleanImage(src))).toEqual(Buffer.from(src));
    const once = cleanImage(everything());
    expect(Buffer.from(cleanImage(once))).toEqual(Buffer.from(once));
  });

  it('CL-85 the input is never changed', () => {
    const src = everything();
    const copy = src.slice();
    cleanImage(src);
    expect(Buffer.from(src)).toEqual(Buffer.from(copy));
  });

  it('CL-85 anything after the end marker (a second image, a vendor trailer) is cut off', () => {
    const out = cleanImage(new Uint8Array([...everything(), ...ascii('TRAILERSECRET'), ...everything()]));
    expect(contains(out, 'TRAILERSECRET')).toBe(false);
    expect(contains(out, 'GPSLAT')).toBe(false);
    expect([out[out.length - 2], out[out.length - 1]]).toEqual([0xff, 0xd9]);
    expect(() => verifyClean(out)).not.toThrow();
  });

  it('CL-85 a JFIF thumbnail (APP0 with a non-zero thumbnail size) is dropped, because it is a second picture', () => {
    const jfifWithThumb = seg(0xe0, [...str('JFIF'), 1, 1, 0, 0, 1, 0, 1, 2, 2, ...ascii('THUMBSECRET1234')]);
    const out = cleanImage(jpeg(jfifWithThumb, imageData()));
    expect(contains(out, 'THUMBSECRET')).toBe(false);
  });

  it('CL-85 an unknown marker between the tables is dropped, never copied', () => {
    const odd = seg(0xf0, ascii('UNKNOWNMARKER'));
    expect(contains(cleanImage(jpeg(APP0_JFIF, odd, imageData())), 'UNKNOWNMARKER')).toBe(false);
  });
});

/** One segment per group, each carrying only that group (plus what is needed to carry it). */
const exif = (...a: Parameters<typeof exifApp1>) => exifApp1(...a);
const GROUPS: Record<FieldGroup, { segment: number[]; secrets: string[] }> = {
  location: { segment: exif([], null, [{ tag: 1, type: 2, count: 2, value: str('N') }, { tag: 2, type: 2, count: 16, value: str('GPSLATONLY38.3498N') }]), secrets: ['GPSLATONLY'] },
  datetime: { segment: exif([], [{ tag: 0x9003, type: 2, count: 20, value: str('2026:10:19 09:41:00') }], null), secrets: ['2026:10:19'] },
  camera: {
    segment: exif([{ tag: 0x010f, type: 2, count: 11, value: str('MAKERX Cam') }, { tag: 0x0110, type: 2, count: 9, value: str('MODELX 9') }],
      [{ tag: 0xa431, type: 2, count: 13, value: str('BODYSERIAL42') }, { tag: 0xa435, type: 2, count: 13, value: str('LENSSERIAL77') }], null),
    secrets: ['MAKERX', 'MODELX', 'BODYSERIAL42', 'LENSSERIAL77'],
  },
  orientation: { segment: exif([{ tag: 0x0112, type: 3, count: 1, value: u16(6) }], null, null), secrets: [] },
  software: { segment: exif([{ tag: 0x0131, type: 2, count: 12, value: str('SOFTX 1.2.3') }], null, null), secrets: ['SOFTX'] },
  makernote: { segment: exif([], [{ tag: 0x927c, type: 7, count: 30, value: [...str('MAKERNOTEBLOB'), ...ascii('CONTENTID-ABC123'), 0] }], null), secrets: ['MAKERNOTEBLOB', 'CONTENTID'] },
  xmp: { segment: seg(0xe1, [...str('http://ns.adobe.com/xap/1.0/'), ...ascii('<x:xmpmeta>XMPPLAINSECRET</x:xmpmeta>')]), secrets: ['XMPPLAINSECRET'] },
  icc: { segment: APP2_ICC, secrets: [] },
  faces: { segment: exif([], [{ tag: 0x9214, type: 3, count: 4, value: [...u16(11), ...u16(22), ...u16(33), ...u16(44)] }], null), secrets: [] },
  other: { segment: seg(0xfe, ascii('COMMENTPLAINSECRET')), secrets: ['COMMENTPLAINSECRET'] },
};
const GROUP_NAMES = Object.keys(GROUPS) as FieldGroup[];
const NOT_ICC = GROUP_NAMES.filter((g) => g !== 'icc');
const sourceWith = (g: FieldGroup) => jpeg(APP0_JFIF, GROUPS[g].segment, imageData());

describe('CL-85 privacy matrix: every field group, default policy', () => {
  it('CL-85 the table covers all ten groups the policy names', () => {
    expect([...GROUP_NAMES].sort()).toEqual(Object.keys(MEDIA_POLICY.fields).sort());
  });

  it.each(NOT_ICC)('CL-85 %s: carried by the source, absent from the cleaned copy, and verifyClean passes', (g) => {
    const src = sourceWith(g);
    for (const s of GROUPS[g].secrets) expect({ g, s, inSource: contains(src, s) }).toEqual({ g, s, inSource: true });
    const out = cleanImage(src);
    for (const s of GROUPS[g].secrets) expect({ g, s, found: contains(out, s) }).toEqual({ g, s, found: false });
    expect(segments(out).head.some((s) => s.marker === 0xe1 || s.marker === 0xfe || s.marker === 0xed)).toBe(false);
    expectOnlyAllowedSegments(out);
    expect(() => verifyClean(out)).not.toThrow();
    expect(Buffer.from(segments(out).scan)).toEqual(Buffer.from(segments(src).scan));
  });

  it('CL-85 icc: the one group the default policy keeps stays, byte for byte, and verifyClean passes', () => {
    const src = sourceWith('icc');
    expect(Buffer.from(cleanImage(src))).toEqual(Buffer.from(src));
    expect(() => verifyClean(src)).not.toThrow();
  });

  it.each(NOT_ICC)('CL-85 %s: verifyClean on the dirty source fails closed with the matching META code', (g) => {
    expect(code(() => verifyClean(sourceWith(g)))).toBe(`META_${g.toUpperCase()}`);
  });

  it('CL-85 location reported first when a file carries many groups (most sensitive first)', () => {
    expect(code(() => verifyClean(jpeg(APP0_JFIF, APP1_FULL_EXIF, imageData())))).toBe('META_LOCATION');
  });

  it('CL-85 camera body and lens serial numbers, make and model each go on their own (IFD0 and Exif sub-IFD)', () => {
    const out = cleanImage(jpeg(APP0_JFIF, ...[GROUPS.camera.segment], imageData()));
    for (const s of GROUPS.camera.secrets) expect(contains(out, s)).toBe(false);
  });

  it('CL-85 IPTC place records are location; a plain IPTC block is other; both are removed', () => {
    const place = seg(0xed, [...str('Photoshop 3.0'), ...ascii('8BIM'), 0x04, 0x04, 0x1c, 0x02, 0x5a, 0x00, 0x08, ...ascii('IPTCCITY')]);
    expect(code(() => verifyClean(jpeg(APP0_JFIF, place, imageData())))).toBe('META_LOCATION');
    expect(code(() => verifyClean(jpeg(APP0_JFIF, APP13_IPTC, imageData())))).toBe('META_OTHER');
    for (const p of [place, APP13_IPTC, APP15_UNKNOWN, COM]) expect(segments(cleanImage(jpeg(APP0_JFIF, p, imageData()))).head.map((s) => s.marker)).toEqual([0xe0, 0xdb, 0xc0, 0xc4]);
  });

  it('CL-85 XMP that names a place or a face region also reports location or faces (checked by group)', () => {
    expect(code(() => verifyClean(jpeg(APP0_JFIF, seg(0xe1, [...str('http://ns.adobe.com/xap/1.0/'), ...ascii('<photoshop:City>X</photoshop:City>')]), imageData())))).toBe('META_LOCATION');
    expect(code(() => verifyClean(jpeg(APP0_JFIF, seg(0xe1, [...str('http://ns.adobe.com/xap/1.0/'), ...ascii('<mwg-rs:Regions>X</mwg-rs:Regions>')]), imageData())))).toBe('META_FACES');
  });
});

describe('CL-87 images fail closed', () => {
  it('CL-87 a policy variant that keeps a group the output still carries: verifyClean (default) throws the matching META_<GROUP>', () => {
    // location, camera, makernote and faces can never be kept (PS-R7); the policy is refused instead, see securityReview.test.ts.
    for (const g of NOT_ICC.filter((x) => !['location', 'camera', 'makernote', 'faces'].includes(x))) {
      const variant = withFields({ [g]: 'keep' });
      const kept = cleanImage(sourceWith(g), variant);
      expect({ g, carried: segments(kept).head.some((s) => s.marker === 0xe1 || s.marker === 0xfe) }).toEqual({ g, carried: true });
      expect(code(() => verifyClean(kept))).toBe(`META_${g.toUpperCase()}`);
      expect(code(() => verifyClean(kept, variant))).toBe('no error'); // its own policy accepts it
    }
  });

  it('CL-87 a segment that carries several groups stays only if the policy keeps every one of them', () => {
    // An Exif block with software (IFD0), orientation (IFD0) and a date (Exif IFD): three groups in one segment.
    const src = jpeg(APP0_JFIF, exif([{ tag: 0x0131, type: 2, count: 12, value: str('SOFTX 1.2.3') }, { tag: 0x0112, type: 3, count: 1, value: u16(6) }],
      [{ tag: 0x9003, type: 2, count: 20, value: str('2026:10:19 09:41:00') }], null), imageData());
    expect(segments(cleanImage(src, withFields({ software: 'keep' }))).head.some((s) => s.marker === 0xe1)).toBe(false);
    const all = withFields({ datetime: 'keep', orientation: 'keep', software: 'keep' });
    expect(segments(cleanImage(src, all)).head.some((s) => s.marker === 0xe1)).toBe(true);
  });

  it("CL-87 'extract' (and anything but 'keep') strips: the file never carries a group the policy only reads", () => {
    const out = cleanImage(jpeg(APP0_JFIF, GROUPS.datetime.segment, imageData()), withFields({ datetime: 'extract' }));
    expect(contains(out, '2026:10:19')).toBe(false);
  });

  const bad: [string, Uint8Array][] = [
    ['empty', new Uint8Array(0)],
    ['one byte', new Uint8Array([0xff])],
    ['start marker only', new Uint8Array([0xff, 0xd8])],
    ['start and end only', new Uint8Array([0xff, 0xd8, 0xff, 0xd9])],
    ['a PNG', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])],
    ['text', new Uint8Array(ascii('definitely not an image at all'))],
    ['a video', new Uint8Array([0, 0, 0, 0x14, ...ascii('ftypqt  '), 0, 0, 0, 0, ...ascii('qt  ')])],
    ['zeros', new Uint8Array(512)],
    ['segment length 0', jpeg(APP0_JFIF, [0xff, 0xe1, 0x00, 0x00, 1, 2, 3, 4], imageData())],
    ['segment length 1', jpeg(APP0_JFIF, [0xff, 0xe1, 0x00, 0x01, 1, 2, 3, 4], imageData())],
    ['segment length past the end', jpeg(APP0_JFIF, [0xff, 0xe1, 0xff, 0xff, 1, 2, 3, 4], imageData().slice(0, 30))],
    ['garbage between segments', jpeg(APP0_JFIF, [0x12, 0x34, 0x56, 0x78], imageData())],
    ['no end marker', jpeg(APP0_JFIF, imageData().slice(0, -2))],
  ];
  it.each(bad)('CL-87 %s: cleanImage and verifyClean both throw UNREADABLE and return nothing', (_n, b) => {
    let out: Uint8Array | undefined;
    expect(code(() => { out = cleanImage(b); })).toBe('UNREADABLE');
    expect(out).toBeUndefined();
    expect(code(() => verifyClean(b))).toBe('UNREADABLE');
  });

  it('CL-87 every strict prefix of a real file (a download cut off anywhere) is refused with UNREADABLE', () => {
    const full = everything();
    const results = new Set<string>();
    for (let n = 0; n < full.length; n++) results.add(code(() => cleanImage(full.subarray(0, n))));
    expect([...results]).toEqual(['UNREADABLE']);
  });

  it('CL-87 trailing bytes after the end marker are cut off (not a failure), and the result verifies', () => {
    const out = cleanImage(new Uint8Array([...iosReencode(), ...ascii('GARBAGE-AFTER-EOI')]));
    expect(contains(out, 'GARBAGE')).toBe(false);
    expect(code(() => verifyClean(out))).toBe('no error');
    expect(code(() => verifyClean(new Uint8Array([...out, ...ascii('GARBAGE')])))).toBe('META_OTHER'); // a trailer on a file that is otherwise clean is `other`
  });

  it('CL-87 errors from cleaning carry only a code from the documented list', () => {
    const allowed: MediaErrorCode[] = ['UNREADABLE', 'META_LOCATION', 'META_DATETIME', 'META_CAMERA', 'META_ORIENTATION', 'META_SOFTWARE', 'META_MAKERNOTE', 'META_XMP', 'META_FACES', 'META_OTHER'];
    for (const [, b] of bad) {
      try { cleanImage(b); } catch (e) { expect(allowed).toContain((e as MediaError).code); }
    }
  });

  it('CL-87 hasExif still finds an Exif or XMP segment in a JPEG and ignores a clean one', () => {
    expect(hasExif(jpeg(APP0_JFIF, APP1_IOS_EXIF, imageData()))).toBe(true);
    expect(hasExif(jpeg(APP0_JFIF, APP2_ICC, imageData()))).toBe(false);
  });
});
