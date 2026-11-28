// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Pure-TS QuickTime / MP4 metadata cleaner and verifier. No native code
// and no re-encode, so it runs in Expo Go, on Android and on the web.
//
// A phone video is a tree of boxes: ftyp, moov (the tables and the metadata) and mdat (the samples). iPhone writes
// the location in moov/meta (com.apple.quicktime.location.ISO6709) and moov/udta/©xyz; Android writes udta/©xyz,
// Samsung adds a trailer after the last box; GoPro and drones write GPS as timed-metadata or subtitle tracks.
//
// cleanVideo copies the file and keeps only what playback needs: ftyp; in moov the movie header and the picture
// (vide) and sound (soun) tracks, each down to its header, edit list, media header, handler, media info and sample
// tables; the vendor code and compressor name in each sample description are zeroed. Every other box (udta, meta, uuid/XMP, loci, anything unknown) is turned into a `free` box of the SAME
// size with its contents zeroed, so no sample offset moves and nothing is rewritten. A track that isn't picture or
// sound (timed metadata, timecode, text) is freed the same way and its samples in mdat are zeroed, found through
// its own sample tables. Creation and change dates in mvhd, tkhd and mdhd are zeroed (the policy's datetime is
// `extract`: the date comes from the caller, never from the file). Bytes after the last box are zeroed.
//
// verifyVideoClean walks the result again and fails closed with MediaError('META_<GROUP>') if anything outside that
// list is left (every kept box also has its exact length checked, and a fragmented movie is refused): location first, then dates, then software names, then anything else. A file it can't parse fails with 'UNREADABLE', in both
// functions. Error messages never carry bytes or values.
import { MediaError } from './errors';

const fail = (): never => { throw new MediaError('UNREADABLE'); };

const TOP_KEEP = new Set(['ftyp', 'moov', 'mdat']);
const PADDING = new Set(['free', 'skip', 'wide']);
/** A fragmented movie keeps its samples outside the tables, where the cleaner cannot find them to zero (PS-R6): refused. */
const FRAGMENTED = new Set(['moof', 'mvex', 'sidx', 'ssix', 'mfra', 'mfro', 'tfra', 'styp', 'prft']);
// iods, tref and the sample group, subsample and auxiliary-info boxes are not needed to play; they become `free`.
const MOOV_KEEP = new Set(['mvhd', 'trak']);
const TRAK_KEEP = new Set(['tkhd', 'edts', 'mdia']);
const MDIA_KEEP = new Set(['mdhd', 'hdlr', 'minf']);
const MINF_KEEP = new Set(['vmhd', 'smhd', 'hdlr', 'dinf', 'stbl']);
const STBL_KEEP = new Set(['stsd', 'stts', 'ctts', 'cslg', 'stss', 'stps', 'stsc', 'stsz', 'stz2', 'stco', 'co64']);
/** Containers walked into; every other kept box is kept whole (after its exact length is checked). */
const CHILDREN: Record<string, Set<string>> = {
  moov: MOOV_KEEP, trak: TRAK_KEEP, mdia: MDIA_KEEP, minf: MINF_KEEP, stbl: STBL_KEEP, edts: new Set(['elst']), dinf: new Set(['dref']),
};
/** The `ftyp` brands kept (PS-R5). Anything else in a compatible-brand slot is zeroed; an unknown major brand becomes 'isom'. */
const BRANDS = new Set(['isom', 'iso2', 'iso3', 'iso4', 'iso5', 'iso6', 'iso7', 'iso8', 'iso9', 'mp41', 'mp42', 'mp71', 'avc1', 'hvc1', 'hev1', 'av01',
  'qt  ', 'M4V ', 'M4A ', 'M4VH', 'M4VP', 'f4v ', 'dash', 'msdh', 'msix', '3gp4', '3gp5', '3gp6', '3gp7', '3g2a', '3g2b', '3g2c', 'XAVC', 'MSNV', 'NDAS', 'heic', 'mif1']);
const FTYP_ISOM = [0x69, 0x73, 0x6f, 0x6d];
const AV = new Set(['vide', 'soun']);
const DATED = new Set(['mvhd', 'tkhd', 'mdhd']);
/** Box types that can carry a location (or anything else) if they survive. */
const LOCATION_BOXES = new Set(['udta', 'meta', 'uuid', 'loci', '©xyz', 'keys', 'ilst', 'XMP_']);
const LOCATION_MARKERS = ['ISO6709', 'location', '©xyz', 'loci'];

