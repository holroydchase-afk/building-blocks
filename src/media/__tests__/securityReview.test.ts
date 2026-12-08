// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Security review of the media layer: PS-R1..R9, R11, R12 (PS-R10 is a documented accepted risk, no test).
// Each test is titled with its finding id and is written first (red) by qa-tdd, 2026-11-28; the fix is a separate commit.
//
// Boundaries: sizes that are zero, negative or not finite are covered for the policy numbers (PS-R7). Not covered:
// PS-R3's "independent second implementation" (a design rule, not a behaviour), PS-R7's explicit `allowLocationKeep`
// opt-in (its name and shape are not in the review yet, so no test can pin it), PS-R8 at the review's full 500k chunks
// (that would run for minutes on the current code, so it uses 4000 chunks of 1 MB, which any overlap or fill cap catches).
import path from 'node:path';
import ts from 'typescript';
import * as media from '../index';
import { cleanImage, verifyClean } from '../clean';
import { cleanVideo, verifyVideoClean } from '../cleanVideo';
import { MediaError } from '../errors';
import { processImage, processPoster, processVideo } from '../pipeline';
import { MEDIA_POLICY, type MediaPolicy } from '../policy';
import { APP0_JFIF, ascii, box, concat, contains, imageData, jpeg, movie, seg, str, u16, u32 } from '../testing';
import { mockManipulator } from './helpers';

const enc = (s: string): Uint8Array => new Uint8Array([...s].map((c) => c.charCodeAt(0) & 0xff));
const code = (f: () => unknown): string => {
  try { f(); } catch (e) { return e instanceof MediaError ? e.code : `not MediaError: ${String(e)}`; }
  return 'no error';
};
const codeAsync = async (f: () => Promise<unknown>): Promise<string> => {
  try { await f(); } catch (e) { return e instanceof MediaError ? e.code : `not MediaError: ${String(e)}`; }
  return 'no error';
};
const isRefusal = (c: string) => c === 'UNREADABLE' || c.startsWith('META_');

// ---------------------------------------------------------------------------------------------------------------
// JPEG fixtures (test-only)
// ---------------------------------------------------------------------------------------------------------------
const CANON = {
  dqt: [0x00, ...new Array<number>(64).fill(1)],
  sof: [8, ...u16(48), ...u16(64), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1],
  dht: [0x00, 0, 1, ...new Array<number>(14).fill(0), 0x00],
  sos: [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 0x3f, 0],
};
/** A small image whose tables can carry extra bytes after their defined content. */
function image(extra: Partial<Record<'dqt' | 'sof' | 'dht' | 'sos' | 'dri', number[]>> = {}, head: number[][] = [APP0_JFIF]): Uint8Array {
  const scan = new Array<number>(32).fill(0).map((_, i) => (i * 37 + 11) & 0xfe);
  return jpeg(...head,
    ...(extra.dri ? [seg(0xdd, [0, 0, ...extra.dri])] : []),
    seg(0xdb, [...CANON.dqt, ...(extra.dqt ?? [])]),
    seg(0xc0, [...CANON.sof, ...(extra.sof ?? [])]),
    seg(0xc4, [...CANON.dht, ...(extra.dht ?? [])]),
    seg(0xda, [...CANON.sos, ...(extra.sos ?? [])]),
    scan, [0xff, 0xd9]);
}

/** A real-looking ICC profile: size field first, 'acsp' at offset 36, an empty tag table. */
function icc(trailer = ''): number[] {
  const profile = new Array<number>(132).fill(0);
  const total = profile.length;
  profile.splice(0, 4, ...u32(total));
  profile.splice(36, 4, ...ascii('acsp'));
  return [...profile, ...ascii(trailer)];
}
const app2 = (profile: number[]) => seg(0xe2, [...str('ICC_PROFILE'), 1, 1, ...profile]);

