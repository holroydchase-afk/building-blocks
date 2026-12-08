// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-53..CL-54 randomCode (written first, red, by qa-tdd 2026-11-28). Contract, src/app-kit/randomCode.ts:
//   CL-53 randomCode(length, alphabet, bytes = randomBytes from '../platform'): string, unbiased (reject bytes >= floor(256/n)*n, draw more);
//         RangeError for length < 1 or > 128, an alphabet shorter than 2, longer than 256 or with duplicate characters.
//   CL-54 CODE_ALPHABET and normalizeCode(input, alphabet = CODE_ALPHABET): trim, uppercase, drop characters outside the alphabet.
import { CODE_ALPHABET, normalizeCode, randomCode } from '../randomCode';

/** A byte source that serves a fixed script, then zeros forever. */
const scripted = (script: number[]) => {
  let i = 0; const asked: number[] = [];
  const fn = (n: number): Uint8Array => { asked.push(n); const out = new Uint8Array(n); for (let k = 0; k < n; k++) out[k] = i < script.length ? script[i++]! : 0; return out; };
  return Object.assign(fn, { asked, used: () => i });
};
/** Serves `first` as the very first byte it ever hands out and `filler` for every byte after. */
const firstThen = (first: number, filler: number) => {
  let served = false;
  return (n: number): Uint8Array => { const out = new Uint8Array(n).fill(filler); if (!served && n > 0) { out[0] = first; served = true; } return out; };
};
const wide = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(0x100 + i)).join('');

describe('CL-54 CODE_ALPHABET', () => {
  it('CL-54.1 is the look-alike-free set, with no duplicates', () => {
    expect(CODE_ALPHABET).toBe('ABCDEFGHJKMNPQRSTVWXYZ23456789');
    for (const ch of ['0', 'O', '1', 'I', 'L', 'U']) expect(CODE_ALPHABET.includes(ch)).toBe(false);
    expect(new Set(CODE_ALPHABET).size).toBe(CODE_ALPHABET.length);
  });
});

