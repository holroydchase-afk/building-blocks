// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-50..CL-52 rateLimit (written first, red, by qa-tdd 2026-11-28). Contract, src/app-kit/rateLimit.ts:
//   CL-50 createRateLimiter({ windowMs, max, now = Date.now }) -> { limited(map, key): boolean; record(map, key): void }
//         on a caller-owned Record<string, number[]>; limited prunes times older than the window for that key, true when count >= max.
//   CL-51 keys such as __proto__ and constructor are safe; limited changes nothing but the pruning of its own key.
//   CL-52 invalid options (max < 1, windowMs <= 0, NaN) throw RangeError at creation, nowhere else.
import { createRateLimiter } from '../rateLimit';

const clock = (start = 1_000_000) => { let t = start; return { now: () => t, set: (n: number) => { t = n; }, tick: (n: number) => { t += n; } }; };

afterEach(() => { jest.useRealTimers(); });

describe('CL-50 createRateLimiter basics', () => {
  it('CL-50.1 not limited until max records, limited at max (count >= max)', () => {
    const c = clock();
    const rl = createRateLimiter({ windowMs: 1000, max: 3, now: c.now });
    const map: Record<string, number[]> = {};
    expect(rl.limited(map, 'a')).toBe(false);
    rl.record(map, 'a'); rl.record(map, 'a');
    expect(rl.limited(map, 'a')).toBe(false);
    rl.record(map, 'a');
    expect(rl.limited(map, 'a')).toBe(true);
  });

  it('CL-50.2 max of 1 limits after the first record', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    expect(rl.limited(map, 'k')).toBe(false);
    rl.record(map, 'k');
    expect(rl.limited(map, 'k')).toBe(true);
  });

  it('CL-50.3 keys are independent', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a');
    expect(rl.limited(map, 'a')).toBe(true);
    expect(rl.limited(map, 'b')).toBe(false);
  });

  it('CL-50.4 record stores the time from now() in the caller map', () => {
    const c = clock(5000);
    const rl = createRateLimiter({ windowMs: 1000, max: 2, now: c.now });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a');
    expect(map.a).toEqual([5000]);
  });

  it('CL-50.5 defaults now to Date.now', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    const rl = createRateLimiter({ windowMs: 1000, max: 1 });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a');
    expect(map.a).toEqual([Date.parse('2026-11-28T10:00:00.000Z')]);
  });

  it('CL-50.6 state lives in the map: two limiters on one map agree, and a JSON round trip keeps the limit', () => {
    const c = clock();
    const opts = { windowMs: 1000, max: 1, now: c.now };
    const map: Record<string, number[]> = {};
    createRateLimiter(opts).record(map, 'a');
    expect(createRateLimiter(opts).limited(JSON.parse(JSON.stringify(map)) as Record<string, number[]>, 'a')).toBe(true);
  });

  it('CL-50.7 two limiters with different options on different maps do not share anything', () => {
    const c = clock();
    const one = createRateLimiter({ windowMs: 1000, max: 1, now: c.now });
    const two = createRateLimiter({ windowMs: 1000, max: 5, now: c.now });
    const m1: Record<string, number[]> = {}; const m2: Record<string, number[]> = {};
    one.record(m1, 'a'); two.record(m2, 'a');
    expect(one.limited(m1, 'a')).toBe(true);
    expect(two.limited(m2, 'a')).toBe(false);
  });

  it('CL-50.8 limited is read-only apart from pruning: calling it many times never adds a record', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 2, now: clock().now });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a');
    for (let i = 0; i < 50; i++) rl.limited(map, 'a');
    expect(map.a).toHaveLength(1);
  });
});