interface Box { type: string; start: number; body: number; end: number }

const u32 = (b: Uint8Array, i: number): number => ((b[i]! << 24) >>> 0) + (b[i + 1]! << 16) + (b[i + 2]! << 8) + b[i + 3]!;
const u64 = (b: Uint8Array, i: number): number => u32(b, i) * 2 ** 32 + u32(b, i + 4);
const type4 = (b: Uint8Array, i: number): string => String.fromCharCode(b[i]!, b[i + 1]!, b[i + 2]!, b[i + 3]!);

const isZero = (b: Uint8Array, from: number, to: number): boolean => { for (let i = from; i < to; i++) if (b[i] !== 0) return false; return true; };

/** The box at `at`, or null if what's there isn't a box that fits before `end`. */
function readBox(b: Uint8Array, at: number, end: number): Box | null {
  if (end - at < 8) return null;
  let size = u32(b, at);
  let body = at + 8;
  if (size === 1) {
    if (end - at < 16) return null;
    size = u64(b, at + 8);
    body = at + 16;
  } else if (size === 0) {
    size = end - at; // to the end of the parent
  }
  if (size < body - at || at + size > end) return null;
  return { type: type4(b, at + 4), start: at, body, end: at + size };
}

function children(b: Uint8Array, parent: Box): Box[] {
  const out: Box[] = [];
  for (let i = parent.body; i < parent.end;) {
    const c = readBox(b, i, parent.end) ?? fail();
    out.push(c);
    i = c.end;
  }
  return out;
}

/** Turns a box into a zero-filled `free` box of the same size (header size fields kept). */
function free(b: Uint8Array, x: Box): void {
  b[x.start + 4] = 0x66; b[x.start + 5] = 0x72; b[x.start + 6] = 0x65; b[x.start + 7] = 0x65; // 'free'
  b.fill(0, x.body, x.end);
}

function topBoxes(b: Uint8Array): { boxes: Box[]; tail: number } {
  const boxes: Box[] = [];
  let i = 0;
  while (i < b.length) {
    // A size-0 box runs to the end of the file; one with an all-zero type is a trailer we already zeroed.
    const x = b.length - i >= 8 && u32(b, i) === 0 && u32(b, i + 4) === 0 ? null : readBox(b, i, b.length);
    if (!x) {
      // Not a box: a vendor trailer (Samsung SEF) or junk. A cut-short mdat or moov is a broken file, not a trailer.
      const t = b.length - i >= 8 ? type4(b, i + 4) : '';
      if (t === 'mdat' || t === 'moov') fail();
      break;
    }
    boxes.push(x);
    i = x.end;
  }
  return { boxes, tail: i };
}

function handlerOf(b: Uint8Array, trak: Box): string | null {
  const mdia = children(b, trak).find((c) => c.type === 'mdia');
  const hdlr = mdia && children(b, mdia).find((c) => c.type === 'hdlr');
  return hdlr && hdlr.end - hdlr.body >= 12 ? type4(b, hdlr.body + 8) : null;
}

function find(b: Uint8Array, parent: Box, path: string[]): Box | undefined {
  let cur: Box | undefined = parent;
  for (const t of path) cur = cur && children(b, cur).find((c) => c.type === t);
  return cur;
}

