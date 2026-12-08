// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-8 scrubForLog: turn any value into a string that is safer to log (MASVS-STORAGE-2). Pure, no I/O, never throws, never mutates.
// A pattern filter: it can miss data it does not recognise, so it does not replace not logging sensitive values.
const MARK = '[redacted]';
const MAX_DEPTH = 12;
const MAX_NODES = 5000;
const SENSITIVE_KEYS = ['password', 'token', 'secret', 'authorization', 'cookie'];
const JWT = /\beyJ[\w-]*\.[\w-]+\.[\w-]*/g;
const BEARER = /\bbearer\s+[\w\-.~+/]+=*/gi;
const LONG_DIGITS = /\d{9,}/g;

const isSpace = (c: string) => /\s/.test(c);

// Linear scan (no backtracking regex): expand around each "@" to the nearest whitespace or "@" on each side.
function scrubEmails(s: string): string {
  if (!s.includes('@')) return s;
  let out = '';
  let copied = 0;
  let at = s.indexOf('@');
  while (at !== -1) {
    let l = at;
    while (l > copied && !isSpace(s.charAt(l - 1)) && s.charAt(l - 1) !== '@') l--;
    let r = at + 1;
    while (r < s.length && !isSpace(s.charAt(r)) && s.charAt(r) !== '@') r++;
    if (l < at && r > at + 1) {
      out += s.slice(copied, l) + MARK;
      copied = r;
      at = s.indexOf('@', r);
    } else {
      at = s.indexOf('@', at + 1);
    }
  }
  return out + s.slice(copied);
}

function scrubString(s: string): string {
  return scrubEmails(s.replace(JWT, MARK).replace(BEARER, MARK)).replace(LONG_DIGITS, MARK);
}

const sensitive = (key: string) => {
  const k = key.toLowerCase();
  return SENSITIVE_KEYS.some((w) => k.includes(w));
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
