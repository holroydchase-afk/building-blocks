// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-94 (docs/product/SPEC-MEDIA-LAYER.md): ./media/testing exports the fixture builders (JPEG and QuickTime / MP4) so other
// repos can test their own policy variants. These are the fixtures' own tests: what they build is real, what they carry is
// what the SECRETS lists say, and they carry no real names or places. Written first (red) by qa-tdd, 2026-11-28.
import fs from 'node:fs';
import path from 'node:path';
import * as testing from '..';
import {
  APP0_JFIF, APP1_FULL_EXIF, APP1_IOS_EXIF, APP1_XMP_FACES, APP2_ICC, APP13_IPTC, APP15_UNKNOWN, AUDIO_SAMPLE, COM, DATE_1904,
  SAMSUNG_TRAILER, SECRETS, VIDEO_SAMPLE, VIDEO_SECRETS, ascii, box, concat, contains, everything, exifApp1, imageData, indexesOf,
  iosReencode, jpeg, movie, seg, segments, startsWith, str, topLevel, u16, u32,
} from '..';

const NAMES = [
  'jpeg', 'iosReencode', 'everything', 'segments', 'contains', 'SECRETS', 'movie', 'box', 'concat', 'VIDEO_SECRETS', 'topLevel',
  'seg', 'exifApp1', 'imageData', 'indexesOf', 'startsWith', 'ascii', 'str', 'u16', 'u32',
  'APP0_JFIF', 'APP1_IOS_EXIF', 'APP1_FULL_EXIF', 'APP1_XMP_FACES', 'APP2_ICC', 'APP13_IPTC', 'APP15_UNKNOWN', 'COM',
  'VIDEO_SAMPLE', 'AUDIO_SAMPLE', 'SAMSUNG_TRAILER', 'DATE_1904',
];
const tag = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe('CL-94 the testing entry', () => {
  it('CL-94 exports every builder and list the spec names, plus the pieces a test needs to build its own', () => {
    expect(NAMES.filter((n) => (testing as Record<string, unknown>)[n] === undefined)).toEqual([]);
  });

  it('CL-94 exports only fixtures: no policy, no cleaner, no jest globals', () => {
    for (const n of ['MEDIA_POLICY', 'cleanImage', 'cleanVideo', 'verifyClean', 'prepareItem', 'processImage']) expect({ n, has: n in testing }).toEqual({ n, has: false });
  });
});