/** Zeroes every sample of a track in mdat, found through its own tables; fails closed if a table is unreadable. */
function zeroSamples(b: Uint8Array, trak: Box): void {
  const stbl = find(b, trak, ['mdia', 'minf', 'stbl']);
  if (!stbl) return; // no sample tables: no samples
  const kids = children(b, stbl);
  const get = (t: string) => kids.find((c) => c.type === t);
  const stsc = get('stsc'); const stsz = get('stsz'); const stco = get('stco'); const co64 = get('co64');
  const chunkBox = stco ?? co64;
  if (!stsc || !stsz || !chunkBox) {
    if (!stsc && !stsz && !chunkBox) return;
    return fail(); // includes stz2 (compact sizes), which phones don't write for these tracks
  }
  const need = (x: Box, n: number) => { if (x.body + n > x.end) fail(); };
  need(chunkBox, 8);
  const chunks = u32(b, chunkBox.body + 4);
  const width = stco ? 4 : 8;
  need(chunkBox, 8 + chunks * width);
  const chunkOffset = (c: number) => (stco ? u32(b, chunkBox.body + 8 + c * 4) : u64(b, chunkBox.body + 8 + c * 8));
  need(stsz, 12);
  const fixed = u32(b, stsz.body + 4);
  const count = u32(b, stsz.body + 8);
  if (!fixed) need(stsz, 12 + count * 4);
  const sizeOf = (s: number) => (fixed || u32(b, stsz.body + 12 + s * 4));
  need(stsc, 8);
  const runs = u32(b, stsc.body + 4);
  need(stsc, 8 + runs * 12);
  let sample = 0;
  let filled = 0; // PS-R8: samples in one file never overlap, so the bytes zeroed cannot add up to more than the file
  for (let r = 0; r < runs; r++) {
    const first = u32(b, stsc.body + 8 + r * 12) - 1;
    const per = u32(b, stsc.body + 12 + r * 12);
    const last = r + 1 < runs ? u32(b, stsc.body + 8 + (r + 1) * 12) - 1 : chunks;
    if (first < 0 || last > chunks || last < first) fail();
    for (let c = first; c < last && sample < count; c++) {
      let at = chunkOffset(c);
      for (let k = 0; k < per && sample < count; k++, sample++) {
        const n = sizeOf(sample);
        filled += n;
        if (at + n > b.length || filled > b.length) fail();
        b.fill(0, at, at + n);
        at += n;
      }
    }
  }
  if (sample < count) fail();
}

/** Expected body length of a box whose shape is fixed by its own count fields, or null where the type has no fixed shape here. */
function expectedBody(b: Uint8Array, c: Box): number | null {
  const len = c.end - c.body;
  const v = len > 0 ? b[c.body]! : 0;
  const count = (at: number): number => (len >= at + 4 ? u32(b, c.body + at) : -1);
  switch (c.type) {
    case 'mvhd': return v === 1 ? 112 : 100;
    case 'tkhd': return v === 1 ? 96 : 84;
    case 'mdhd': return v === 1 ? 36 : 24;
    case 'vmhd': return 12;
    case 'smhd': return 8;
    case 'cslg': return v === 1 ? 32 : 24;
    case 'stts': case 'ctts': return 8 + count(4) * 8;
    case 'stss': case 'stps': case 'stco': return 8 + count(4) * 4;
    case 'stsc': return 8 + count(4) * 12;
    case 'co64': return 8 + count(4) * 8;
    case 'elst': return 8 + count(4) * (v === 1 ? 20 : 12);
    case 'stsz': return 12 + (count(4) === 0 ? count(8) * 4 : 0);
    case 'stz2': return len >= 12 ? 12 + Math.ceil((u32(b, c.body + 8) * b[c.body + 7]!) / 8) : -1;
    default: return null;
  }
}

/** True if a kept box has exactly the length its own fields say (PS-R5), so nothing rides after its defined content. */
function shapeOk(b: Uint8Array, c: Box): boolean {
  if (c.type === 'hdlr') return c.end - c.body >= 24;
  const want = expectedBody(b, c);
  return want === null || c.end - c.body === want;
}

/** One kept box inside a sample entry: its shape check, and for a container the children allowed inside it. */
interface Rule { ok: (b: Uint8Array, x: Box) => boolean; nested?: Record<string, Rule> }
const exactly = (n: number) => (_b: Uint8Array, x: Box): boolean => x.end - x.body === n;
const anyShape = (): boolean => true;
const WAVE: Record<string, Rule> = {
  frma: { ok: exactly(4) },
  mp4a: { ok: (b, x) => x.end - x.body === 4 && isZero(b, x.body, x.end) },
  esds: { ok: anyShape },
  '\0\0\0\0': { ok: (b, x) => x.end - x.start === 8 && isZero(b, x.start, x.end) }, // the end marker QuickTime writes
};
const VIDEO_CHILDREN: Record<string, Rule> = {
  avcC: { ok: anyShape }, hvcC: { ok: anyShape }, av1C: { ok: anyShape }, vpcC: { ok: anyShape }, dvcC: { ok: anyShape }, dvvC: { ok: anyShape },
  pasp: { ok: exactly(8) }, clap: { ok: exactly(32) }, btrt: { ok: exactly(12) }, fiel: { ok: exactly(2) }, clli: { ok: exactly(4) }, mdcv: { ok: exactly(24) },
  colr: { ok: (b, x) => x.end - x.body >= 4 && ((type4(b, x.body) === 'nclx' && x.end - x.body === 11) || (type4(b, x.body) === 'nclc' && x.end - x.body === 10)) },
};
const AUDIO_CHILDREN: Record<string, Rule> = {
  esds: { ok: anyShape }, dac3: { ok: anyShape }, dec3: { ok: anyShape }, dOps: { ok: anyShape }, chan: { ok: anyShape }, btrt: { ok: exactly(12) },
  wave: { ok: anyShape, nested: WAVE },
};

