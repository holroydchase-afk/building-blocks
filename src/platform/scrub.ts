// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-8 scrubForLog: turn any value into a string that is safer to log (MASVS-STORAGE-2). Pure, no I/O, never throws, never mutates.
// A best-effort pattern filter: it can miss data it does not recognise, and it over-redacts (any run of 9 or more digits), so it does not replace not logging sensitive values.
const MARK = '[redacted]';
const MAX_DEPTH = 12;
const MAX_NODES = 5000;
// Key names: long words match anywhere in the key (letters and digits only, lower case); short words match only as a whole
// word of the key (split on punctuation and camelCase), so "code" hides `code`, `otp_code` and `statusCode`, but not `encoded`.
const SENSITIVE_SUBSTRINGS = ['password', 'passwd', 'passcode', 'token', 'secret', 'authorization', 'cookie', 'apikey', 'credential', 'session', 'privatekey', 'refresh', 'jwt'];
const SENSITIVE_WORDS = new Set(['pwd', 'pin', 'otp', 'code', 'ssn', 'lat', 'lng', 'lon', 'gps', 'jwt', 'auth']);

// Every pattern below is linear: bounded repeats, no nested quantifiers, no leading unbounded run before an alternation.
const JWT = /\beyJ[\w-]*\.[\w-]+(?:\.[\w-]*)?/g;
const PROVIDER_KEY = /\b(?:sk-[\w-]{16,}|gh[pousr]_\w{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[abprs]-[\w-]{10,}|AIza[\w-]{30,})/g;
const BEARER = /\bbearer\s+[\w\-.~+/]+=*/gi;
const AUTH_HEADER = /\bauthorization[ \t]{0,3}[:=][ \t]{0,3}(?:(?:basic|digest|bearer)[ \t]+)?[^\s&,;]+/gi;
const SECRET_PAIR = /(?:password|passwd|passcode|pwd|secret|token|apikey|api[_-]?key|credential|session[_-]?id|jwt)[\w-]{0,20}["']?[ \t]{0,3}[:=][ \t]{0,3}(?:"[^"]*"|'[^']*'|[^\s&,;"']+)/gi;
const SHORT_PAIR = /\b(?:code|otp|pin|key|auth|sig)[ \t]{0,3}=[ \t]{0,3}[^\s&,;"']+/gi;
// Digits (ASCII or fullwidth) joined by at most two spaces, dashes, dots or brackets; a run totalling 9 or more digits is hidden.
const DIGIT_RUN = /[\d０-９](?:[ \-.()]{0,2}[\d０-９])*/g;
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
  return s.replace(DIGIT_RUN, (run) => {
    let n = 0;
    for (let i = 0; i < run.length; i++) {
      const c = run.charCodeAt(i);
      if ((c >= 48 && c <= 57) || (c >= 0xff10 && c <= 0xff19)) n++;
    }
    return n >= 9 ? MARK : run;
  });
}

function scrubString(s: string): string {
  const t = s
    .replace(JWT, MARK)
    .replace(PROVIDER_KEY, MARK)
    .replace(AUTH_HEADER, MARK)
    .replace(BEARER, MARK)
    .replace(SECRET_PAIR, MARK)
    .replace(SHORT_PAIR, MARK);
  return hideDigitRuns(scrubEmails(t));
}

const sensitive = (key: string) => {
  const flat = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (SENSITIVE_SUBSTRINGS.some((w) => flat.includes(w))) return true;
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/);
  return words.some((w) => SENSITIVE_WORDS.has(w));
};

type Ctx = { seen: Set<unknown>; nodes: number };
const quote = (s: string) => JSON.stringify(scrubString(s));

function keyName(k: unknown): string {
  try { return typeof k === 'string' ? k : String(k); } catch { return '?'; }
}

function entries(pairs: Array<[string, () => unknown]>, depth: number, ctx: Ctx): string {
  const parts = pairs.map(([k, get]) => {
    if (sensitive(k)) return `${quote(k)}:"${MARK}"`;
    let v: unknown;
    try { v = get(); } catch { return `${quote(k)}:"[unreadable]"`; }
    return `${quote(k)}:${node(v, depth + 1, ctx)}`;
  });
  return `{${parts.join(',')}}`;
}

function node(v: unknown, depth: number, ctx: Ctx): string {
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
  if (++ctx.nodes > MAX_NODES) return '"[truncated]"';
  ctx.seen.add(v);
  try {
    const o = v as Record<string, unknown>;
    if (v instanceof Date) return quote(Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString());
    if (Array.isArray(v)) return `[${v.map((x) => node(x, depth + 1, ctx)).join(',')}]`;
    if (v instanceof Set) return `[${Array.from(v).map((x) => node(x, depth + 1, ctx)).join(',')}]`;
    if (v instanceof Map) return entries(Array.from(v).map(([k, x]): [string, () => unknown] => [keyName(k), () => x]), depth, ctx);
    if (v instanceof Error) {
      const keys = Object.keys(v).filter((k) => k !== 'name' && k !== 'message' && k !== 'stack' && k !== 'cause');
      const pairs: Array<[string, () => unknown]> = [['name', () => v.name], ['message', () => v.message]];
      if ('cause' in v) pairs.push(['cause', () => (v as { cause?: unknown }).cause]);
      for (const k of keys) pairs.push([k, () => o[k]]);
      return entries(pairs, depth, ctx);
    }
    return entries(Object.keys(o).map((k): [string, () => unknown] => [k, () => o[k]]), depth, ctx);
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
