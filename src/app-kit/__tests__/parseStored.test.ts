// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Written first (red). Contract: `parseStored<T>(raw, schema, fallback): T` in src/app-kit/parseStored.ts.
// Loaded at run time so typecheck stays clean before the module exists.

type Schema<T> = ((v: unknown) => v is T) | { safeParse(v: unknown): { success: true; data: T } | { success: false } };
type Parse = <T>(raw: string | null | undefined, schema: Schema<T>, fallback: T) => T;
const parse: Parse = (raw, schema, fallback) => {
  const f = (require('../parseStored') as { parseStored?: Parse }).parseStored;
  if (typeof f !== 'function') throw new Error('STORE-1 parseStored is not exported from src/app-kit/parseStored.ts');
  return f(raw, schema, fallback);
};

type Pref = { size: number };
const isPref = (v: unknown): v is Pref => typeof v === 'object' && v !== null && typeof (v as Pref).size === 'number';
const FALLBACK: Pref = { size: 17 };
const zodLike = {
  safeParse: (v: unknown) => (isPref(v) ? { success: true as const, data: { size: v.size * 2 } } : { success: false as const }),
};

describe('STORE-1 valid values come back', () => {
  it('STORE-1 guard: returns the parsed value', () => {
    expect(parse('{"size":20}', isPref, FALLBACK)).toEqual({ size: 20 });
  });
  it('STORE-1 safeParse: returns the schema data, not the raw value', () => {
    expect(parse('{"size":20}', zodLike, FALLBACK)).toEqual({ size: 40 });
  });
  it('STORE-1 falsy but valid JSON values are kept (0, false, empty string)', () => {
    expect(parse('0', (v): v is number => typeof v === 'number', 5)).toBe(0);
    expect(parse('false', (v): v is boolean => typeof v === 'boolean', true)).toBe(false);
    expect(parse('""', (v): v is string => typeof v === 'string', 'x')).toBe('');
  });
});

describe('STORE-2 missing or empty input gives the fallback', () => {
  it.each([['null', null], ['undefined', undefined], ['empty string', '']])('STORE-2 %s', (_n, raw) => {
    expect(parse(raw as string | null | undefined, isPref, FALLBACK)).toBe(FALLBACK);
  });
});

describe('STORE-3 bad input never throws', () => {
  it.each([['not JSON', '{oops'], ['truncated', '{"size":'], ['whitespace only', '   '], ['bare word', 'undefined']])('STORE-3 invalid JSON: %s', (_n, raw) => {
    expect(parse(raw, isPref, FALLBACK)).toBe(FALLBACK);
  });
  it('STORE-3 guard says no: fallback', () => {
    expect(parse('{"size":"big"}', isPref, FALLBACK)).toBe(FALLBACK);
  });
  it('STORE-3 safeParse says no: fallback', () => {
    expect(parse('[1,2]', zodLike, FALLBACK)).toBe(FALLBACK);
  });
  it('STORE-3 a guard that throws gives the fallback', () => {
    const boom = (_v: unknown): _v is Pref => {
      throw new Error('boom');
    };
    expect(() => parse('{"size":1}', boom, FALLBACK)).not.toThrow();
    expect(parse('{"size":1}', boom, FALLBACK)).toBe(FALLBACK);
  });
  it('STORE-3 a safeParse that throws gives the fallback', () => {
    const boom = {
      safeParse: (): { success: false } => {
        throw new Error('boom');
      },
    };
    expect(parse('{"size":1}', boom, FALLBACK)).toBe(FALLBACK);
  });
  it('STORE-3 JSON null with a guard that rejects it gives the fallback', () => {
    expect(parse('null', isPref, FALLBACK)).toBe(FALLBACK);
  });
});

describe('STORE-4 prototype pollution', () => {
  it('STORE-4 __proto__ keys in the JSON do not pollute Object.prototype', () => {
    const any = (_v: unknown): _v is object => true;
    parse('{"__proto__":{"polluted":"yes"},"size":1}', any, {});
    parse('{"constructor":{"prototype":{"polluted2":"yes"}}}', any, {});
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted2).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
  });
});

describe('STORE-5 size and text', () => {
  it('STORE-5 a large string value round-trips', () => {
    const big = 'a'.repeat(1_000_000);
    expect(parse(JSON.stringify(big), (v): v is string => typeof v === 'string', '')).toBe(big);
  });
  it('STORE-5 unicode (accents, emoji, CJK) round-trips', () => {
    const s = 'Café 🏡 你好 \u0000 end';
    expect(parse(JSON.stringify({ s }), (v): v is { s: string } => typeof v === 'object', { s: '' })).toEqual({ s });
  });
  it('STORE-5 deeply nested JSON does not throw', () => {
    const deep = '['.repeat(100000) + ']'.repeat(100000);
    expect(() => parse(deep, (_v): _v is unknown => true, null)).not.toThrow();
  });
});