describe('PS-R1 an APP2 segment is kept only if it is a real ICC profile', () => {
  const smuggled = jpeg(APP0_JFIF, seg(0xe2, [...str('ICC_PROFILE'), 1, 1, ...ascii('GPSLatitude 35.2')]), imageData());

  it('PS-R1 verifyClean refuses an APP2 that starts with ICC_PROFILE but carries a location in place of a profile', () => {
    expect(code(() => verifyClean(smuggled))).toMatch(/^META_/);
  });
  it('PS-R1 cleanImage never lets the smuggled text through (dropped, or refused with a MediaError)', () => {
    let out: Uint8Array | null = null;
    const c = code(() => { out = cleanImage(smuggled); });
    if (c === 'no error') expect(contains(out!, 'GPSLatitude')).toBe(false);
    else expect(isRefusal(c)).toBe(true);
  });
  it('PS-R1 a real profile (acsp at 36, size field equal to its length) is still kept', () => {
    const good = jpeg(APP0_JFIF, app2(icc()), imageData());
    expect(code(() => verifyClean(good))).toBe('no error');
    expect(contains(cleanImage(good), 'ICC_PROFILE')).toBe(true);
  });
  it('PS-R1 a profile whose size field is wrong is not kept, even with acsp in place', () => {
    const p = icc('GPSLatitude 35.2'); // bytes after the declared size
    const bad = jpeg(APP0_JFIF, app2(p), imageData());
    const c = code(() => verifyClean(bad));
    expect(c).toMatch(/^META_/);
  });
});

describe('PS-R2 a JFIF header is kept only in its canonical 14 bytes', () => {
  const jfifPlus = seg(0xe0, [...str('JFIF'), 1, 1, 0, 0, 1, 0, 1, 0, 0, ...ascii('JFIFTRAILSECRET')]);
  it('PS-R2 extra bytes after a JFIF header with no thumbnail do not survive cleanImage', () => {
    const src = jpeg(jfifPlus, imageData());
    const c = code(() => cleanImage(src));
    if (c === 'no error') expect(contains(cleanImage(src), 'JFIFTRAILSECRET')).toBe(false);
    else expect(isRefusal(c)).toBe(true);
  });
  it('PS-R2 verifyClean refuses a JFIF header that is longer than the canonical 14 bytes', () => {
    expect(code(() => verifyClean(jpeg(jfifPlus, imageData())))).toMatch(/^META_|^UNREADABLE$/);
  });
});