describe('CL-50 rate limit window edges', () => {
  it('CL-50.10 an entry exactly windowMs old is out; one ms younger is still in', () => {
    const c = clock(10_000);
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: c.now });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a');
    c.set(10_999);
    expect(rl.limited(map, 'a')).toBe(true);
    c.set(11_000);
    expect(rl.limited(map, 'a')).toBe(false);
  });

  it('CL-50.11 limited prunes old times for that key only and leaves other keys alone', () => {
    const c = clock(10_000);
    const rl = createRateLimiter({ windowMs: 1000, max: 5, now: c.now });
    const map: Record<string, number[]> = { a: [1, 2, 9_500], b: [1, 2] };
    rl.limited(map, 'a');
    expect(map.a).toEqual([9_500]);
    expect(map.b).toEqual([1, 2]);
  });

  it('CL-50.12 limited never creates an entry for an unknown key', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    rl.limited(map, 'ghost');
    expect(Object.keys(map)).toEqual([]);
  });

  it('CL-50.13 limited does not change a map with nothing to prune', () => {
    const c = clock(10_000);
    const rl = createRateLimiter({ windowMs: 1000, max: 5, now: c.now });
    const map: Record<string, number[]> = { a: [9_900, 9_950] };
    const before = JSON.stringify(map);
    rl.limited(map, 'a');
    expect(JSON.stringify(map)).toBe(before);
  });

  it('CL-50.14 the window slides: records expire one by one', () => {
    const c = clock(0);
    const rl = createRateLimiter({ windowMs: 100, max: 2, now: c.now });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a'); c.tick(50); rl.record(map, 'a');
    expect(rl.limited(map, 'a')).toBe(true);
    c.tick(50); // the first is now exactly 100 old
    expect(rl.limited(map, 'a')).toBe(false);
    c.tick(50); // the second is now exactly 100 old
    expect(rl.limited(map, 'a')).toBe(false);
    expect(map.a ?? []).toEqual([]);
  });

  it('CL-50.15 a clock that goes backwards does not unlock a limited key', () => {
    const c = clock(10_000);
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: c.now });
    const map: Record<string, number[]> = {};
    rl.record(map, 'a');
    c.set(5_000);
    expect(rl.limited(map, 'a')).toBe(true);
  });

  it('CL-50.16 damaged map values (non-array, NaN, strings) do not throw and count as no usage', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map = { a: 'x', b: [NaN, 'y', null], c: null, d: 5 } as unknown as Record<string, number[]>;
    for (const k of ['a', 'b', 'c', 'd']) {
      expect(() => rl.limited(map, k)).not.toThrow();
      expect(rl.limited(map, k)).toBe(false);
      expect(() => rl.record(map, k)).not.toThrow();
      expect(rl.limited(map, k)).toBe(true);
    }
  });

  it('CL-50.17 a huge history (100000 entries) is pruned and answered', () => {
    const c = clock(1_000_000);
    const rl = createRateLimiter({ windowMs: 1000, max: 3, now: c.now });
    const map: Record<string, number[]> = { a: Array.from({ length: 100_000 }, (_, i) => i) };
    expect(rl.limited(map, 'a')).toBe(false);
    expect(map.a?.length ?? 0).toBe(0);
  });

  it('CL-50.18 recording 10000 times while limited stays limited and does not throw', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 2, now: clock().now });
    const map: Record<string, number[]> = {};
    expect(() => { for (let i = 0; i < 10_000; i++) rl.record(map, 'a'); }).not.toThrow();
    expect(rl.limited(map, 'a')).toBe(true);
  });

  it('CL-50.19 a window that has fully passed frees the key again, whatever the count was', () => {
    const c = clock(0);
    const rl = createRateLimiter({ windowMs: 1000, max: 2, now: c.now });
    const map: Record<string, number[]> = {};
    for (let i = 0; i < 20; i++) rl.record(map, 'a');
    expect(rl.limited(map, 'a')).toBe(true);
    c.tick(1000);
    expect(rl.limited(map, 'a')).toBe(false);
  });
});

