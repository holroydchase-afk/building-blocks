// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// FUZZ-1..FUZZ-6 scrubForLog generated-input hardening (queue issue: scrubForLog and SensitiveField fuzz hardening).
// Written first (red), 2026-12-19. Seeded and deterministic: a tiny PRNG (mulberry32) builds every case from a fixed seed, so a
// failure names the seed and replays exactly. No dependency.
//
// What "sensitive" means here (the promise these tests hold scrubForLog to):
//   1. Any value, of any type and at any depth, under a key whose name is a sensitive key name, also when that key name is
//      written in another case, with separators, in fullwidth or other compatibility forms, with Cyrillic or Greek look-alike
//      letters, with combining marks or invisible format characters inside, or with digit-for-letter swaps (p4ssw0rd).
//   2. A secret shape the docs list (email, JWT, bearer, Authorization value, secret pair, provider key, 9+ digit run) wherever
//      it sits: string value, object key, Map key, Set member, array item, Error message or cause, boxed String, Symbol
//      description, getter result, under `__proto__` or `constructor` keys.
//   Nothing throws, the result is always a string, and every case finishes inside a time bound (cycles, shared references,
//   huge, sparse and binary inputs, hostile proxies, pathological strings).
import fs from 'fs';
import path from 'path';
import { scrubForLog } from '..';