describe('PS-R3 the kept image tables are checked to their exact length', () => {
  it('PS-R3 baseline: the canonical tables are accepted', () => {
    expect(code(() => cleanImage(image()))).toBe('no error');
    expect(code(() => verifyClean(image()))).toBe('no error');
  });
  const stow = [...ascii('STOWAWAY-SECRET')]; // 15 bytes
  it.each([
    ['DQT with 64 table bytes + 15 extra', { dqt: stow }],
    ['DHT with its symbols + 15 extra', { dht: stow }],
    ['SOF0 with its components + 15 extra', { sof: stow }],
    ['DRI with 4 bytes where it has 2', { dri: stow }],
    ['SOS with its components + 15 extra', { sos: stow }],
  ])('PS-R3 %s is refused by cleanImage and by verifyClean', (_n, extra) => {
    const src = image(extra);
    expect(isRefusal(code(() => cleanImage(src)))).toBe(true);
    expect(isRefusal(code(() => verifyClean(src)))).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Video fixtures (test-only): a minimal movie with one picture track, built box by box
// ---------------------------------------------------------------------------------------------------------------
const full = (type: string, version: number, ...p: Uint8Array[]) => box(type, new Uint8Array([version, 0, 0, 0]), ...p);
const z = (n: number) => new Uint8Array(n);
const w32 = (n: number): Uint8Array => new Uint8Array(u32(n));
const w16 = (n: number): Uint8Array => new Uint8Array(u16(n));

const visualEntry = (child?: Uint8Array) => box('avc1', z(8), w16(0), w16(0), z(4), w32(0), w32(0), w16(1280), w16(720),
  w32(0x00480000), w32(0x00480000), w32(0), w16(1), z(32), w16(24), w16(0xffff), ...(child ? [child] : []));

function trak(handler: string, stbl: Uint8Array | null, o: { hdlrName?: string; entry?: Uint8Array } = {}): Uint8Array {
  const sampleTables = stbl ?? box('stbl',
    full('stsd', 0, w32(1), o.entry ?? visualEntry()),
    full('stts', 0, w32(1), w32(1), w32(1)),
    full('stsc', 0, w32(1), w32(1), w32(1), w32(1)),
    full('stsz', 0, w32(0), w32(1), w32(8)),
    full('stco', 0, w32(1), w32(0)));
  return box('trak',
    full('tkhd', 0, w32(0), w32(0), w32(1), w32(0), w32(600), z(60)),
    box('mdia',
      full('mdhd', 0, w32(0), w32(0), w32(600), w32(600), w16(0x55c4), w16(0)),
      full('hdlr', 0, w32(0), enc(handler), z(12), enc(o.hdlrName ?? '')),
      box('minf', full('vmhd', 0, z(8)), box('dinf', full('dref', 0, w32(1), full('url ', 0))), sampleTables)));
}
const mvhd = () => full('mvhd', 0, w32(0), w32(0), w32(600), w32(600), z(80));

interface Mini { ftypExtra?: Uint8Array; hdlrName?: string; entryChild?: Uint8Array; moovExtra?: Uint8Array[]; afterMoov?: Uint8Array[]; mdat?: Uint8Array }
/** ftyp, mdat, moov (header + one picture track), then whatever follows. Passes verifyVideoClean as built. */
function mini(o: Mini = {}): Uint8Array {
  const ftyp = box('ftyp', enc('isom'), w32(0), enc('isom'), ...(o.ftypExtra ? [o.ftypExtra] : []));
  const track = trak('vide', null, { hdlrName: o.hdlrName, entry: visualEntry(o.entryChild) });
  return concat(ftyp, box('mdat', o.mdat ?? enc('SAMPLE00')), box('moov', mvhd(), track, ...(o.moovExtra ?? [])), ...(o.afterMoov ?? []));
}

/** Cleaned and verified without the secret, or refused with a MediaError. Anything else is a leak. */
function expectRefusedOrScrubbed(src: Uint8Array, secret: string) {
  let out: Uint8Array | null = null;
  const c = code(() => { out = cleanVideo(src); });
  if (c === 'no error') {
    expect({ secretLeft: contains(out!, secret) }).toEqual({ secretLeft: false });
    expect(code(() => verifyVideoClean(out!))).toBe('no error');
  } else {
    expect(isRefusal(c)).toBe(true);
  }
}

describe('PS-R4 wide and skip boxes hold nothing', () => {
  const secret = 'WIDESECRETPAYLOAD';
  const bare = () => mini();
  it('PS-R4 baseline: the empty wide box phones write is accepted', () => {
    expect(code(() => verifyVideoClean(cleanVideo(bare())))).toBe('no error');
  });
  it.each([
    ['a non-empty top-level wide', () => concat(bare(), box('wide', enc(secret)))],
    ['a non-empty wide inside moov', () => mini({ moovExtra: [box('wide', enc(secret))] })],
    ['a top-level skip with content', () => concat(bare(), box('skip', enc(secret)))],
    ['a skip with content inside moov', () => mini({ moovExtra: [box('skip', enc(secret))] })],
  ])('PS-R4 %s: verifyVideoClean throws META_LOCATION and cleanVideo zeroes it', (_n, make) => {
    const src = make();
    expect(code(() => verifyVideoClean(src))).toBe('META_LOCATION');
    const out = cleanVideo(src);
    expect({ secretLeft: contains(out, secret) }).toEqual({ secretLeft: false });
    expect(code(() => verifyVideoClean(out))).toBe('no error');
  });
  it('PS-R4 verifyVideoClean requires a wide box to be empty, even when its content is zero bytes', () => {
    expect(code(() => verifyVideoClean(concat(bare(), box('wide', z(8)))))).toBe('META_LOCATION');
  });
});

describe('PS-R5 kept boxes are checked to their shape, not trusted by type', () => {
  it('PS-R5 baseline: the minimal movie is clean as built', () => {
    expect(code(() => verifyVideoClean(mini()))).toBe('no error');
    expect(code(() => verifyVideoClean(cleanVideo(mini())))).toBe('no error');
  });
  it.each([
    ['ftyp + 24 extra bytes', 'FTYPSECRETEXTRA123456789', () => mini({ ftypExtra: enc('FTYPSECRETEXTRA123456789') })],
    ['a nested uuid box inside the avc1 sample entry', 'NESTEDUUIDSECRET', () => mini({ entryChild: box('uuid', enc('NESTEDUUIDSECRET-payload')) })],
    ['an hdlr name written by an encoder', 'Lavf60.3.100', () => mini({ hdlrName: 'Lavf60.3.100' })],
  ])('PS-R5 %s is refused or zeroed by cleanVideo, and refused by verifyVideoClean as it stands', (_n, secret, make) => {
    const src = make();
    expect(isRefusal(code(() => verifyVideoClean(src)))).toBe(true);
    expectRefusedOrScrubbed(src, secret);
  });
});

describe('PS-R6 a fragmented movie is refused, since its samples are outside the tables', () => {
  const gps = '+35.2-80.8';
  const gpmd = trak('gpmd', box('stbl')); // a timed-metadata track with no sample tables
  const mvex = box('mvex', full('trex', 0, w32(1), w32(1), w32(0), w32(0), w32(0)));
  const moof = box('moof', full('mfhd', 0, w32(1)), box('traf', full('tfhd', 0, w32(2)), full('trun', 0, w32(1), w32(0), w32(gps.length))));
  it.each([
    ['moof + mvex, with a timed-GPS run in the next mdat', () => mini({ moovExtra: [gpmd, mvex], afterMoov: [moof, box('mdat', enc(gps))] })],
    ['mvex alone (the movie declares fragments)', () => mini({ moovExtra: [mvex] })],
    ['a sidx box after moov', () => mini({ afterMoov: [full('sidx', 0, w32(1), w32(600), w32(0), w32(0), w16(0), w16(0))] })],
  ])('PS-R6 %s: cleanVideo throws UNREADABLE and verifyVideoClean throws', (_n, make) => {
    const src = make();
    expect(code(() => cleanVideo(src))).toBe('UNREADABLE');
    expect(isRefusal(code(() => verifyVideoClean(src)))).toBe(true);
  });
});

describe('PS-R8 zeroing samples cannot be made to do quadratic work', () => {
  it('PS-R8 many chunks that all point at the same 1 MB are refused (UNREADABLE) in under a second', () => {
    const chunks = 4000; // the review used 500k; any overlap rule or fill cap rejects this too, and the current code only slows down
    const size = 1 << 20;
    const mdat = new Uint8Array(size + 64);
    const stbl = box('stbl',
      full('stsd', 0, w32(1), box('mebx', z(16))),
      full('stts', 0, w32(1), w32(chunks), w32(1)),
      full('stsc', 0, w32(1), w32(1), w32(1), w32(1)),
      full('stsz', 0, w32(size), w32(chunks)),
      full('stco', 0, w32(chunks), ...new Array<Uint8Array>(chunks).fill(w32(0))));
    const src = mini({ mdat, moovExtra: [trak('meta', stbl)] });
    const t = Date.now();
    const c = code(() => cleanVideo(src));
    const ms = Date.now() - t;
    expect({ c, fast: ms < 1000 }).toEqual({ c: 'UNREADABLE', fast: true });
  });
});

describe('PS-R9 a video over the size cap is refused before it is cleaned', () => {
  it('PS-R9 the cap is exported as MAX_VIDEO_BYTES', () => {
    expect(typeof (media as Record<string, unknown>)['MAX_VIDEO_BYTES']).toBe('number');
  });
  it('PS-R9 processVideo refuses one byte over the cap with UNREADABLE, without cleaning it', async () => {
    const max = (media as Record<string, unknown>)['MAX_VIDEO_BYTES'];
    expect(typeof max).toBe('number'); // red first: the constant does not exist yet, so nothing is allocated
    const real = movie({ bare: true });
    const big = new Uint8Array((max as number) + 1);
    big.set(real); // a real movie followed by zeros: it cleans fine, so only a size check can refuse it
    const readBytes = jest.fn(async () => big);
    expect(await codeAsync(() => processVideo({ uri: 'file:///v.mov', durationMs: 1000 }, { readBytes }))).toBe('UNREADABLE');
  });
});

// ---------------------------------------------------------------------------------------------------------------
describe('PS-R7 the policy is checked at runtime, not trusted', () => {
  const deepFreeze = <T extends object>(o: T): T => {
    for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v);
    return Object.freeze(o);
  };
  const policy = (over: { fields?: Record<string, unknown>; compression?: Record<string, unknown>; top?: Record<string, unknown>; freeze?: boolean; looseFields?: boolean } = {}): MediaPolicy => {
    const p = { ...MEDIA_POLICY, ...over.top, fields: { ...MEDIA_POLICY.fields, ...over.fields }, compression: { ...MEDIA_POLICY.compression, ...over.compression } };
    if (over.looseFields) { // the policy and its compression are frozen; only the fields object is not
      Object.freeze(p.compression);
      return Object.freeze(p) as unknown as MediaPolicy;
    }
    return (over.freeze === false ? p : deepFreeze(p)) as unknown as MediaPolicy;
  };
  const pick = { uri: 'file:///cache/in.jpg' };

  it('PS-R7 baseline: a deeply frozen copy of the shipped policy is accepted', async () => {
    const { m, readBytes } = mockManipulator({ width: 64, height: 48 });
    await expect(processImage(pick, { manipulator: m, readBytes, policy: policy() })).resolves.toMatchObject({ kind: 'image' });
  });

  it.each([
    ['location keep', { fields: { location: 'keep' } }],
    ['camera keep', { fields: { camera: 'keep' } }],
    ['makernote keep', { fields: { makernote: 'keep' } }],
    ['faces keep', { fields: { faces: 'keep' } }],
    ['a rule that is not strip, keep or extract', { fields: { datetime: 'maybe' } }],
    ['an unfrozen policy', { freeze: false }],
    ['an unfrozen fields object', { looseFields: true }],
    ['no version', { top: { version: undefined } }],
    ['version 0', { top: { version: 0 } }],
    ['version NaN', { top: { version: Number.NaN } }],
    ['quality NaN', { compression: { quality: Number.NaN } }],
    ['quality Infinity', { compression: { quality: Number.POSITIVE_INFINITY } }],
    ['quality negative', { compression: { quality: -0.5 } }],
    ['long_edge NaN', { compression: { long_edge: Number.NaN } }],
    ['long_edge zero', { compression: { long_edge: 0 } }],
    ['thumb_target_bytes NaN', { compression: { thumb_target_bytes: Number.NaN } }],
    ['thumb_max_bytes negative infinity', { compression: { thumb_max_bytes: Number.NEGATIVE_INFINITY } }],
  ])('PS-R7 processImage refuses a policy with %s (UNSUPPORTED_POLICY)', async (_n, over) => {
    const { m, readBytes } = mockManipulator({ width: 64, height: 48 });
    expect(await codeAsync(() => processImage(pick, { manipulator: m, readBytes, policy: policy(over) }))).toBe('UNSUPPORTED_POLICY');
  });

  it('PS-R7 processPoster refuses location keep too', async () => {
    const { m, readBytes } = mockManipulator({ width: 64, height: 48 });
    expect(await codeAsync(() => processPoster('file:///cache/frame.jpg', { manipulator: m, readBytes, policy: policy({ fields: { location: 'keep' } }) }))).toBe('UNSUPPORTED_POLICY');
  });

  it('PS-R7 cleanImage and verifyClean refuse a policy that keeps location (UNSUPPORTED_POLICY)', () => {
    const bad = policy({ fields: { location: 'keep' } });
    const src = jpeg(APP0_JFIF, imageData());
    expect(code(() => cleanImage(src, bad))).toBe('UNSUPPORTED_POLICY');
    expect(code(() => verifyClean(src, bad))).toBe('UNSUPPORTED_POLICY');
  });
});

describe('PS-R11 a long chain of Exif pointers ends in a MediaError, never a RangeError', () => {
  /** IFD0 (18 bytes, no next IFD) then hops-1 more, each one entry (0xa005) pointing at the next. Chained IFDs sit 14 bytes apart so 4000 fit one APP1. */
  function chained(hops: number): Uint8Array {
    const at = (k: number) => (k === 0 ? 8 : 26 + 14 * (k - 1));
    const tiff = new Array<number>(at(hops - 1) + 18).fill(0);
    tiff.splice(0, 8, ...ascii('MM'), 0x00, 0x2a, ...u32(8));
    for (let k = 0; k < hops; k++) {
      const entry = [...u16(1), ...u16(0xa005), ...u16(4), ...u32(1), ...u32(k + 1 < hops ? at(k + 1) : 0)];
      tiff.splice(at(k), 14, ...entry);
    }
    return jpeg(APP0_JFIF, seg(0xe1, [...ascii('Exif'), 0, 0, ...tiff]), imageData());
  }
  it('PS-R11 verifyClean on 4000 chained 0xa005 pointers throws a MediaError (not a RangeError, and not a pass)', () => {
    expect(isRefusal(code(() => verifyClean(chained(4000))))).toBe(true);
  });
  it('PS-R11 cleanImage on the same file throws only a MediaError, or returns a file that verifies', () => {
    let out: Uint8Array | null = null;
    const c = code(() => { out = cleanImage(chained(4000)); });
    if (c === 'no error') expect(code(() => verifyClean(out!))).toBe('no error');
    else expect(isRefusal(c)).toBe(true);
  });
  it('PS-R11 a short chain of pointers is still readable (no over-reach)', () => {
    expect(code(() => cleanImage(chained(3)))).toBe('no error');
  });
});

describe('PS-R12 exif_stripped: true cannot be written by hand', () => {
  const dir = __dirname;
  const file = path.join(dir, 'forged.virtual.ts');
  const source = [
    "import { buildMediaSpec, type MediaSpec, type ProcessedImage } from '../pipeline';",
    'export const forged: MediaSpec = { kind: \'image\', mime_type: \'image/jpeg\', width: 1, height: 1, duration_ms: null, byte_size: 1, thumb_byte_size: 1, exif_stripped: true };',
    'export const genuine = (p: ProcessedImage): MediaSpec => buildMediaSpec(p);',
  ].join('\n');

  it('PS-R12 an object literal with exif_stripped: true is a type error, and the value buildMediaSpec returns is not', () => {
    const options: ts.CompilerOptions = {
      strict: true, noEmit: true, skipLibCheck: true, types: [], target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noUncheckedIndexedAccess: true,
    };
    const host = ts.createCompilerHost(options);
    const real = { getSourceFile: host.getSourceFile.bind(host), fileExists: host.fileExists.bind(host), readFile: host.readFile.bind(host) };
    host.fileExists = (f) => f === file || real.fileExists(f);
    host.readFile = (f) => (f === file ? source : real.readFile(f));
    host.getSourceFile = (f, lang, ...rest) => (f === file ? ts.createSourceFile(f, source, lang) : real.getSourceFile(f, lang, ...rest));
    const program = ts.createProgram([file], options, host);
    const sf = program.getSourceFile(file)!;
    const lines = program.getSemanticDiagnostics(sf).map((d) => ({ line: ts.getLineAndCharacterOfPosition(sf, d.start ?? 0).line + 1, code: d.code }));
    expect(lines.some((d) => d.line === 2 && d.code === 2322)).toBe(true); // the forged literal is refused
    expect(lines.filter((d) => d.line === 3)).toEqual([]); // the real producer still type-checks
  }, 60_000);
});
