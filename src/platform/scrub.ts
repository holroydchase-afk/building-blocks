// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-8 scrubForLog: turn any value into a string that is safer to log (MASVS-STORAGE-2). Pure, no I/O, never throws, never mutates.
// A best-effort pattern filter: it can miss data it does not recognise, and it over-redacts (any run of 9 or more digits), so it does not replace not logging sensitive values.
const MARK = '[redacted]';
const MAX_DEPTH = 12;
// The value budget: about this many values (objects, array items, entries, primitives) are visited, then containers are cut with
// a "[truncated]" marker. Bounds the time a huge, sparse or densely shared value can take.
const MAX_NODES = 10000;
// Key names: long words match anywhere in the key (letters and digits only, lower case); short words match only as a whole
// word of the key (split on punctuation and camelCase), so "code" hides `code`, `otp_code` and `statusCode`, but not `encoded`.
const SENSITIVE_SUBSTRINGS = ['password', 'passwd', 'passcode', 'token', 'secret', 'authorization', 'cookie', 'apikey', 'credential', 'session', 'privatekey', 'refresh', 'jwt'];
const SENSITIVE_WORDS = new Set(['pwd', 'pin', 'otp', 'code', 'ssn', 'lat', 'lng', 'lon', 'gps', 'jwt', 'auth']);
// Key names are compared in a plain form: compatibility forms folded (fullwidth, bold, circled), accents and invisible format
// characters dropped, Cyrillic and Greek look-alike letters read as the Latin ones, and digit-for-letter swaps tried both ways.
const LOOK_ALIKE: Record<string, string> = {
  '\u0430': 'a', '\u0441': 'c', '\u0435': 'e', '\u0451': 'e', '\u043e': 'o', '\u0440': 'p', '\u0445': 'x', '\u0443': 'y', '\u0456': 'i',
  '\u0457': 'i', '\u0455': 's', '\u0458': 'j', '\u043a': 'k', '\u0501': 'd', '\u051b': 'q', '\u051d': 'w', '\u04cf': 'l', '\u0432': 'b',
  '\u043c': 'm', '\u043d': 'h', '\u0442': 't', '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u041a': 'K', '\u041c': 'M', '\u041d': 'H',
  '\u041e': 'O', '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0425': 'X', '\u0405': 'S', '\u0406': 'I', '\u0408': 'J', '\u04c0': 'I',
  '\u03b1': 'a', '\u03b5': 'e', '\u03b9': 'i', '\u03ba': 'k', '\u03bd': 'v', '\u03bf': 'o', '\u03c1': 'p', '\u03c4': 't', '\u03c5': 'u',
  '\u03c7': 'x', '\u03c9': 'w', '\u0391': 'A', '\u0392': 'B', '\u0395': 'E', '\u0396': 'Z', '\u0397': 'H', '\u0399': 'I', '\u039a': 'K',
  '\u039c': 'M', '\u039d': 'N', '\u039f': 'O', '\u03a1': 'P', '\u03a4': 'T', '\u03a5': 'Y', '\u03a7': 'X', '\u0131': 'i', '\u0251': 'a',
  '\u0261': 'g',
};
const LOOK_ALIKE_CHAR = new RegExp(`[${Object.keys(LOOK_ALIKE).join('')}]`, 'g');
const MARKS_AND_INVISIBLES = /[\p{M}\p{Cf}]/gu;
const LEET: Record<string, string> = { '0': 'o', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', $: 's', '@': 'a' };
const LEET_CHAR = /[0134578$@]/g;

// Every pattern below is linear: bounded repeats, no nested quantifiers, no leading unbounded run before an alternation.
// JWTs are found by a linear scan over dotted tokens (see scrubJwts), not by a regex: `eyJ[\w-]*\.` rescans from every `-eyJ`.
const DOTTED_TOKEN = /[\w.-]+/g;
const JWT_START = /(?:^|-)eyJ/;
const PROVIDER_KEY = /\b(?:sk-[\w-]{16,}|gh[pousr]_\w{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[abprs]-[\w-]{10,}|AIza[\w-]{30,})/g;
const BEARER = /\bbearer\s+[\w\-.~+/]+=*/gi;
const AUTH_HEADER = /\bauthorization[ \t]{0,3}[:=][ \t]{0,3}(?:(?:basic|digest|bearer)[ \t]+)?[^\s&,;]+/gi;
// A quoted value runs to its closing quote; an unclosed quote is skipped and the value runs to the next separator.
const SECRET_PAIR = /(?:password|passwd|passcode|pwd|secret|token|apikey|api[_-]?key|credential|session[_-]?id|jwt)[\w-]{0,20}["']?[ \t]{0,3}[:=][ \t]{0,3}(?:"[^"]*"|'[^']*'|["']?[^\s&,;"']+)/gi;
const SHORT_PAIR = /\b(?:code|otp|pin|key|auth|sig)[ \t]{0,3}=[ \t]{0,3}[^\s&,;"']+/gi;
// Decimal digits of any script (ASCII, fullwidth, Arabic-Indic, Devanagari and the rest) joined by at most two spaces, dashes
// (ASCII and the typographic hyphens, en and em dashes and minus sign, which NFKC leaves alone), dots or brackets; a run
// totalling 9 or more digits is hidden.
const DIGIT_RUN = /\p{Nd}(?:[ \-\u2010-\u2015\u2212.()]{0,2}\p{Nd})*/gu;
const DIGIT = /\p{Nd}/gu;
const AT_MARK = /@|＠|%40/gi;

const isSpace = (c: string) => /\s/.test(c);
const isAt = (c: string) => c === '@' || c === '＠';

// Linear scan (no backtracking regex): expand around each at sign ("@", fullwidth, or "%40") to the nearest whitespace or at sign on each side.
function scrubEmails(s: string): string {
  if (!/[@＠]|%40/i.test(s)) return s;
  let out = '';
  let copied = 0;
  AT_MARK.lastIndex = 0;
  let m = AT_MARK.exec(s);
  while (m) {
    const at = m.index;
    const end = at + m[0].length;
    let l = at;
    while (l > copied && !isSpace(s.charAt(l - 1)) && !isAt(s.charAt(l - 1))) l--;
    let r = end;
    while (r < s.length && !isSpace(s.charAt(r)) && !isAt(s.charAt(r))) r++;
    if (l < at && r > end) {
      out += s.slice(copied, l) + MARK;
      copied = r;
      AT_MARK.lastIndex = r;
    }
    m = AT_MARK.exec(s);
  }
  return out + s.slice(copied);
}

function hideDigitRuns(s: string): string {
  return s.replace(DIGIT_RUN, (run) => ((run.match(DIGIT)?.length ?? 0) >= 9 ? MARK : run));
}

// Within one dotted token: a segment holding `eyJ` at its start or after a dash, followed by a non-empty segment (and an optional
// third), is a JWT from that `eyJ` on. Same matches as /\beyJ[\w-]*\.[\w-]+(?:\.[\w-]*)?/g, in one pass.
function jwtsInToken(tok: string): string {
  const segs = tok.split('.');
  const out: string[] = [];
  let i = 0;
  while (i < segs.length) {
    const seg = segs[i] ?? '';
    const m = JWT_START.exec(seg);
    const next = segs[i + 1];
    if (m && next) {
      out.push(seg.slice(0, m.index + (m[0].startsWith('-') ? 1 : 0)) + MARK);
      i += i + 2 < segs.length ? 3 : 2;
    } else {
      out.push(seg);
      i++;
    }
  }
  return out.join('.');
}

function scrubJwts(s: string): string {
  if (!s.includes('eyJ')) return s;
  return s.replace(DOTTED_TOKEN, (tok) => (tok.includes('eyJ') ? jwtsInToken(tok) : tok));
}

function scrubString(raw: string): string {
  // Compatibility forms are folded first, so fullwidth, small and other look-alike forms of `@`, digits and key words are caught.
  const s = raw.normalize('NFKC');
  const t = scrubJwts(s)
    .replace(PROVIDER_KEY, MARK)
    .replace(AUTH_HEADER, MARK)
    .replace(BEARER, MARK)
    .replace(SECRET_PAIR, MARK)
    .replace(SHORT_PAIR, MARK);
  return hideDigitRuns(scrubEmails(t));
}

const plainKey = (key: string) =>
  key.normalize('NFKC').normalize('NFD').replace(MARKS_AND_INVISIBLES, '').replace(LOOK_ALIKE_CHAR, (c) => LOOK_ALIKE[c] ?? c);

const sensitiveForm = (key: string) => {
  const flat = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (SENSITIVE_SUBSTRINGS.some((w) => flat.includes(w))) return true;
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/);
  return words.some((w) => SENSITIVE_WORDS.has(w));
};

const sensitive = (key: string) => {
  const plain = plainKey(key);
  if (sensitiveForm(plain)) return true;
  if (!/[0134578$@]/.test(plain)) return false;
  // Digit-for-letter swaps (p4ssw0rd, 70ken, cred3ntia1): read 1 as i, then as l.
  const leet = (one: string) => plain.replace(LEET_CHAR, (c) => (c === '1' ? one : LEET[c] ?? c));
  if (sensitiveForm(leet('i')) || sensitiveForm(leet('l'))) return true;
  if (!plain.includes('1')) return false;
  // A 1 can stand for i and l in the same name (cr3d3nt1a1): fold i, l and 1 together and compare the long words again.
  const fold = (x: string) => x.replace(/[il1]/g, '1');
  const flat = fold(leet('1').toLowerCase().replace(/[^a-z0-9]/g, ''));
  return SENSITIVE_SUBSTRINGS.some((w) => flat.includes(fold(w)));
};

type Ctx = { seen: Set<unknown>; nodes: number };
const TRUNCATED = '"[truncated]"';
const spent = (ctx: Ctx) => ctx.nodes >= MAX_NODES;
const quote = (s: string) => JSON.stringify(scrubString(s));

function keyName(k: unknown): string {
  try { return typeof k === 'string' ? k : String(k); } catch { return '?'; }
}

function entries(pairs: Iterable<[string, () => unknown]>, depth: number, ctx: Ctx): string {
  const parts: string[] = [];
  for (const [k, get] of pairs) {
    if (spent(ctx)) { parts.push(`"[truncated]":${TRUNCATED}`); break; }
    ctx.nodes++;
    if (sensitive(k)) { parts.push(`${quote(k)}:"${MARK}"`); continue; }
    let v: unknown;
    try { v = get(); } catch { parts.push(`${quote(k)}:"[unreadable]"`); continue; }
    parts.push(`${quote(k)}:${node(v, depth + 1, ctx)}`);
  }
  return `{${parts.join(',')}}`;
}

// Stands in for an item that threw while being read, so it costs only its own place in the list.
const UNREADABLE_ITEM: object = Object.freeze({});

function list(items: Iterable<unknown>, depth: number, ctx: Ctx): string {
  const parts: string[] = [];
  for (const x of items) {
    if (spent(ctx)) { parts.push(TRUNCATED); break; }
    if (x === UNREADABLE_ITEM) { ctx.nodes++; parts.push('"[unreadable]"'); continue; }
    parts.push(node(x, depth + 1, ctx));
  }
  return `[${parts.join(',')}]`;
}

// Reads items by index up to the length, so a sparse array 4 billion long costs only the budget. Holes read as undefined.
function* items(a: ArrayLike<unknown>): Generator<unknown> {
  for (let i = 0; i < a.length; i++) {
    let x: unknown;
    try { x = a[i]; } catch { x = UNREADABLE_ITEM; }
    yield x;
  }
}

function* ownEntries(o: Record<string, unknown>): Generator<[string, () => unknown]> {
  for (const k of Object.keys(o)) yield [k, () => o[k]];
}

function* mapEntries(m: Map<unknown, unknown>): Generator<[string, () => unknown]> {
  // The built-in iterator, not the object's own Symbol.iterator, so a subclass cannot change what is read.
  for (const [k, x] of Map.prototype.entries.call(m)) yield [keyName(k), () => x];
}

function* errorEntries(e: Error): Generator<[string, () => unknown]> {
  const o = e as unknown as Record<string, unknown>;
  yield ['name', () => e.name];
  yield ['message', () => e.message];
  if ('cause' in e) yield ['cause', () => (e as { cause?: unknown }).cause];
  for (const k of Object.keys(e)) if (k !== 'name' && k !== 'message' && k !== 'stack' && k !== 'cause') yield [k, () => o[k]];
}

const tagOf = (v: object) => Object.prototype.toString.call(v);

// Boxed primitives and binary buffers are told apart by a brand check (the built-in method throws unless the value really is
// one), never by Symbol.toStringTag alone, which any object can set: a boxed string tagged otherwise would print one key per
// character, and a plain object tagged "String" would be lost.
const NOT = Symbol('not');
function attempt<T>(read: () => T): T | typeof NOT {
  try { return read(); } catch { return NOT; }
}
const BOXED_TAGS = new Set(['[object String]', '[object Number]', '[object Boolean]', '[object BigInt]', '[object Symbol]']);
const BUFFER_LENGTH = [globalThis.ArrayBuffer, (globalThis as unknown as { SharedArrayBuffer?: { prototype: object } }).SharedArrayBuffer]
  .map((C) => (C ? Object.getOwnPropertyDescriptor(C.prototype, 'byteLength')?.get : undefined))
  .filter((get): get is () => number => typeof get === 'function');

function boxedOrBinary(v: object): string | undefined {
  let x: unknown;
  if ((x = attempt(() => String.prototype.valueOf.call(v))) !== NOT) return quote(x as string);
  if ((x = attempt(() => Number.prototype.valueOf.call(v))) !== NOT) return scrubString(String(x));
  if ((x = attempt(() => Boolean.prototype.valueOf.call(v))) !== NOT) return String(x);
  if ((x = attempt(() => BigInt.prototype.valueOf.call(v))) !== NOT) return scrubString(String(x));
  if ((x = attempt(() => Symbol.prototype.valueOf.call(v))) !== NOT) return quote(String(x));
  for (const get of BUFFER_LENGTH) if ((x = attempt(() => get.call(v))) !== NOT) return `"[binary ${String(x)} bytes]"`;
  return undefined;
}

function container(v: object, depth: number, ctx: Ctx): string {
  // Binary views are summarised by size, never listed byte by byte (ArrayBuffer.isView is itself a brand check).
  if (ArrayBuffer.isView(v)) return `"[binary ${v.byteLength} bytes]"`;
  const ordinary = Array.isArray(v) || v instanceof Map || v instanceof Set || v instanceof Date || v instanceof Error;
  // Only a value whose tag says boxed, or that carries any Symbol.toStringTag, pays for the brand checks; plain objects,
  // arrays, Maps, Sets, Dates and Errors never throw here.
  if (!ordinary && (BOXED_TAGS.has(tagOf(v)) || Symbol.toStringTag in v)) {
    const printed = boxedOrBinary(v);
    if (printed !== undefined) return printed;
  }
  if (v instanceof Date) return quote(Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString());
  if (Array.isArray(v)) return list(items(v), depth, ctx);
  if (v instanceof Set) return list(Set.prototype.values.call(v), depth, ctx);
  if (v instanceof Map) return entries(mapEntries(v), depth, ctx);
  if (v instanceof Error) return entries(errorEntries(v), depth, ctx);
  return entries(ownEntries(v as Record<string, unknown>), depth, ctx);
}

function node(v: unknown, depth: number, ctx: Ctx): string {
  ctx.nodes++;
  switch (typeof v) {
    case 'string': return quote(v);
    case 'number': case 'boolean': case 'bigint': return scrubString(String(v));
    case 'undefined': return 'undefined';
    case 'symbol': return quote(keyName(v));
    case 'function': return '"[function]"';
    default: break;
  }
  if (v === null) return 'null';
  if (depth > MAX_DEPTH) return '"[depth]"';
  if (ctx.seen.has(v)) return '"[circular]"';
  ctx.seen.add(v);
  try {
    return container(v as object, depth, ctx);
  } catch {
    // A value that throws while being read (a revoked or hostile proxy, a throwing iterator) costs only its own node.
    return '"[unreadable]"';
  } finally {
    ctx.seen.delete(v);
  }
}

export function scrubForLog(value: unknown): string {
  try {
    if (typeof value === 'string') return scrubString(value);
    return node(value, 0, { seen: new Set(), nodes: 0 });
  } catch {
    return '[unscrubbable]';
  }
}