// ---------- PRNG and helpers ----------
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
const int = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T;
const chance = (r: Rand, p: number) => r() < p;
// Consonants only: a needle never spells a word, a key name or a secret shape by accident.
const NEEDLE_ABC = 'bcdfghjkmnqrstvxz';
const needle = (r: Rand, n = 12) => 'q' + Array.from({ length: n }, () => pick(r, NEEDLE_ABC.split(''))).join('');
const alnum = (r: Rand, n: number, abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789') => Array.from({ length: n }, () => pick(r, abc.split(''))).join('');
const digits = (r: Rand, n: number) => String(int(r, 1, 9)) + Array.from({ length: n - 1 }, () => String(int(r, 0, 9))).join('');
// Filler words are vowel-heavy and digit-free, so they never form a secret shape or a 9+ digit run.
const FILLER = ['ok', 'saved', 'items', 'aloe', 'iota', 'ouija', 'area', 'eau', 'idea', 'oboe'];
const filler = (r: Rand) => Array.from({ length: int(r, 0, 4) }, () => pick(r, FILLER)).join(' ');
// The output with JSON punctuation and index keys taken out: a value printed one character at a time ({"0":"q","1":"b"}) still
// counts as leaked.
const squeeze = (out: string) => out.replace(/"\d+":/g, '').replace(/[",{}[\]]/g, '');
const leaks = (out: string, n: string) => out.includes(n) || squeeze(out).includes(n);
const time = <T,>(f: () => T): [T, number] => { const t0 = Date.now(); const v = f(); return [v, Date.now() - t0]; };
// The machine running these may be loaded; the bound catches a hang or a quadratic blow-up, not a slow tick.
const BOUND_MS = 2000;

// ---------- sensitive key names and their disguises ----------
const SUBSTRING_KEYS = ['password', 'passwd', 'passcode', 'token', 'secret', 'authorization', 'cookie', 'apikey', 'credential', 'session', 'privatekey', 'refresh', 'jwt'];
const WORD_KEYS = ['pwd', 'pin', 'otp', 'code', 'ssn', 'lat', 'lng', 'lon', 'gps', 'auth'];
const CYRILLIC: Record<string, string> = { a: '\u0430', c: '\u0441', e: '\u0435', o: '\u043e', p: '\u0440', x: '\u0445', y: '\u0443', i: '\u0456', s: '\u0455', j: '\u0458', k: '\u043a', d: '\u0501', w: '\u051d', l: '\u04cf' };
const GREEK: Record<string, string> = { a: '\u03b1', o: '\u03bf', e: '\u03b5', i: '\u03b9', k: '\u03ba', p: '\u03c1', t: '\u03c4', u: '\u03c5', x: '\u03c7', v: '\u03bd' };
const LEET: Record<string, string> = { a: '4', e: '3', o: '0', s: '5', t: '7', i: '1' };
const INVISIBLE = ['\u200b', '\u200c', '\u200d', '\u2060', '\u00ad', '\ufeff'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const swapSome = (r: Rand, s: string, table: Record<string, string>) => {
  const idx = [...s].map((ch, i) => (table[ch] ? i : -1)).filter((i) => i >= 0);
  if (idx.length === 0) return s;
  const force = pick(r, idx);
  return [...s].map((ch, i) => (table[ch] && (i === force || chance(r, 0.5)) ? (table[ch] as string) : ch)).join('');
};
const insertAt = (r: Rand, s: string, ins: string) => { const i = int(r, 1, Math.max(1, s.length - 1)); return s.slice(0, i) + ins + s.slice(i); };
const fullwidth = (s: string) => s.replace(/[!-~]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0xfee0));

type Disguise = { name: string; f: (r: Rand, k: string) => string };
const DISGUISES: Disguise[] = [
  { name: 'plain', f: (_r, k) => k },
  { name: 'upper', f: (_r, k) => k.toUpperCase() },
  { name: 'camel', f: (r, k) => pick(r, ['user', 'client', 'x', 'my']) + cap(k) },
  { name: 'snake', f: (r, k) => pick(r, ['user', 'client', 'x', 'my']) + '_' + k },
  { name: 'kebab', f: (r, k) => 'x-' + k + pick(r, ['', '-value']) },
  { name: 'fullwidth', f: (_r, k) => fullwidth(k) },
  { name: 'cyrillic', f: (r, k) => swapSome(r, k, CYRILLIC) },
  { name: 'greek', f: (r, k) => swapSome(r, k, GREEK) },
  { name: 'combining', f: (r, k) => insertAt(r, k, pick(r, ['\u0301', '\u0308', '\u0327'])) },
  { name: 'invisible', f: (r, k) => insertAt(r, k, pick(r, INVISIBLE)) },
  { name: 'leet', f: (r, k) => swapSome(r, k, LEET) },
  { name: 'mixed', f: (r, k) => insertAt(r, swapSome(r, cap(k), CYRILLIC), pick(r, INVISIBLE)) },
];
const sensitiveKey = (r: Rand): [string, string] => {
  const d = pick(r, DISGUISES);
  const base = pick(r, chance(r, 0.6) ? SUBSTRING_KEYS : WORD_KEYS);
  return [d.f(r, base), `${d.name}(${base})`];
};
// Neutral keys: none is a sensitive name; some are the awkward ones (`__proto__`, `constructor`, long, unicode).
const NEUTRAL_KEYS = ['note', 'items', 'meta', 'list', 'title', 'value', 'data', 'state', 'n', '__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'valueOf', '\u65e5\u672c', '\u{1f600}', '', ' ', 'a'.repeat(5000)];

// ---------- secret shapes (each returns the text and the needles that must never appear) ----------
type Secret = { text: string; needles: string[]; kind: string };
const AT_FORMS = ['@', '%40', '\uff20', '\ufe6b'];
const toDigits = (s: string, zero: number) => s.replace(/\d/g, (d) => String.fromCharCode(zero + Number(d)));
const SHAPES: Array<(r: Rand) => Secret> = [
  (r) => { const l = needle(r, 8); const d = needle(r, 8); const at = pick(r, AT_FORMS); return { text: `${l}${at}${d}.test`, needles: [l, d], kind: `email(U+${at.codePointAt(0)!.toString(16)})` }; },
  (r) => { const a = alnum(r, 10); const b = alnum(r, 14); const c = alnum(r, 14); const two = chance(r, 0.3);
    return { text: ['ey', 'J'].join('') + a + '.' + b + (two ? '' : '.' + c), needles: two ? [a, b] : [a, b, c], kind: 'jwt' }; },
  (r) => { const t = needle(r, 16); return { text: `${pick(r, ['Bearer', 'bearer', 'BEARER'])}${pick(r, [' ', '\t', '  '])}${t}`, needles: [t], kind: 'bearer' }; },
  (r) => { const t = needle(r, 16); return { text: `${pick(r, ['Authorization', 'authorization'])}: ${pick(r, ['Basic ', 'Digest ', ''])}${t}`, needles: [t], kind: 'auth-header' }; },
  (r) => {
    const t = needle(r, 14);
    const word = pick(r, ['password', 'passwd', 'secret', 'token', 'apikey', 'api_key', 'access_token', 'client_secret', 'session_id']);
    const shown = chance(r, 0.25) ? fullwidth(word) : chance(r, 0.3) ? word.toUpperCase() : word;
    const sep = pick(r, ['=', ': ', ' = ', '":"', "='"]);
    return { text: `${shown}${sep}${t}`, needles: [t], kind: `pair(${shown === word ? word : 'disguised ' + word})` };
  },
  (r) => {
    const which = int(r, 0, 4);
    if (which === 0) { const t = alnum(r, 20); return { text: ['gh', 'p_'].join('') + t, needles: [t], kind: 'gh-key' }; }
    if (which === 1) { const t = alnum(r, 24); return { text: 'sk-' + t, needles: [t], kind: 'sk-key' }; }
    if (which === 2) { const t = alnum(r, 16, 'ABCDEFGHJKLMNPQRSTUVWXYZ234567'); return { text: ['AK', 'IA'].join('') + t, needles: [t], kind: 'aws-key' }; }
    if (which === 3) { const t = alnum(r, 14); return { text: ['xo', 'xb-'].join('') + t, needles: [t], kind: 'slack-key' }; }
    const t = alnum(r, 35); return { text: ['AI', 'za'].join('') + t, needles: [t], kind: 'google-key' };
  },
  (r) => {
    const raw = digits(r, int(r, 9, 16));
    const form = int(r, 0, 4);
    if (form === 0) return { text: raw, needles: [raw], kind: 'digits' };
    if (form === 1) { const g = raw.match(/.{1,4}/g)!.join(pick(r, ['-', ' ', '.'])); return { text: g, needles: [g, raw], kind: 'digits-grouped' }; }
    if (form === 2) { const w = toDigits(raw, 0xff10); return { text: w, needles: [w, raw], kind: 'digits-fullwidth' }; }
    if (form === 3) { const w = toDigits(raw, 0x0660); return { text: w, needles: [w, raw], kind: 'digits-arabic-indic' }; }
    const w = toDigits(raw, 0x0966); return { text: w, needles: [w, raw], kind: 'digits-devanagari' };
  },
];
const secretShape = (r: Rand): Secret => pick(r, SHAPES)(r);
const embed = (r: Rand, s: string) => (chance(r, 0.5) ? s : `${filler(r)} ${s} ${filler(r)}`.trim());

// ---------- payload builder ----------
type Case = { value: unknown; needles: Array<{ needle: string; why: string }> };
function hostileProxy(r: Rand, n: string): unknown {
  const which = int(r, 0, 3);
  if (which === 0) { const p = Proxy.revocable({}, {}); p.revoke(); return p.proxy; }
  if (which === 1) return new Proxy({}, { ownKeys() { throw new Error(n); } });
  if (which === 2) return new Proxy({ a: 1 }, { get() { throw new Error(n); }, getPrototypeOf() { throw new Error(n); } });
  return new Proxy({}, {
    ownKeys: () => ['password', 'note'],
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true, value: n }),
    get: (_t, k) => (k === 'password' ? n : 'calm'),
  });
}
function build(seed: number): Case {
  const r = mulberry32(seed);
  const needles: Case['needles'] = [];
  const ancestors: object[] = [];
  const addNeedles = (s: Secret, where: string) => { for (const n of s.needles) needles.push({ needle: n, why: `${s.kind} as ${where}` }); };
  const def = (o: object, k: string, v: unknown) => Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true });

  // A value placed under a sensitive key: whatever its type, the needle inside must not appear.
  const hiddenValue = (n: string): unknown => {
    switch (int(r, 0, 10)) {
      case 0: return n;
      case 1: return { inner: n, deeper: { list: [n] } };
      case 2: return [filler(r), n];
      case 3: return new Map([['note', n]]);
      case 4: return new Set([n]);
      case 5: return new Error(n);
      case 6: return new String(n);
      case 7: return Symbol(n);
      case 8: return `${filler(r)} ${n}`;
      case 9: return [[[[n]]]];
      default: return Object.assign(Object.create(null), { note: n });
    }
  };

  const gen = (depth: number): unknown => {
    const budget = depth > int(r, 3, 16);
    const roll = r();
    if (budget || roll < 0.18) {
      // a leaf: filler, a secret shape, a number secret or a harmless primitive
      const s = r();
      if (s < 0.35) { const sec = secretShape(r); addNeedles(sec, 'string value'); return embed(r, sec.text); }
      if (s < 0.45) { const n = int(r, 1_000_000_000, 9_000_000_000_000); needles.push({ needle: String(n), why: 'number value' }); return chance(r, 0.3) ? BigInt(n) : n; }
      if (s < 0.5) { const sec = secretShape(r); addNeedles(sec, 'boxed String'); return new String(embed(r, sec.text)); }
      if (s < 0.55) { const sec = secretShape(r); addNeedles(sec, 'Symbol description'); return Symbol(sec.text); }
      if (s < 0.6) return pick(r, [null, undefined, true, false, 0, -0, NaN, Infinity, () => 1, new Date(0), new Date(NaN)]);
      if (s < 0.63) { const n = needle(r); return hostileProxy(r, n); }
      return filler(r);
    }
    if (roll < 0.33) {
      const a: unknown[] = [];
      ancestors.push(a);
      const len = int(r, 0, 6);
      for (let i = 0; i < len; i++) a.push(gen(depth + 1));
      if (chance(r, 0.15)) a.push(pick(r, ancestors));
      ancestors.pop();
      return a;
    }
    if (roll < 0.43) {
      const m = new Map<unknown, unknown>();
      ancestors.push(m);
      const len = int(r, 0, 4);
      for (let i = 0; i < len; i++) {
        const k = r();
        if (k < 0.25) { const sec = secretShape(r); addNeedles(sec, 'Map key'); m.set(sec.text, gen(depth + 1)); }
        else if (k < 0.5) { const [sk, why] = sensitiveKey(r); const n = needle(r); needles.push({ needle: n, why: `Map value under ${why}` }); m.set(sk, hiddenValue(n)); }
        else m.set(pick(r, [pick(r, NEUTRAL_KEYS), 7, {}, Symbol('k')]), gen(depth + 1));
      }
      if (chance(r, 0.15)) m.set('back', pick(r, ancestors));
      ancestors.pop();
      return m;
    }
    if (roll < 0.5) {
      const s = new Set<unknown>();
      ancestors.push(s);
      const len = int(r, 0, 4);
      for (let i = 0; i < len; i++) {
        if (chance(r, 0.4)) { const sec = secretShape(r); addNeedles(sec, 'Set member'); s.add(sec.text); } else s.add(gen(depth + 1));
      }
      if (chance(r, 0.2)) s.add(s);
      ancestors.pop();
      return s;
    }
    if (roll < 0.56) {
      const sec = secretShape(r);
      addNeedles(sec, 'Error message');
      const e = new Error(embed(r, sec.text));
      if (chance(r, 0.5)) { const c = secretShape(r); addNeedles(c, 'Error cause message'); def(e, 'cause', new Error(c.text)); }
      if (chance(r, 0.5)) { const [sk, why] = sensitiveKey(r); const n = needle(r); needles.push({ needle: n, why: `Error field ${why}` }); def(e, sk, n); }
      return e;
    }
    // a plain object (sometimes with a null prototype)
    const o: Record<string, unknown> = chance(r, 0.2) ? Object.create(null) : {};
    ancestors.push(o);
    const len = int(r, 0, 6);
    for (let i = 0; i < len; i++) {
      const k = r();
      if (k < 0.3) {
        const [sk, why] = sensitiveKey(r);
        const n = needle(r);
        needles.push({ needle: n, why: `value under ${why}` });
        def(o, sk, hiddenValue(n));
      } else if (k < 0.4) {
        const sec = secretShape(r);
        addNeedles(sec, 'object key');
        def(o, sec.text, gen(depth + 1));
      } else if (k < 0.47) {
        const sec = secretShape(r);
        addNeedles(sec, 'getter result');
        const text = embed(r, sec.text);
        Object.defineProperty(o, pick(r, NEUTRAL_KEYS) + i, { get: () => text, enumerable: true, configurable: true });
      } else if (k < 0.5) {
        Object.defineProperty(o, 'boom' + i, { get: () => { throw new Error(needle(r)); }, enumerable: true, configurable: true });
      } else {
        def(o, pick(r, NEUTRAL_KEYS), gen(depth + 1));
      }
    }
    if (chance(r, 0.15)) def(o, 'back', pick(r, ancestors));
    if (chance(r, 0.05)) def(o, 'self', o);
    ancestors.pop();
    return o;
  };
  // The canary must survive: it proves the scrubber did real work rather than failing closed on the whole value.
  const value = { canary: 'aloe-canary-' + seed, payload: gen(0) };
  return { value, needles };
}