/** Fields in a sample entry before its child boxes: 78 bytes for a picture; 28, 44 or 64 for sound (version 0, 1, 2). */
function entryFields(b: Uint8Array, e: Box, handler: string): number {
  if (handler === 'vide') return 78;
  if (e.end - e.body < 10) return fail();
  const version = (b[e.body + 8]! << 8) | b[e.body + 9]!;
  return version === 0 ? 28 : version === 1 ? 44 : version === 2 ? 64 : fail();
}

/**
 * Walks the child boxes in [from, to): each must be an allowed one of the right shape, or a zeroed `free`.
 * With `apply`, a child that isn't is turned into a zeroed `free`. Returns true if every child was fine as it stood.
 */
function sweepChildren(b: Uint8Array, from: number, to: number, allowed: Record<string, Rule>, apply: boolean): boolean {
  let clean = true;
  for (let i = from; i < to;) {
    const x = readBox(b, i, to) ?? fail();
    const rule = allowed[x.type];
    const pad = x.type === 'free' && isZero(b, x.body, x.end);
    let fine = pad || (rule !== undefined && rule.ok(b, x));
    if (fine && rule?.nested) fine = sweepChildren(b, x.body, x.end, rule.nested, false);
    if (!fine) {
      clean = false;
      if (apply) {
        if (rule?.nested && rule.ok(b, x)) sweepChildren(b, x.body, x.end, rule.nested, true);
        else free(b, x);
      }
    }
    i = x.end;
  }
  return clean;
}

function entriesChildren(b: Uint8Array, stsd: Box, handler: string, apply: boolean): boolean {
  const allowed = handler === 'vide' ? VIDEO_CHILDREN : AUDIO_CHILDREN;
  let clean = true;
  for (const e of sampleEntries(b, stsd)) {
    const from = e.body + entryFields(b, e, handler);
    if (from > e.end) return fail();
    if (!sweepChildren(b, from, e.end, allowed, apply)) clean = false;
  }
  return clean;
}

/** The ftyp brands: [offset of each 4-byte brand, from the major brand on]; the minor version at +4 is not a brand. */
function brandSlots(c: Box): number[] {
  const len = c.end - c.body;
  if (len < 8 || (len - 8) % 4 !== 0) return fail();
  const out = [c.body];
  for (let o = c.body + 8; o < c.end; o += 4) out.push(o);
  return out;
}

function cleanFtyp(b: Uint8Array, c: Box): void {
  const slots = brandSlots(c);
  if (!BRANDS.has(type4(b, slots[0]!))) b.set(FTYP_ISOM, slots[0]!);
  for (const o of slots.slice(1)) if (!BRANDS.has(type4(b, o))) b.fill(0, o, o + 4);
}

function ftypClean(b: Uint8Array, c: Box): boolean {
  const slots = brandSlots(c);
  return BRANDS.has(type4(b, slots[0]!)) && slots.slice(1).every((o) => BRANDS.has(type4(b, o)) || isZero(b, o, o + 4));
}

/** hdlr: version and flags, a pre-defined field, the handler type, 12 reserved bytes, then a name. Only the type stays. */
function cleanHdlr(b: Uint8Array, c: Box): void {
  b.fill(0, c.body + 4, c.body + 8);
  b.fill(0, c.body + 12, c.end);
}
const hdlrClean = (b: Uint8Array, c: Box): boolean => isZero(b, c.body + 4, c.body + 8) && isZero(b, c.body + 12, c.end);

