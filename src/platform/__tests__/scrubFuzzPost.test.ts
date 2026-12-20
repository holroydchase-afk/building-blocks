// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FUZZ-POST-1..6 scrubForLog post-build tests (qa-tdd, 2026-12-20), written from what the fuzz-hardening diff revealed: the JWT
// regex was swapped for a hand-written linear scan, the value budget changed meaning, digit runs now count any script, and
// boxed primitives, empty containers and holes take new paths. Seeded and deterministic (mulberry32, no dependency).
import { scrubForLog } from '..';

type Rand = () => number;
function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T;

describe('FUZZ-POST-1 the linear JWT scan finds exactly what the old JWT pattern found', () => {
  // The pattern the build replaced. The scan must hide the same spans, no more and no fewer.
  const OLD_JWT = /\beyJ[\w-]*\.[\w-]+(?:\.[\w-]*)?/g;
  // Pieces chosen so no other pattern can fire: no digits, no at sign, no "=", no key words, no provider prefixes.
  const PIECES = ['eyJ', 'eyJ', 'ey', 'J', '-', '-', '.', '.', '..', '_', 'a', 'b', 'Q', ' ', '/', '\u00e9', 'xeyJ', '-eyJ'];
  it('3000 seeded strings built from JWT-ish pieces', () => {
    const r = mulberry32(38560);
    const failures: string[] = [];
    for (let i = 0; i < 3000; i++) {
      const s = Array.from({ length: 1 + Math.floor(r() * 24) }, () => pick(r, PIECES)).join('');
      const want = s.replace(OLD_JWT, '[redacted]');
      const got = scrubForLog(s);
      if (got !== want) failures.push(`${JSON.stringify(s)}: want ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
    }
    expect(failures.slice(0, 10)).toEqual([]);
  });
  it.each([
    ['two segments', 'eyJhb.payload', '[redacted]'],
    ['three segments', 'eyJhb.pay.sig', '[redacted]'],
    ['empty third segment', 'eyJhb.pay.', '[redacted]'],
    ['empty second segment is not a JWT', 'eyJhb..sig', 'eyJhb..sig'],
    ['after a dash', 'id-eyJhb.pay.sig', 'id-[redacted]'],
    ['after a letter is not a JWT start', 'xeyJhb.pay', 'xeyJhb.pay'],
    ['a fourth segment stays', 'eyJa.b.c.tail', '[redacted].tail'],
    ['two JWTs in one dotted run', 'eyJa.b.c.eyJd.e', '[redacted].[redacted]'],
  ])('%s', (_label, input, want) => {
    expect(scrubForLog(input)).toBe(want);
  });
});

describe('FUZZ-POST-2 the value budget: under it nothing is cut, over it the rest is cut and nothing leaks', () => {
  it('a list of 9,000 numbers is printed in full', () => {
    const out = scrubForLog(Array.from({ length: 9000 }, (_, i) => i % 1000));
    expect(out).not.toMatch(/truncated/);
    expect(out.split(',')).toHaveLength(9000);
  });
  it('a list of 11,000 numbers is cut with a marker', () => {
    expect(scrubForLog(Array.from({ length: 11_000 }, () => 7))).toMatch(/"\[truncated\]"\]$/);
  });
  it('1,000 records of three fields are printed in full', () => {
    const out = scrubForLog(Array.from({ length: 1000 }, (_, i) => ({ id: i, note: 'aloe', ok: true })));
    expect(out).not.toMatch(/truncated/);
    expect(out.match(/"note":"aloe"/g)).toHaveLength(1000);
  });
  it('sensitive values past the budget are cut, never printed', () => {
    const rows = Array.from({ length: 6000 }, (_, i) => ({ password: `qpastbudget${i % 10}`, note: 'aloe' }));
    const out = scrubForLog(rows);
    expect(out).toMatch(/truncated/);
    expect(out).not.toMatch(/qpastbudget/);
  });
  it('an object past the budget gets a truncated entry, and its sensitive keys stay hidden', () => {
    const o: Record<string, string> = {};
    for (let i = 0; i < 12_000; i++) o[i % 2 ? `k${i}` : `token${i}`] = i % 2 ? 'aloe' : 'qobjsecret';
    const out = scrubForLog(o);
    expect(out).toMatch(/"\[truncated\]":"\[truncated\]"\}$/);
    expect(out).not.toMatch(/qobjsecret/);
  });
});

describe('FUZZ-POST-3 digit runs in any script: the 8 and 9 boundary', () => {
  const zeros: Array<[string, number]> = [['ASCII', 0x30], ['fullwidth', 0xff10], ['Arabic-Indic', 0x660], ['Devanagari', 0x966], ['Bengali', 0x9e6], ['Thai', 0xe50]];
  const inScript = (s: string, zero: number) => s.replace(/\d/g, (d) => String.fromCodePoint(zero + Number(d)));
  it.each(zeros)('%s: 8 digits stay, 9 digits go', (_name, zero) => {
    const eight = inScript('12345678', zero);
    const nine = inScript('123456789', zero);
    expect(scrubForLog(`ref ${nine} end`)).toBe('ref [redacted] end');
    expect(scrubForLog(`ref ${eight} end`)).not.toMatch(/redacted/);
  });
  it('a run that mixes scripts counts every digit (4 ASCII + 5 Arabic-Indic)', () => {
    expect(scrubForLog('1234\u0665\u0666\u0667\u0668\u0669')).toBe('[redacted]');
  });
  it('mathematical bold digits are folded and counted', () => {
    expect(scrubForLog('\u{1d7cf}\u{1d7d0}\u{1d7d1}\u{1d7d2}\u{1d7d3}\u{1d7d4}\u{1d7d5}\u{1d7d6}\u{1d7d7}')).toBe('[redacted]');
  });
  it('a negative 10-digit number, boxed numbers and boxed bigints are hidden', () => {
    expect(scrubForLog(-1234567890)).toBe('-[redacted]');
    expect(scrubForLog(new Number(1234567890))).toBe('[redacted]');
    expect(scrubForLog(Object(12345678901n))).toBe('[redacted]');
    expect(scrubForLog({ n: new Number(12345678) })).toBe('{"n":12345678}');
  });
});

describe('FUZZ-POST-4 empty and missing values', () => {
  it.each([
    ['undefined', undefined, 'undefined'],
    ['null', null, 'null'],
    ['empty string', '', ''],
    ['empty array', [], '[]'],
    ['empty object', {}, '{}'],
    ['null-prototype object', Object.create(null), '{}'],
    ['empty Map', new Map(), '{}'],
    ['empty Set', new Set(), '[]'],
    ['empty boxed string', new String(''), '""'],
    ['empty byte array', new Uint8Array(0), '"[binary 0 bytes]"'],
    ['holes in a sparse array', Object.assign(new Array<unknown>(3), { 1: 'a' }), '[undefined,"a",undefined]'],
    ['an Error with no message', new Error(), '{"name":"Error","message":""}'],
  ])('%s', (_label, v, want) => {
    expect(scrubForLog(v)).toBe(want);
  });
});

describe('FUZZ-POST-5 key names: the plain reading does not hide ordinary keys', () => {
  it.each(['note', 'title', 'items', 'encoded', 'latitudeNote', 'item10', 'pinned', 'session'.slice(0, 4), 'caf\u00e9', '\u65e5\u672c'])('%s is kept', (k) => {
    expect(scrubForLog({ [k]: 'aloe' })).toContain('"aloe"');
  });
});

describe('FUZZ-POST-6 the output is folded to its compatibility form (documented)', () => {
  it('fullwidth letters and ligatures print plain, ordinary text is unchanged', () => {
    expect(scrubForLog('\uff21\uff22\uff23 \ufb01ne')).toBe('ABC fine');
    expect(scrubForLog('Saved 3 items, caf\u00e9')).toBe('Saved 3 items, caf\u00e9');
  });
});

describe('BUG-1 digit runs split by Unicode dashes are hidden like runs split by "-"', () => {
  // The docs promise runs "split by spaces, dashes, dots or brackets". Text pasted from a word processor or a phone's
  // contact card carries the typographic dashes, which NFKC does not fold to "-".
  it.each([
    ['hyphen U+2010', '\u2010'],
    ['non-breaking hyphen U+2011', '\u2011'],
    ['figure dash U+2012', '\u2012'],
    ['en dash U+2013', '\u2013'],
    ['em dash U+2014', '\u2014'],
    ['minus sign U+2212', '\u2212'],
  ])('a card number grouped with a %s', (_label, dash) => {
    const card = ['4111', '1111', '1111', '1111'].join(dash);
    const out = scrubForLog(`card ${card} ok`);
    expect(out).toBe('card [redacted] ok');
  });
  it('a phone number with en dashes', () => {
    expect(scrubForLog('call 555\u2013123\u20134567 now')).toBe('call [redacted] now');
  });
});

describe('BUG-2 an array item that throws while read costs only its own place', () => {
  // Docs: "A part that throws while being read ... is replaced by "[unreadable]" and costs only its own place; the rest of
  // the value is still printed." Object getters keep that promise; array index getters lost the whole array.
  it('the items around a throwing index getter are still printed', () => {
    const a: unknown[] = ['aloe-before', 'x', 'aloe-after'];
    Object.defineProperty(a, 1, { get() { throw new Error('qboom'); }, enumerable: true });
    expect(scrubForLog({ list: a })).toBe('{"list":["aloe-before","[unreadable]","aloe-after"]}');
  });
  it('an array proxy whose get throws for one index keeps the other items', () => {
    const p = new Proxy(['aloe-0', 'aloe-1', 'aloe-2'], { get: (t, k, rcv) => { if (k === '1') throw new Error('qboom'); return Reflect.get(t, k, rcv); } });
    expect(scrubForLog(p)).toBe('["aloe-0","[unreadable]","aloe-2"]');
  });
});

describe('BUG-3 boxed primitives are recognised by what they are, not by their Symbol.toStringTag', () => {
  // The build picks the boxed-primitive path from Object.prototype.toString, which a Symbol.toStringTag can change.
  it('a boxed string with another tag still prints as its scrubbed value, never one key per character', () => {
    const boxed = Object.assign(new String('pat@example.org'), { [Symbol.toStringTag]: 'Plain' });
    const out = scrubForLog({ note: boxed });
    expect(out).not.toMatch(/"0":/);
    expect(out.replace(/[",{}:\d]/g, '')).not.toContain('pat@example.org');
    expect(out).not.toContain('example');
  });
  it('a plain object that calls itself a String is printed as an object, not lost', () => {
    expect(scrubForLog({ [Symbol.toStringTag]: 'String', note: 'aloe-kept' })).toBe('{"note":"aloe-kept"}');
  });
  it('a plain object that calls itself an ArrayBuffer is printed as an object', () => {
    expect(scrubForLog({ [Symbol.toStringTag]: 'ArrayBuffer', note: 'aloe-kept' })).toBe('{"note":"aloe-kept"}');
  });
});

describe('BUG-4 a 1 that stands for both i and l in one key name is still read as a swap', () => {
  // The build reads every 1 as i, then every 1 as l; "credential" needs one of each.
  it('cr3d3nt1a1, CR3D3NT1A1, userCred3nt1a1s and x-cr3dent1a1 hide their values', () => {
    for (const k of ['cr3d3nt1a1', 'CR3D3NT1A1', 'userCred3nt1a1s', 'x-cr3dent1a1']) {
      const out = scrubForLog({ [k]: 'qleetsecret', keep: 'aloe' });
      expect([k, out.includes('qleetsecret')]).toEqual([k, false]);
      expect(out).toContain('"aloe"');
    }
  });
});