describe('CL-51 rate limit hostile keys', () => {
  it.each(['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'valueOf'])('CL-51.1 key %s is a normal key and pollutes nothing', (key) => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    expect(rl.limited(map, key)).toBe(false);
    rl.record(map, key);
    expect(rl.limited(map, key)).toBe(true);
    expect(rl.limited(map, key + 'x')).toBe(false);
    expect(Object.getPrototypeOf(map)).toBe(Object.prototype);
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(Object.prototype.hasOwnProperty.call(map, key)).toBe(true);
    expect(({} as { constructor: unknown }).constructor).toBe(Object);
  });

  it('CL-51.2 a __proto__ record does not make every other key limited', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    rl.record(map, '__proto__');
    for (const k of ['a', 'b', 'constructor', 'length']) expect(rl.limited(map, k)).toBe(false);
    expect(rl.limited({}, 'a')).toBe(false);
  });

  it('CL-51.3 inherited names on a plain map are not read as history (own-property semantics)', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    expect(rl.limited(map, 'constructor')).toBe(false);
    expect(rl.limited(map, 'toString')).toBe(false);
    expect(rl.limited(map, '__proto__')).toBe(false);
    expect(Object.keys(map)).toEqual([]);
  });

  it('CL-51.4 a __proto__ key that came from JSON.parse (an own property) is honoured and survives a round trip', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock(10_000).now });
    const map = JSON.parse('{"__proto__":[9999]}') as Record<string, number[]>;
    expect(rl.limited(map, '__proto__')).toBe(true);
    const fresh: Record<string, number[]> = {};
    rl.record(fresh, '__proto__');
    expect(rl.limited(JSON.parse(JSON.stringify(fresh)) as Record<string, number[]>, '__proto__')).toBe(true);
  });

  it('CL-51.5 empty, unicode and 100000-character keys work', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map: Record<string, number[]> = {};
    for (const k of ['', '\u{1F600}', 'x'.repeat(100_000)]) {
      rl.record(map, k);
      expect(rl.limited(map, k)).toBe(true);
    }
  });

  it('CL-51.6 limited and record never throw for a frozen map (writes may be skipped, never thrown)', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map = Object.freeze({ a: [1] }) as unknown as Record<string, number[]>;
    expect(() => rl.limited(map, 'a')).not.toThrow();
    expect(() => rl.record(map, 'b')).not.toThrow();
  });

  it('CL-51.7 a null-prototype map works the same as a plain one', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1, now: clock().now });
    const map = Object.create(null) as Record<string, number[]>;
    expect(rl.limited(map, 'a')).toBe(false);
    rl.record(map, 'a');
    expect(rl.limited(map, 'a')).toBe(true);
  });
});

describe('CL-52 rate limit option validation (the only throws)', () => {
  const bad: [string, { windowMs: number; max: number }][] = [
    ['max 0', { windowMs: 1000, max: 0 }],
    ['max negative', { windowMs: 1000, max: -1 }],
    ['max NaN', { windowMs: 1000, max: NaN }],
    ['windowMs 0', { windowMs: 0, max: 1 }],
    ['windowMs negative', { windowMs: -1, max: 1 }],
    ['windowMs NaN', { windowMs: NaN, max: 1 }],
    ['max 0.5', { windowMs: 1000, max: 0.5 }],
  ];
  it.each(bad)('CL-52.1 %s throws RangeError', (_n, o) => { expect(() => createRateLimiter(o)).toThrow(RangeError); });

  it('CL-52.2 missing option fields throw RangeError, not TypeError', () => {
    expect(() => createRateLimiter({} as { windowMs: number; max: number })).toThrow(RangeError);
    expect(() => createRateLimiter({ windowMs: 1000 } as { windowMs: number; max: number })).toThrow(RangeError);
    expect(() => createRateLimiter({ max: 1 } as { windowMs: number; max: number })).toThrow(RangeError);
  });

  it('CL-52.3 no options at all throws RangeError, not TypeError', () => {
    expect(() => createRateLimiter(undefined as unknown as { windowMs: number; max: number })).toThrow(RangeError);
  });

  it('CL-52.4 the smallest valid options work (windowMs 1, max 1) and do not throw at creation', () => {
    expect(() => createRateLimiter({ windowMs: 1, max: 1 })).not.toThrow();
  });

  it('CL-52.5 a huge window (a year in ms) and a large max are valid', () => {
    const rl = createRateLimiter({ windowMs: 365 * 24 * 3600 * 1000, max: 1_000_000 });
    expect(rl.limited({}, 'a')).toBe(false);
  });

  it('CL-52.6 after creation nothing throws, even for odd keys and an empty map', () => {
    const rl = createRateLimiter({ windowMs: 1000, max: 1 });
    expect(() => { rl.limited({}, ''); rl.record({}, ''); }).not.toThrow();
  });
});