/** dref: only self-contained url / alias entries, with nothing after their flags (a path would name where the file was). */
const DREF_ENTRIES = new Set(['url ', 'alis']);
function drefEntries(b: Uint8Array, c: Box): Box[] {
  if (c.end - c.body < 8) return fail();
  const out: Box[] = [];
  let i = c.body + 8;
  for (let k = u32(b, c.body + 4); k > 0; k--) { const e = readBox(b, i, c.end) ?? fail(); out.push(e); i = e.end; }
  if (i !== c.end) fail();
  return out;
}
function cleanDref(b: Uint8Array, c: Box): void {
  for (const e of drefEntries(b, c)) {
    if (!DREF_ENTRIES.has(e.type) || e.end - e.body < 4) free(b, e);
    else b.fill(0, e.body + 4, e.end);
  }
}
const drefClean = (b: Uint8Array, c: Box): boolean => drefEntries(b, c).every((e) => (e.type === 'free' && isZero(b, e.body, e.end)) || (DREF_ENTRIES.has(e.type) && e.end - e.body >= 4 && isZero(b, e.body + 4, e.end)));

/** The padding boxes hold nothing: `free` and `skip` are all zero, `wide` is exactly its 8-byte header (PS-R4). */
function paddingHoldsNothing(b: Uint8Array, c: Box): boolean {
  return c.type === 'wide' ? c.end - c.start === 8 : isZero(b, c.body, c.end);
}

function zeroDates(b: Uint8Array, x: Box): void {
  const v = b[x.body];
  const n = v === 1 ? 16 : 8;
  if (x.body + 4 + n > x.end) fail();
  b.fill(0, x.body + 4, x.body + 4 + n);
}

/** The sample entries in an stsd box. */
function sampleEntries(b: Uint8Array, stsd: Box): Box[] {
  if (stsd.body + 8 > stsd.end) fail();
  const out: Box[] = [];
  const n = u32(b, stsd.body + 4);
  for (let i = stsd.body + 8, k = 0; k < n; k++) {
    const e = readBox(b, i, stsd.end) ?? fail();
    out.push(e);
    i = e.end;
    if (k === n - 1 && i !== stsd.end) fail(); // nothing after the last entry
  }
  if (n === 0 && stsd.body + 8 !== stsd.end) fail();
  return out;
}

// In a sample entry, counted from the end of its 8-byte header: QuickTime's 4-byte vendor ('appl', 'FFMP') at 12, and for pictures
// the 32-byte compressor name at 42 ("H.264", "Lavc60 libx264"). Both name the software that wrote the file.
const VENDOR = [12, 16] as const;
const COMPRESSOR = [42, 74] as const;

function softwareRanges(b: Uint8Array, stsd: Box, handler: string): [number, number][] {
  const out: [number, number][] = [];
  for (const e of sampleEntries(b, stsd)) {
    const at = e.body;
    if (e.end - at >= VENDOR[1]) out.push([at + VENDOR[0], at + VENDOR[1]]);
    if (handler === 'vide' && e.end - at >= COMPRESSOR[1]) out.push([at + COMPRESSOR[0], at + COMPRESSOR[1]]);
  }
  return out;
}

function cleanContainer(b: Uint8Array, parent: Box, handler = ''): void {
  const keep = CHILDREN[parent.type]!;
  for (const c of children(b, parent)) {
    if (FRAGMENTED.has(c.type)) fail();
    if (PADDING.has(c.type)) { if (!paddingHoldsNothing(b, c)) free(b, c); continue; }
    if (!keep.has(c.type)) { free(b, c); continue; }
    if (c.type === 'trak' && !AV.has(handlerOf(b, c) ?? '')) {
      zeroSamples(b, c);
      free(b, c);
      continue;
    }
    if (!shapeOk(b, c)) fail();
    if (DATED.has(c.type)) zeroDates(b, c);
    if (c.type === 'hdlr') cleanHdlr(b, c);
    if (c.type === 'dref') cleanDref(b, c);
    if (c.type === 'stsd') {
      for (const [from, to] of softwareRanges(b, c, handler)) b.fill(0, from, to);
      entriesChildren(b, c, handler, true);
    }
    if (CHILDREN[c.type]) cleanContainer(b, c, c.type === 'trak' ? handlerOf(b, c)! : handler);
  }
}

