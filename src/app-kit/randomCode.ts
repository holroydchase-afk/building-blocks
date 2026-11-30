// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Short codes (invites, pairing) with no look-alike characters, drawn without bias.
import { randomBytes } from '../platform';

/** Letters and digits with no look-alikes (no 0, O, 1, I, L, U). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';

const MAX_DRAWS = 1000;

/** A random code of `length` characters from `alphabet`. Each character is unbiased: bytes that would favour early characters are discarded. */
export function randomCode(length: number, alphabet: string, bytes: (n: number) => Uint8Array = randomBytes): string {
  if (!Number.isInteger(length) || length < 1 || length > 128) throw new RangeError('length must be a whole number from 1 to 128');
  if (typeof alphabet !== 'string' || alphabet.length < 2 || alphabet.length > 256) throw new RangeError('alphabet must have 2 to 256 characters');
  if (new Set(alphabet).size !== alphabet.length) throw new RangeError('alphabet must not repeat a character');
  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  let out = '';
  for (let draws = 0; out.length < length; draws++) {
    if (draws >= MAX_DRAWS) throw new Error('The random source did not give usable bytes');
    const got = bytes(length - out.length);
    for (let i = 0; i < got.length && out.length < length; i++) {
      const b = got[i] as number;
      if (b < limit) out += alphabet.charAt(b % alphabet.length);
    }
  }
  return out;
}

/** Cleans typed input: trims, uppercases a-z and drops characters outside `alphabet`. Anything that is not text gives ''. */
export function normalizeCode(input: string, alphabet: string = CODE_ALPHABET): string {
  if (typeof input !== 'string') return '';
  const allowed = new Set(alphabet);
  let out = '';
  for (const raw of input.trim()) {
    // Only plain a-z are uppercased: toUpperCase would turn look-alikes (long s, sharp s) into code letters.
    const ch = raw >= 'a' && raw <= 'z' ? raw.toUpperCase() : raw;
    if (allowed.has(ch)) out += ch;
  }
  return out;
}