describe('CL-53 randomCode output', () => {
  it('CL-53.1 maps accepted bytes by modulo into the alphabet, in order', () => {
    // alphabet of 10: limit = floor(256/10)*10 = 250. Bytes 0..9 map to themselves, 13 -> 3, 249 -> 9.
    expect(randomCode(4, '0123456789', scripted([0, 9, 13, 249]))).toBe('0939');
  });

  it('CL-53.2 rejects bytes at or above the limit and draws more', () => {
    // 250..255 are rejected for a 10-char alphabet, 249 is the last accepted.
    expect(randomCode(3, '0123456789', scripted([250, 255, 5, 251, 249, 254, 0]))).toBe('590');
  });

  it('CL-53.3 limit boundary for the 30-char alphabet: 240 is rejected (floor(256/30)*30 = 240), 239 accepted', () => {
    expect(randomCode(1, CODE_ALPHABET, scripted([240, 241, 255, 239]))).toBe(CODE_ALPHABET[239 % 30]);
    expect(randomCode(1, CODE_ALPHABET, scripted([0]))).toBe(CODE_ALPHABET[0]);
  });

  it('CL-53.4 a power-of-two alphabet rejects nothing: byte 255 is used', () => {
    expect(randomCode(1, wide(256), scripted([255]))).toBe(wide(256)[255]);
    expect(randomCode(1, 'abcdefgh', scripted([255]))).toBe('h');
  });

  it('CL-53.5 a 2-char alphabet (the smallest) works and uses every byte', () => {
    expect(randomCode(4, 'ab', scripted([0, 1, 254, 255]))).toBe('abab');
  });

  it('CL-53.6 the largest alphabet (256) is allowed', () => {
    expect(randomCode(2, wide(256), scripted([0, 255]))).toBe(wide(256)[0]! + wide(256)[255]!);
  });

  it('CL-53.7 length 1 and length 128 (the bounds) give exactly that many characters', () => {
    expect(randomCode(1, CODE_ALPHABET, scripted([0])).length).toBe(1);
    expect(randomCode(128, CODE_ALPHABET, scripted(Array(128).fill(1) as number[])).length).toBe(128);
  });

  it.each([['0123456789'], [CODE_ALPHABET], ['abc'], ['abcdefghijklm']])('CL-53.8 bias: for alphabet %p every first byte 0..255 is accepted below the limit and rejected at or above it', (alpha) => {
    const limit = Math.floor(256 / alpha.length) * alpha.length;
    const filler = 1;
    for (let b = 0; b < 256; b++) {
      const expected = b < limit ? alpha[b % alpha.length] : alpha[filler % alpha.length];
      expect({ b, got: randomCode(1, alpha, firstThen(b, filler)) }).toEqual({ b, got: expected });
    }
  });

  it('CL-53.9 a source that returns fewer bytes than asked is asked again, without looping forever', () => {
    let calls = 0;
    const stingy = (_n: number): Uint8Array => { calls += 1; if (calls > 1000) throw new Error('stuck'); return new Uint8Array([7]); };
    expect(randomCode(3, '0123456789', stingy)).toBe('777');
  });

  it('CL-53.10 a source that only ever returns rejected bytes ends: it throws its own error and never runs away (spec gap QA-R2)', () => {
    let calls = 0;
    const allRejected = (n: number): Uint8Array => { calls += 1; if (calls > 10_000) throw new Error('runaway'); return new Uint8Array(n).fill(255); };
    let message = 'returned';
    try { randomCode(2, '0123456789', allRejected); } catch (e) { message = (e as Error).message; }
    expect(message).not.toBe('runaway');
    expect(calls).toBeLessThanOrEqual(10_000);
  });

  it('CL-53.11 does not mutate the byte buffer it was given', () => {
    const buf = new Uint8Array([1, 2, 3, 4]);
    const copy = Array.from(buf);
    randomCode(4, '0123456789', () => buf);
    expect(Array.from(buf)).toEqual(copy);
  });

  it('CL-53.12 the default source is the platform randomBytes: output is in the alphabet and two codes differ', () => {
    const a = randomCode(12, CODE_ALPHABET); const b = randomCode(12, CODE_ALPHABET);
    expect(a).toMatch(new RegExp('^[' + CODE_ALPHABET + ']{12}$'));
    expect(a).not.toBe(b);
  });

  it('CL-53.13 never calls Math.random', () => {
    const spy = jest.spyOn(Math, 'random');
    randomCode(8, CODE_ALPHABET);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('CL-53.14 a throwing byte source propagates (the caller owns the failure) and no partial code is returned', () => {
    expect(() => randomCode(4, CODE_ALPHABET, () => { throw new Error('no entropy'); })).toThrow('no entropy');
  });

  it('CL-53.15 a source that returns an empty array every time ends without hanging (throws, spec gap QA-R2)', () => {
    let calls = 0;
    const empty = (): Uint8Array => { calls += 1; if (calls > 10_000) throw new Error('runaway'); return new Uint8Array(0); };
    let message = 'returned';
    try { randomCode(2, '0123456789', empty); } catch (e) { message = (e as Error).message; }
    expect(message).not.toBe('runaway');
  });

  it('CL-53.16 the draw count is small for a normal source: 12 characters need only a handful of calls', () => {
    let calls = 0;
    randomCode(12, CODE_ALPHABET, (n) => { calls += 1; return new Uint8Array(n).fill(3); });
    expect(calls).toBeLessThanOrEqual(12);
  });
});

describe('CL-53 randomCode RangeErrors', () => {
  const src = () => scripted([0]);
  it.each([0, -1, 129, 1000, NaN, 1.5, Infinity, -Infinity])('CL-53.20 length %p throws RangeError', (n) => {
    expect(() => randomCode(n, CODE_ALPHABET, src())).toThrow(RangeError);
  });
  it.each(['', 'a', 'aa', 'abca', 'ABCDEFGHJKMNPQRSTVWXYZ23456789A'])('CL-53.21 alphabet %p throws RangeError', (a) => {
    expect(() => randomCode(4, a, src())).toThrow(RangeError);
  });
  it('CL-53.22 an alphabet longer than 256 throws RangeError', () => {
    expect(() => randomCode(4, wide(257), src())).toThrow(RangeError);
  });
  it('CL-53.23 a huge alphabet (100000 chars) throws RangeError quickly', () => {
    expect(() => randomCode(4, 'x'.repeat(100_000), src())).toThrow(RangeError);
  });
  it('CL-53.24 validation happens before any byte is drawn', () => {
    const s = scripted([0]);
    expect(() => randomCode(0, CODE_ALPHABET, s)).toThrow(RangeError);
    expect(() => randomCode(4, 'aa', s)).toThrow(RangeError);
    expect(s.asked.length).toBe(0);
  });
  it('CL-53.25 case differs means different characters (a and A are not duplicates)', () => {
    expect(randomCode(2, 'aA', scripted([0, 1]))).toBe('aA');
  });
  it('CL-53.26 the bounds themselves are valid: length 1 and 128, alphabet 2 and 256', () => {
    expect(() => randomCode(1, 'ab', scripted([0]))).not.toThrow();
    expect(() => randomCode(128, wide(256), scripted([0]))).not.toThrow();
  });
});

describe('CL-54 normalizeCode', () => {
  it('CL-54.2 trims, uppercases and drops characters outside the alphabet', () => {
    expect(normalizeCode('  abc-234 \n')).toBe('ABC234');
    expect(normalizeCode('ab cd ef')).toBe('ABCDEF');
  });
  it('CL-54.3 drops look-alike characters the alphabet leaves out (0, O, 1, I, L, U)', () => {
    expect(normalizeCode('0O1ILU')).toBe('');
    expect(normalizeCode('a0b1')).toBe('AB');
  });
  it('CL-54.4 empty and whitespace-only input give an empty string', () => {
    expect(normalizeCode('')).toBe('');
    expect(normalizeCode('   \t')).toBe('');
  });
  it('CL-54.5 a custom alphabet is used for the filter', () => {
    expect(normalizeCode('x-1-2-9', '0123456789')).toBe('129');
    expect(normalizeCode('abc', 'ABC')).toBe('ABC');
  });
  it('CL-54.6 a generated code is already normal (round trip)', () => {
    const code = randomCode(16, CODE_ALPHABET);
    expect(normalizeCode(code)).toBe(code);
    expect(normalizeCode(code.toLowerCase())).toBe(code);
  });
  it('CL-54.7 non-string input (undefined, null, a number) does not throw and gives an empty string', () => {
    for (const v of [undefined, null, 42, {}, []]) {
      expect(() => normalizeCode(v as unknown as string)).not.toThrow();
      expect(normalizeCode(v as unknown as string)).toBe('');
    }
  });
  it('CL-54.8 full-width and accented letters are dropped, not folded in; the Turkish dotless i does not become a letter', () => {
    expect(normalizeCode('\uFF21\uFF22\uFF23')).toBe('');
    expect(normalizeCode('\u00E9A')).toBe('A');
    expect(normalizeCode('\u0131')).toBe('');
  });
  it('CL-54.9 a letter that uppercases to several (the German sharp s makes SS) yields only alphabet letters', () => {
    expect(normalizeCode('\u00DF')).toMatch(/^S*$/);
  });
  it('CL-54.10 huge input (about 1,000,000 characters) is handled', () => {
    expect(normalizeCode('ab '.repeat(333_334)).length).toBe(666_668);
  });
  it('CL-54.11 an alphabet with regex characters in it (]-^\\) is used literally', () => {
    expect(normalizeCode('a]-^b\\', ']-^\\')).toBe(']-^\\');
  });
  it('CL-54.12 an empty custom alphabet keeps nothing and does not throw', () => {
    expect(normalizeCode('abc', '')).toBe('');
  });
  it('CL-54.13 keeps the order and repeats of the characters it keeps', () => {
    expect(normalizeCode('zz-aa-zz')).toBe('ZZAAZZ');
  });
  it('CL-54.14 trims tabs, newlines and non-breaking spaces at the ends', () => {
    expect(normalizeCode('\t\u00A0ab\n')).toBe('AB');
  });
});