/** A cleaned copy of a QuickTime / MP4 file. Throws MediaError('UNREADABLE') if it can't be read. Never changes `src` unless `inPlace` is set (the caller owns the buffer). */
export function cleanVideo(src: Uint8Array, opts: { inPlace?: boolean } = {}): Uint8Array {
  const b = opts.inPlace ? src : src.slice();
  const { boxes, tail } = topBoxes(b);
  const moovs = boxes.filter((x) => x.type === 'moov');
  if (moovs.length !== 1 || boxes.some((x) => FRAGMENTED.has(x.type))) fail();
  for (const x of boxes) {
    if (x.type === 'moov') cleanContainer(b, x);
    else if (x.type === 'ftyp') cleanFtyp(b, x);
    else if (x.type === 'wide') { if (!paddingHoldsNothing(b, x)) free(b, x); }
    else if (!TOP_KEEP.has(x.type)) free(b, x);
  }
  b.fill(0, tail);
  return b;
}

type Group = 'location' | 'datetime' | 'software' | 'other';

function includes(b: Uint8Array, from: number, to: number, s: string): boolean {
  const first = s.charCodeAt(0);
  outer: for (let i = from; i + s.length <= to; i++) {
    if (b[i] !== first) continue;
    for (let j = 1; j < s.length; j++) if (b[i + j] !== s.charCodeAt(j)) continue outer;
    return true;
  }
  return false;
}

function check(b: Uint8Array, parent: Box, found: Set<Group>, handler = ''): void {
  const keep = CHILDREN[parent.type]!;
  for (const c of children(b, parent)) {
    if (FRAGMENTED.has(c.type)) fail();
    if (PADDING.has(c.type)) {
      if (!paddingHoldsNothing(b, c)) found.add(c.type === 'free' ? 'other' : 'location');
      continue;
    }
    if (!keep.has(c.type)) { found.add(LOCATION_BOXES.has(c.type) ? 'location' : 'other'); continue; }
    if (c.type === 'trak' && !AV.has(handlerOf(b, c) ?? '')) { found.add('location'); continue; }
    if (!shapeOk(b, c)) fail();
    if (DATED.has(c.type)) {
      const n = b[c.body] === 1 ? 16 : 8;
      if (b.subarray(c.body + 4, Math.min(c.end, c.body + 4 + n)).some((x) => x !== 0)) found.add('datetime');
    }
    if (c.type === 'hdlr' && !hdlrClean(b, c)) found.add('software');
    if (c.type === 'dref' && !drefClean(b, c)) found.add('location');
    if (c.type === 'stsd') {
      if (softwareRanges(b, c, handler).some(([from, to]) => b.subarray(from, to).some((x) => x !== 0))) found.add('software');
      if (!entriesChildren(b, c, handler, false)) found.add('other');
    }
    if (CHILDREN[c.type]) check(b, c, found, c.type === 'trak' ? handlerOf(b, c)! : handler);
  }
}

/** Fails closed with META_LOCATION / META_DATETIME / META_OTHER if anything but playback data is left. */
export function verifyVideoClean(b: Uint8Array): void {
  const { boxes, tail } = topBoxes(b);
  const moovs = boxes.filter((x) => x.type === 'moov');
  if (moovs.length !== 1 || boxes.some((x) => FRAGMENTED.has(x.type))) fail();
  const found = new Set<Group>();
  for (const x of boxes) {
    if (x.type === 'moov') {
      check(b, x, found);
      if (LOCATION_MARKERS.some((m) => includes(b, x.body, x.end, m))) found.add('location');
    } else if (x.type === 'ftyp') {
      if (!ftypClean(b, x)) found.add('other');
    } else if (PADDING.has(x.type)) {
      if (!paddingHoldsNothing(b, x)) found.add(x.type === 'free' ? 'other' : 'location');
    } else if (!TOP_KEEP.has(x.type)) {
      found.add(LOCATION_BOXES.has(x.type) ? 'location' : 'other');
    }
  }
  if (b.subarray(tail).some((v) => v !== 0)) found.add('location'); // a trailer can carry anything; Samsung's carries location
  for (const g of ['location', 'datetime', 'software', 'other'] as const) {
    if (found.has(g)) throw new MediaError(`META_${g.toUpperCase()}` as 'META_LOCATION' | 'META_DATETIME' | 'META_SOFTWARE' | 'META_OTHER');
  }
}

/** video/quicktime for a QuickTime brand ('qt  ') or no ftyp at all; video/mp4 for every MP4 brand. */
export function videoMimeType(b: Uint8Array): 'video/quicktime' | 'video/mp4' {
  const first = readBox(b, 0, b.length);
  if (first?.type === 'ftyp' && first.end - first.body >= 4) return type4(b, first.body) === 'qt  ' ? 'video/quicktime' : 'video/mp4';
  return 'video/quicktime';
}