const SEEDS = Array.from({ length: 400 }, (_, i) => 385_000 + i);

describe('FUZZ-1 generated values: no sensitive value is ever emitted', () => {
  it('400 seeded cases: every needle is gone, the canary stays, nothing throws, each case is bounded', () => {
    const failures: string[] = [];
    let checked = 0;
    for (const seed of SEEDS) {
      const c = build(seed);
      let out = '';
      let ms = 0;
      try { [out, ms] = time(() => scrubForLog(c.value)); } catch (e) { failures.push(`seed ${seed}: threw ${String(e)}`); continue; }
      if (typeof out !== 'string') { failures.push(`seed ${seed}: returned ${typeof out}`); continue; }
      if (ms > BOUND_MS) failures.push(`seed ${seed}: took ${ms} ms`);
      if (!out.includes('aloe-canary-' + seed)) failures.push(`seed ${seed}: canary missing (output starts ${JSON.stringify(out.slice(0, 80))})`);
      for (const { needle: n, why } of c.needles) {
        checked++;
        if (leaks(out, n)) failures.push(`seed ${seed}: leaked ${why}: ${JSON.stringify(n)}`);
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(failures).toEqual([]);
  });

  it('is deterministic: the same seed gives the same output', () => {
    for (const seed of SEEDS.slice(0, 20)) expect(scrubForLog(build(seed).value)).toBe(scrubForLog(build(seed).value));
  });
});

describe('FUZZ-2 every disguise of every sensitive key name hides its value', () => {
  const r = mulberry32(3852);
  const rows: Array<[string, string]> = [];
  for (const base of [...SUBSTRING_KEYS, ...WORD_KEYS]) for (const d of DISGUISES) for (let i = 0; i < 3; i++) rows.push([d.f(r, base), `${d.name}(${base})`]);
  it(`${rows.length} disguised keys, in an object, a Map and an Error`, () => {
    const failures: string[] = [];
    for (const [key, why] of rows) {
      const n = needle(r);
      const e = Object.assign(new Error('calm'), { [key]: n });
      for (const [label, v] of [['object', { [key]: n, keep: 'aloe' }], ['Map', new Map([[key, n]])], ['Error', e]] as const) {
        const out = scrubForLog(v);
        if (leaks(out, n)) failures.push(`${label} key ${why} ${JSON.stringify(key)} leaked`);
      }
    }
    expect(failures).toEqual([]);
  });
});

describe('FUZZ-3 every secret shape, in every place it can sit', () => {
  it('1000 seeded shapes x places: gone', () => {
    const r = mulberry32(3853);
    const failures: string[] = [];
    const places: Array<[string, (t: string) => unknown]> = [
      ['string', (t) => `${filler(r)} ${t} ${filler(r)}`],
      ['bare string', (t) => t],
      ['object key', (t) => ({ [t]: 1 })],
      ['Map key', (t) => new Map([[t, 1]])],
      ['Set member', (t) => new Set([t])],
      ['array item', (t) => [[t]]],
      ['Error message', (t) => new Error(t)],
      ['Error cause', (t) => Object.assign(new Error('calm'), { cause: new Error(t) })],
      ['boxed String', (t) => new String(t)],
      ['boxed String in an object', (t) => ({ note: new String(t) })],
      ['Symbol description', (t) => ({ note: Symbol(t) })],
      ['getter', (t) => Object.defineProperty({}, 'note', { get: () => t, enumerable: true })],
      ['under __proto__', (t) => JSON.parse(JSON.stringify({ ['__proto__']: { note: t } }))],
      ['under constructor', (t) => ({ constructor: { note: t } })],
    ];
    for (let i = 0; i < 1000; i++) {
      const s = secretShape(r);
      const [where, put] = pick(r, places);
      const out = scrubForLog(put(s.text));
      for (const n of s.needles) if (leaks(out, n)) failures.push(`${s.kind} as ${where}: ${JSON.stringify(n)} in ${JSON.stringify(out.slice(0, 120))}`);
    }
    expect(failures).toEqual([]);
  });
});

describe('FUZZ-4 huge, cyclic, shared and odd inputs do not throw or hang', () => {
  const bounded = (label: string, make: () => unknown, check?: (out: string) => void) => {
    it(label, () => {
      const v = make();
      const [out, ms] = time(() => scrubForLog(v));
      expect(typeof out).toBe('string');
      expect(ms).toBeLessThan(BOUND_MS);
      check?.(out);
    });
  };
  bounded('a densely shared graph (every node points at three others) is walked within the budget', () => {
    const r = mulberry32(38541);
    const nodes = Array.from({ length: 600 }, (_, i) => ({ i, note: FILLER.join(' ').repeat(20), list: Array.from({ length: 200 }, () => 'aloe') as unknown[] }));
    for (const n of nodes) for (let k = 0; k < 3; k++) n.list.push(pick(r, nodes));
    return nodes;
  });
  bounded('a diamond chain 40 levels deep (2^40 paths) is bounded', () => {
    let v: unknown = { note: 'aloe' };
    for (let i = 0; i < 40; i++) v = { a: v, b: v, c: [v, v] };
    return v;
  });
  bounded('an object with 200,000 keys, some sensitive', () => {
    const o: Record<string, string> = {};
    for (let i = 0; i < 200_000; i++) o[(i % 97 === 0 ? 'token' : 'k') + i] = i % 97 === 0 ? 'qsecretvalue' : 'aloe';
    return o;
  }, (out) => expect(out).not.toContain('qsecretvalue'));
  bounded('an array of 1,000,000 strings is cut off with a marker', () => Array.from({ length: 1_000_000 }, () => 'aloe'), (out) => expect(out).toMatch(/truncated/));
  bounded('a sparse array 4,294,967,295 long', () => { const a: unknown[] = []; a[2 ** 32 - 2] = 'qlastitem'; return a; }, (out) => expect(out).toMatch(/truncated/));
  bounded('a 10 MB byte array is summarised, never listed byte by byte', () => new Uint8Array(10_000_000).fill(52), (out) => {
    expect(out.length).toBeLessThan(200);
    expect(out).not.toMatch(/52,52/);
  });
  bounded('bytes that spell an email are not printed as numbers', () => new TextEncoder().encode('pat@example.org ' + 'x'.repeat(100)), (out) => expect(out).not.toMatch(/112,97,116/));
  bounded('a DataView and an ArrayBuffer are summarised', () => ({ v: new DataView(new ArrayBuffer(1024)), b: new ArrayBuffer(4096) }), (out) => expect(out).not.toMatch(/"0":/));
  bounded('a Map and a Set of 200,000 entries', () => ({ m: new Map(Array.from({ length: 200_000 }, (_, i) => [`k${i}`, 'aloe'])), s: new Set(Array.from({ length: 200_000 }, (_, i) => `v${i}`)) }));
  bounded('a 1,000,000 character key ending in a sensitive word hides its value', () => ({ ['a'.repeat(1_000_000) + 'Password']: 'qlongkeysecret' }), (out) => expect(out).not.toContain('qlongkeysecret'));
  bounded('a 1,000,000 character neutral key', () => ({ ['b'.repeat(1_000_000)]: 'aloe' }));
  bounded('100,000 levels of nesting (objects and arrays)', () => { let v: unknown = { token: 'qdeepsecret' }; for (let i = 0; i < 100_000; i++) v = i % 2 ? [v] : { v }; return v; }, (out) => expect(out).not.toContain('qdeepsecret'));
  bounded('a Set that holds itself and a Map that holds itself', () => { const s = new Set<unknown>(); s.add(s); const m = new Map<unknown, unknown>(); m.set('m', m); m.set(m, s); return { s, m }; });
  bounded('hostile proxies inside a value cost only their own node', () => ({ canary: 'aloe-kept', a: hostileProxy(mulberry32(1), 'qa'), b: hostileProxy(mulberry32(2), 'qb'), c: hostileProxy(mulberry32(5), 'qc') }), (out) => {
    expect(out).toContain('aloe-kept');
  });
  bounded('a proxy that lists a password key never shows its value', () => ({ canary: 'aloe-kept', p: new Proxy({}, { ownKeys: () => ['password'], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true, value: 'qproxysecret' }), get: () => 'qproxysecret' }) }), (out) => {
    expect(out).not.toContain('qproxysecret');
  });
  bounded('a revoked proxy at the top', () => { const p = Proxy.revocable({}, {}); p.revoke(); return p.proxy; });
  bounded('an object whose Symbol.iterator throws (Map and Set subclasses)', () => {
    class BadMap extends Map { override [Symbol.iterator](): never { throw new Error('qiter'); } }
    class BadSet extends Set { override [Symbol.iterator](): never { throw new Error('qiter'); } }
    const m = new BadMap();
    m.set('a', 1);
    const s = new BadSet();
    s.add(1);
    return { canary: 'aloe-kept', m, s };
  }, (out) => expect(out).toContain('aloe-kept'));
});