describe('CL-94 JPEG builders', () => {
  it('CL-94 jpeg() starts with the start marker, and segments() reads back what it built (head and scan)', () => {
    const b = jpeg(APP0_JFIF, APP2_ICC, imageData());
    expect([b[0], b[1]]).toEqual([0xff, 0xd8]);
    const s = segments(b);
    expect(s.head.map((x) => x.marker)).toEqual([0xe0, 0xe2, 0xdb, 0xc0, 0xc4]);
    expect([s.scan[0], s.scan[1]]).toEqual([0xff, 0xda]);
    expect([b[b.length - 2], b[b.length - 1]]).toEqual([0xff, 0xd9]);
  });

  it('CL-94 segments() throws on a file that is not a JPEG or has no scan', () => {
    expect(() => segments(new Uint8Array([1, 2, 3, 4]))).toThrow();
    expect(() => segments(jpeg(APP0_JFIF))).toThrow();
  });

  it('CL-94 seg() writes marker, a length that counts itself, and the payload', () => {
    expect(seg(0xfe, [1, 2, 3])).toEqual([0xff, 0xfe, 0x00, 0x05, 1, 2, 3]);
    expect(u16(0x1234)).toEqual([0x12, 0x34]);
    expect(u32(0x01020304)).toEqual([1, 2, 3, 4]);
    expect(str('ab')).toEqual([0x61, 0x62, 0]);
    expect(ascii('ab')).toEqual([0x61, 0x62]);
  });

  it('CL-94 imageData(width, height, scanBytes) puts the size in the frame header and has the scan length asked for, with a stuffed FF00', () => {
    const b = jpeg(imageData(300, 200, 100));
    const sof = segments(b).head.find((s) => s.marker === 0xc0)!;
    expect([(sof.payload[1]! << 8) | sof.payload[2]!, (sof.payload[3]! << 8) | sof.payload[4]!]).toEqual([200, 300]); // height, width
    expect(segments(b).scan.length).toBeGreaterThan(100);
    expect(indexesOf(b, new Uint8Array([0xff, 0x00])).length).toBeGreaterThan(0);
  });

  it('CL-94 everything() carries every kind of metadata, and every SECRETS string is really in it', () => {
    const b = everything();
    const markers = segments(b).head.map((s) => s.marker);
    for (const m of [0xe0, 0xe1, 0xe2, 0xed, 0xef, 0xfe]) expect(markers).toContain(m);
    expect(SECRETS.length).toBeGreaterThanOrEqual(11);
    for (const s of SECRETS) expect({ s, in: contains(b, s) }).toEqual({ s, in: true });
    for (const s of ['SERIALC39XYZ', 'CONTENTID', 'GPSLAT', 'FACEBOX', 'XMPCITY', 'IPTCPLACE', 'UNKNOWNAPP15', 'Apple', 'iPhone']) expect(SECRETS).toContain(s);
  });

  it('CL-94 iosReencode(w, h, n) carries a small Exif block and a colour profile, at the size asked for', () => {
    const b = iosReencode(640, 480, 32);
    const heads = segments(b).head;
    expect(heads.some((s) => s.marker === 0xe1 && startsWith(s.payload, 'Exif'))).toBe(true);
    expect(heads.some((s) => s.marker === 0xe2 && startsWith(s.payload, 'ICC_PROFILE'))).toBe(true);
    const sof = heads.find((s) => s.marker === 0xc0)!;
    expect((sof.payload[3]! << 8) | sof.payload[4]!).toBe(640);
  });

  it('CL-94 each named block has the marker its name says', () => {
    const marker = (b: number[]) => b[1];
    expect([marker(APP0_JFIF), marker(APP1_IOS_EXIF), marker(APP1_FULL_EXIF), marker(APP1_XMP_FACES), marker(APP2_ICC), marker(APP13_IPTC), marker(APP15_UNKNOWN), marker(COM)])
      .toEqual([0xe0, 0xe1, 0xe1, 0xe1, 0xe2, 0xed, 0xef, 0xfe]);
  });

  it('CL-94 exifApp1 builds a readable Exif block for IFD0, an Exif IFD and a GPS IFD, and contains the values given', () => {
    const s = exifApp1([{ tag: 0x010f, type: 2, count: 8, value: str('MAKERZZ') }], [{ tag: 0x9003, type: 2, count: 20, value: str('2026:10:19 09:41:00') }], [{ tag: 1, type: 2, count: 2, value: str('N') }]);
    expect(s.slice(0, 2)).toEqual([0xff, 0xe1]);
    expect(contains(new Uint8Array(s), 'Exif')).toBe(true);
    expect(contains(new Uint8Array(s), 'MAKERZZ')).toBe(true);
    expect(contains(new Uint8Array(s), '2026:10:19')).toBe(true);
    expect(((s[2]! << 8) | s[3]!) + 2).toBe(s.length); // the length field is right
  });

  it('CL-94 contains() finds a string anywhere, including the last bytes, and not one that is not there; an empty haystack is false', () => {
    expect(contains(new Uint8Array(ascii('xxABCxx')), 'ABC')).toBe(true);
    expect(contains(new Uint8Array(ascii('xxxxABC')), 'ABC')).toBe(true);
    expect(contains(new Uint8Array(ascii('xxxxAB')), 'ABC')).toBe(false);
    expect(contains(new Uint8Array(0), 'A')).toBe(false);
  });
});