describe('FUZZ-5 pathological strings stay linear', () => {
  const big = 200_000;
  const cases: Array<[string, string]> = [
    ['JWT prefixes with dashes and no dot', ['ey', 'J-'].join('').repeat(big / 4)],
    ['JWT prefixes with underscores and dashes', ['ey', 'J_-'].join('').repeat(big / 5)],
    ['at signs with no spaces', 'a@'.repeat(big / 2)],
    ['%40 runs', 'a%40'.repeat(big / 4)],
    ['digits split by single spaces', '1 '.repeat(big / 2)],
    ['digits split by double separators', '1-.'.repeat(big / 3)],
    ['password words with no separator', 'password'.repeat(big / 8)],
    ['an unclosed quoted pair followed by many pairs', 'password="' + 'password=x '.repeat(big / 11)],
    ['alternating unclosed quotes', 'password="x token=\'y '.repeat(big / 20)],
    ['bearer words', 'bearer '.repeat(big / 7)],
    ['authorization words', 'authorization '.repeat(big / 14)],
    ['provider prefixes', 'sk-a '.repeat(big / 5)],
    ['short pairs with no value', 'code= '.repeat(big / 6)],
    ['fullwidth digits', '\uff11'.repeat(big)],
    ['combining marks', ('e' + '\u0301'.repeat(30)).repeat(big / 31)],
  ];
  it.each(cases)('%s (%#) finishes inside the bound', (_label, s) => {
    const [out, ms] = time(() => scrubForLog(s));
    expect(typeof out).toBe('string');
    expect(ms).toBeLessThan(BOUND_MS);
  });
});

describe('FUZZ-6 docs say what is promised and what is not', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'docs', 'platform', 'scrub.md'), 'utf8');
  it('has a "What it promises" and a "What it does not promise" section', () => {
    expect(doc).toMatch(/^## What it promises$/m);
    expect(doc).toMatch(/^## What it does not promise$/m);
  });
  it('names cycles, the value budget, binary data, look-alike key names and the seeded tests', () => {
    for (const w of [/circular/i, /budget/i, /binary/i, /look-alike/i, /seeded/i, /scrubFuzz\.test\.ts/]) expect(doc).toMatch(w);
  });
});