describe('CL-94 QuickTime and MP4 builders', () => {
  it('CL-94 movie() is an iPhone-like file: ftyp, wide, mdat, moov; four tracks; every VIDEO_SECRETS string really inside (SEFH with a trailer)', () => {
    const b = movie();
    expect(topLevel(b)).toEqual(['ftyp', 'wide', 'mdat', 'moov']);
    expect(indexesOf(b, tag('trak'))).toHaveLength(4);
    for (const s of VIDEO_SECRETS.filter((x) => x !== 'SEFH')) expect({ s, in: contains(b, s) }).toEqual({ s, in: true });
    expect(contains(movie({ trailer: SAMSUNG_TRAILER }), 'SEFH')).toBe(true);
  });

  it('CL-94 the options do what they say: moovFirst, brand, co64, v1, bare, trailer, moovExtra', () => {
    expect(topLevel(movie({ moovFirst: true }))).toEqual(['ftyp', 'wide', 'moov', 'mdat']);
    expect(contains(movie({ brand: 'isom' }), 'isom')).toBe(true);
    expect(contains(movie({ brand: 'isom' }), 'qt  ')).toBe(false);
    expect(indexesOf(movie({ co64: true }), tag('co64'))).toHaveLength(1);
    expect(indexesOf(movie(), tag('co64'))).toHaveLength(0);
    const v1 = movie({ v1: true });
    expect(v1[indexesOf(v1, tag('mvhd'))[0]! + 4]).toBe(1);
    const bare = movie({ bare: true });
    expect(indexesOf(bare, tag('trak'))).toHaveLength(2);
    for (const s of VIDEO_SECRETS) expect({ s, in: contains(bare, s) }).toEqual({ s, in: s === 'appl' || s === 'H.264' }); // only the sample description names remain
    const withTrailer = movie({ trailer: SAMSUNG_TRAILER });
    expect(withTrailer.length).toBe(movie().length + SAMSUNG_TRAILER.length);
    expect(contains(movie({ moovExtra: [box('zzzz', tag('EXTRA'))] }), 'EXTRA')).toBe(true);
  });

  it('CL-94 the sample offsets are real: each sample sits where the chunk table says, in both layouts', () => {
    for (const o of [{}, { moovFirst: true }, { co64: true }]) {
      const b = movie(o);
      expect({ o, v: indexesOf(b, VIDEO_SAMPLE).length, a: indexesOf(b, AUDIO_SAMPLE).length }).toEqual({ o, v: 2, a: 1 });
      const mdat = indexesOf(b, tag('mdat'))[0]!;
      expect(indexesOf(b, VIDEO_SAMPLE)[0]).toBe(mdat + 4);
      // the first picture chunk offset in the table equals where the sample is
      const stco = indexesOf(b, tag('stco'))[0]!;
      const off = (b[stco + 12]! << 24 >>> 0) + (b[stco + 13]! << 16) + (b[stco + 14]! << 8) + b[stco + 15]!;
      expect(off).toBe(indexesOf(b, VIDEO_SAMPLE)[0]);
    }
  });

  it('CL-94 box(), concat(), topLevel() and indexesOf() agree: sizes count the header, types may be Latin-1', () => {
    const b = box('abcd', new Uint8Array([1, 2, 3]));
    expect(Array.from(b)).toEqual([0, 0, 0, 11, 0x61, 0x62, 0x63, 0x64, 1, 2, 3]);
    expect(topLevel(concat(b, b))).toEqual(['abcd', 'abcd']);
    expect(Array.from(box('©xyz')).slice(4, 8)).toEqual([0xa9, 0x78, 0x79, 0x7a]);
    expect(indexesOf(concat(b, b), tag('abcd'))).toEqual([4, 15]);
    expect(topLevel(new Uint8Array(0))).toEqual([]);
    expect(DATE_1904).toBeGreaterThan(0);
  });

  it('CL-94 builders are deterministic: the same call twice gives the same bytes', () => {
    expect(Buffer.from(movie({ trailer: SAMSUNG_TRAILER }))).toEqual(Buffer.from(movie({ trailer: SAMSUNG_TRAILER })));
    expect(Buffer.from(everything())).toEqual(Buffer.from(everything()));
  });
});

describe('CL-94 what the fixtures are allowed to be', () => {
  const dir = path.join(__dirname, '..');
  const sources = fs.readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => path.join(dir, f));

  it('CL-94 the entry has the fixture files and an index (jpeg, mp4)', () => {
    const names = sources.map((f) => path.basename(f)).sort();
    expect(names).toEqual(expect.arrayContaining(['index.ts', 'jpeg.ts', 'mp4.ts']));
  });

  it('CL-94 no fixture imports the core, an Expo package, React, or a test runner; it ships as ordinary code', () => {
    for (const f of sources) {
      const code = fs.readFileSync(f, 'utf8');
      const imports = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
      expect({ f: path.basename(f), bad: imports.filter((i) => !/^\.\/[a-zA-Z0-9]+$/.test(i)) }).toEqual({ f: path.basename(f), bad: [] });
      expect({ f: path.basename(f), uses: /\b(jest|expect|describe|beforeEach)\s*[.(]/.test(code.replace(/\/\/.*$/gm, '')) }).toEqual({ f: path.basename(f), uses: false });
    }
  });

  it('CL-94 ./media (the core) never imports the fixtures', () => {
    const core = fs.readdirSync(path.join(dir, '..')).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(dir, '..', f), 'utf8'));
    expect(core.length).toBeGreaterThan(5);
    for (const code of core) expect(code).not.toMatch(/from\s+['"][^'"]*testing/);
  });

  it('CL-94 no real names, places or product words in the fixture sources', () => {
    // Built from pieces so this file does not trip the same scan it describes.
    const bad = new RegExp(`\\b(${[['hear', 'th'], ['grand', 'parent'], ['post', 'card'], ['fam', 'ily'], ['circ', 'les?'], ['pho', 'tos?'], ['M', 'ia'], ['L', 'eo'], ['Lake', 'view'], ['Char', 'lotte']].map((p) => p.join('')).join('|')})\\b`, 'i');
    for (const f of sources) {
      const lines = fs.readFileSync(f, 'utf8').split('\n').slice(2); // the licence header names the author
      expect({ f: path.basename(f), hits: lines.filter((l) => bad.test(l)) }).toEqual({ f: path.basename(f), hits: [] });
    }
  });
});
