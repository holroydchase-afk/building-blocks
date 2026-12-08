// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-126..CL-140 (docs/product/SPEC-FAKE-RUNNER.md), written first, red, by qa-tdd 2026-11-30. Contract, src/app-kit/fakeRunner.ts:
//   createFakeRunner(store: { whenReady(): Promise<void> }, opts?: { latencyMs?: number }) -> { run, runRaw }
//   run copies its result (deep, keeps Uint8Array, Date, undefined, -0, NaN); runRaw does not.
//   Decisions fixed here: a cycle rejects with a plain Error saying "cyclic"; a function or symbol rejects with a plain Error naming the type.
import * as fs from 'fs';
import * as path from 'path';
import * as kit from '../index';
import * as runnerMod from '../fakeRunner';
import { createFakeRunner } from '../fakeRunner';

const ROOT = path.resolve(__dirname, '..', '..', '..');
// The product words are assembled from pieces so this file itself stays clean for any scan of src/.
const BAD = new RegExp(['hear' + 'th', 'grand' + 'parent', 'post' + 'card', '\\bfam' + 'ily\\b', '\\bcir' + 'cles?\\b', '\\bpho' + 'tos?\\b', '\\bvid' + 'eos?\\b'].join('|'), 'i');
const strip = (l: string) => l.replace(/font[-_. ]?family/gi, '');

const ready = { whenReady: () => Promise.resolve() };
const flush = async (n = 10) => { for (let i = 0; i < n; i += 1) await Promise.resolve(); };
/** Settles a promise into a tagged result without letting a rejection escape. */
const settle = <T>(p: Promise<T>) => p.then((value) => ({ ok: true as const, value }), (error: unknown) => ({ ok: false as const, error }));

afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('CL-126 run waits for whenReady first', () => {
  it('CL-126.1 f has not been called before the gate opens and is called once after', async () => {
    let open!: () => void;
    const gate = new Promise<void>((r) => { open = r; });
    const f = jest.fn(() => 1);
    const run = createFakeRunner({ whenReady: () => gate }).run;
    const p = run(f);
    await flush();
    expect(f).toHaveBeenCalledTimes(0);
    open();
    await expect(p).resolves.toBe(1);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('CL-126.2 whenReady is asked once per call, and a gate that is already open does not call f twice', async () => {
    const whenReady = jest.fn(() => Promise.resolve());
    const f = jest.fn(() => 'x');
    const r = createFakeRunner({ whenReady });
    await r.run(f);
    await r.run(f);
    expect(whenReady).toHaveBeenCalledTimes(2);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('CL-126.3 runRaw waits for the gate too', async () => {
    let open!: () => void;
    const gate = new Promise<void>((r) => { open = r; });
    const f = jest.fn(() => 1);
    const p = createFakeRunner({ whenReady: () => gate }).runRaw(f);
    await flush();
    expect(f).toHaveBeenCalledTimes(0);
    open();
    await p;
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('CL-127 latency and timers', () => {
  it('CL-127.1 latencyMs unset: no timer is pending and the result arrives after microtasks only', async () => {
    jest.useFakeTimers();
    const p = createFakeRunner(ready).run(() => 'a');
    expect(jest.getTimerCount()).toBe(0);
    await flush();
    expect(jest.getTimerCount()).toBe(0);
    await expect(p).resolves.toBe('a');
  });

  it('CL-127.2 latencyMs 0 behaves the same: zero timers, resolves without the clock moving', async () => {
    jest.useFakeTimers();
    const p = createFakeRunner(ready, { latencyMs: 0 }).run(() => 'b');
    await flush();
    expect(jest.getTimerCount()).toBe(0);
    await expect(p).resolves.toBe('b');
  });

  it('CL-127.3 latencyMs 50 resolves at 50 ms on a fake clock and not at 49 ms', async () => {
    jest.useFakeTimers();
    let done = false;
    const p = createFakeRunner(ready, { latencyMs: 50 }).run(() => 'c').then((v) => { done = true; return v; });
    await jest.advanceTimersByTimeAsync(49);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    await expect(p).resolves.toBe('c');
  });

  it('CL-127.4 runRaw uses the same delay', async () => {
    jest.useFakeTimers();
    let done = false;
    const p = createFakeRunner(ready, { latencyMs: 50 }).runRaw(() => 'd').then(() => { done = true; });
    await jest.advanceTimersByTimeAsync(49);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await p;
    expect(done).toBe(true);
  });
});

describe('CL-128 f runs after the delay, not before', () => {
  it('CL-128.1 with latencyMs 50, f has not been called at 49 ms and is called once by 50 ms', async () => {
    jest.useFakeTimers();
    const f = jest.fn(() => 1);
    const p = createFakeRunner(ready, { latencyMs: 50 }).run(f);
    await jest.advanceTimersByTimeAsync(49);
    expect(f).toHaveBeenCalledTimes(0);
    await jest.advanceTimersByTimeAsync(1);
    expect(f).toHaveBeenCalledTimes(1);
    await p;
  });

  it('CL-128.2 the delay starts after the gate opens: a late gate plus 50 ms still waits the full 50 ms', async () => {
    jest.useFakeTimers();
    let open!: () => void;
    const gate = new Promise<void>((r) => { open = r; });
    const f = jest.fn(() => 1);
    const p = createFakeRunner({ whenReady: () => gate }, { latencyMs: 50 }).run(f);
    await jest.advanceTimersByTimeAsync(1000);
    expect(f).toHaveBeenCalledTimes(0);
    open();
    await jest.advanceTimersByTimeAsync(49);
    expect(f).toHaveBeenCalledTimes(0);
    await jest.advanceTimersByTimeAsync(1);
    expect(f).toHaveBeenCalledTimes(1);
    await p;
  });
});

describe('CL-129 invalid latencyMs throws a RangeError at creation', () => {
  it.each([[-1], [-0.001], [Number.NaN], [Number.POSITIVE_INFINITY], [Number.NEGATIVE_INFINITY]])('CL-129.1 latencyMs %p throws RangeError from createFakeRunner', (bad) => {
    expect(() => createFakeRunner(ready, { latencyMs: bad })).toThrow(RangeError);
  });

  it('CL-129.2 0, a small fraction and a large finite value are accepted, and an empty options object is fine', () => {
    expect(() => createFakeRunner(ready, { latencyMs: 0 })).not.toThrow();
    expect(() => createFakeRunner(ready, { latencyMs: 0.5 })).not.toThrow();
    expect(() => createFakeRunner(ready, { latencyMs: 2_000 })).not.toThrow();
    expect(() => createFakeRunner(ready, {})).not.toThrow();
    expect(() => createFakeRunner(ready, { latencyMs: undefined })).not.toThrow();
  });

  it('CL-129.3 it is the one place anything throws: run and runRaw return rejected promises, never throw synchronously', async () => {
    const r = createFakeRunner(ready);
    let p1: Promise<unknown> | undefined;
    let p2: Promise<unknown> | undefined;
    expect(() => { p1 = r.run(() => { throw new Error('x'); }); }).not.toThrow();
    expect(() => { p2 = r.runRaw(() => { throw new Error('y'); }); }).not.toThrow();
    await expect(p1).rejects.toThrow('x');
    await expect(p2).rejects.toThrow('y');
  });
});

describe('CL-130 a hook returning a promise is awaited', () => {
  it('CL-130.1 run(async () => 7) resolves 7', async () => {
    await expect(createFakeRunner(ready).run(async () => 7)).resolves.toBe(7);
  });

  it('CL-130.2 a promise resolved later is awaited, and the result is still copied', async () => {
    const stored = { a: [1] };
    const got = await createFakeRunner(ready).run(() => new Promise<typeof stored>((r) => { setTimeout(() => r(stored), 5); }));
    expect(got).toEqual(stored);
    expect(got).not.toBe(stored);
  });

  it('CL-130.3 a sync hook also works, and undefined is a valid result', async () => {
    await expect(createFakeRunner(ready).run(() => 'plain')).resolves.toBe('plain');
    await expect(createFakeRunner(ready).run(() => undefined)).resolves.toBeUndefined();
  });
});

describe('CL-131 errors keep their identity', () => {
  it('CL-131.1 a throwing hook rejects run with the very same Error', async () => {
    const e = new Error('boom');
    const r = await settle(createFakeRunner(ready).run(() => { throw e; }));
    expect(r.ok).toBe(false);
    expect((r as { error: unknown }).error).toBe(e);
  });

  it('CL-131.2 a rejected promise from the hook rejects with the same object', async () => {
    const e = new TypeError('no');
    const r = await settle(createFakeRunner(ready).run(() => Promise.reject(e)));
    expect((r as { error: unknown }).error).toBe(e);
  });

  it('CL-131.3 a string error is passed through as the same value, thrown or rejected', async () => {
    const a = await settle(createFakeRunner(ready).run(() => { throw 'boom'; }));
    const b = await settle(createFakeRunner(ready).run(() => Promise.reject('boom')));
    expect((a as { error: unknown }).error).toBe('boom');
    expect((b as { error: unknown }).error).toBe('boom');
  });

  it('CL-131.4 falsy and object errors (0, undefined, null, a plain object) keep their identity', async () => {
    const obj = { code: 'X' };
    for (const v of [0, undefined, null, obj]) {
      const r = await settle(createFakeRunner(ready).run(() => { throw v; }));
      expect(r.ok).toBe(false);
      expect((r as { error: unknown }).error).toBe(v);
    }
  });

  it('CL-131.5 runRaw keeps identity too, and with a delay', async () => {
    jest.useFakeTimers();
    const e = new Error('raw');
    const p = settle(createFakeRunner(ready, { latencyMs: 20 }).runRaw(() => { throw e; }));
    await jest.advanceTimersByTimeAsync(20);
    expect(((await p) as { error: unknown }).error).toBe(e);
  });
});

describe('CL-132 a rejecting whenReady stops the call', () => {
  it('CL-132.1 run rejects with that error and f is never called', async () => {
    const e = new Error('load failed');
    const f = jest.fn(() => 1);
    const r = await settle(createFakeRunner({ whenReady: () => Promise.reject(e) }).run(f));
    expect((r as { error: unknown }).error).toBe(e);
    expect(f).not.toHaveBeenCalled();
  });

  it('CL-132.2 runRaw does the same, and a non-Error rejection passes through', async () => {
    const f = jest.fn(() => 1);
    const r = await settle(createFakeRunner({ whenReady: () => Promise.reject('nope') }).runRaw(f));
    expect((r as { error: unknown }).error).toBe('nope');
    expect(f).not.toHaveBeenCalled();
  });

  it('CL-132.3 a whenReady that throws synchronously also rejects (no sync throw) and f is not called', async () => {
    const f = jest.fn(() => 1);
    const e = new Error('sync');
    const store = { whenReady: (): Promise<void> => { throw e; } };
    let p: Promise<unknown> | undefined;
    expect(() => { p = createFakeRunner(store).run(f); }).not.toThrow();
    expect(((await settle(p!)) as { error: unknown }).error).toBe(e);
    expect(f).not.toHaveBeenCalled();
  });

  it('CL-132.4 no timer is left behind when whenReady rejects with a latency set', async () => {
    jest.useFakeTimers();
    const p = settle(createFakeRunner({ whenReady: () => Promise.reject(new Error('x')) }, { latencyMs: 500 }).run(() => 1));
    await flush();
    expect((await p).ok).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('CL-133 concurrent calls', () => {
  it('CL-133.1 two calls at once both resolve, in call order when latency is equal', async () => {
    jest.useFakeTimers();
    const order: string[] = [];
    const r = createFakeRunner(ready, { latencyMs: 10 });
    const a = r.run(() => 'a').then((v) => { order.push(v); });
    const b = r.run(() => 'b').then((v) => { order.push(v); });
    await jest.advanceTimersByTimeAsync(10);
    await Promise.all([a, b]);
    expect(order).toEqual(['a', 'b']);
  });

  it('CL-133.2 the hooks themselves also run in call order', async () => {
    jest.useFakeTimers();
    const order: string[] = [];
    const r = createFakeRunner(ready, { latencyMs: 10 });
    const ps = ['x', 'y', 'z'].map((s) => r.run(() => { order.push(s); return s; }));
    await jest.advanceTimersByTimeAsync(10);
    await Promise.all(ps);
    expect(order).toEqual(['x', 'y', 'z']);
  });

  it('CL-133.3 one failing call does not affect the other', async () => {
    const r = createFakeRunner(ready);
    const bad = settle(r.run(() => { throw new Error('bad'); }));
    const good = settle(r.run(() => 42));
    expect((await bad).ok).toBe(false);
    expect(await good).toEqual({ ok: true, value: 42 });
  });

  it('CL-133.4 a failing call first does not stop a later call, and a later failure does not undo an earlier success', async () => {
    const r = createFakeRunner(ready, {});
    const a = settle(r.run(() => 'ok'));
    const b = settle(r.run(() => Promise.reject(new Error('late'))));
    const c = settle(r.run(() => 'ok2'));
    expect(await a).toEqual({ ok: true, value: 'ok' });
    expect((await b).ok).toBe(false);
    expect(await c).toEqual({ ok: true, value: 'ok2' });
  });
});

describe('CL-134 run resolves a deep copy', () => {
  it('CL-134.1 mutating a returned object never changes what the next run returns', async () => {
    const stored = { a: 1, nested: { list: [1, 2, 3] } };
    const r = createFakeRunner(ready);
    const first = await r.run(() => stored);
    expect(first).not.toBe(stored);
    first.a = 2;
    first.nested.list.push(99);
    first.nested = { list: [] };
    expect(await r.run(() => stored)).toEqual({ a: 1, nested: { list: [1, 2, 3] } });
    expect(stored).toEqual({ a: 1, nested: { list: [1, 2, 3] } });
  });

  it('CL-134.2 an array is copied deep', async () => {
    const stored = [{ n: 1 }, [2, 3]] as [{ n: number }, number[]];
    const r = createFakeRunner(ready);
    const first = await r.run(() => stored);
    first[0].n = 9;
    first[1].push(4);
    first.push(first[0]);
    expect(await r.run(() => stored)).toEqual([{ n: 1 }, [2, 3]]);
  });

  it('CL-134.3 a Map (and its object values) is copied deep', async () => {
    const stored = new Map<string, { n: number }>([['k', { n: 1 }]]);
    const r = createFakeRunner(ready);
    const first = await r.run(() => stored);
    expect(first).toBeInstanceOf(Map);
    expect(first).not.toBe(stored);
    first.get('k')!.n = 2;
    first.set('z', { n: 3 });
    first.delete('k');
    expect([...(await r.run(() => stored))]).toEqual([['k', { n: 1 }]]);
  });

  it('CL-134.4 a Set (and its object members) is copied deep', async () => {
    const member = { n: 1 };
    const stored = new Set<{ n: number }>([member]);
    const r = createFakeRunner(ready);
    const first = await r.run(() => stored);
    expect(first).toBeInstanceOf(Set);
    expect(first).not.toBe(stored);
    const [m] = [...first];
    m!.n = 2;
    first.add({ n: 5 });
    const next = await r.run(() => stored);
    expect([...next]).toEqual([{ n: 1 }]);
    expect([...next][0]).not.toBe(member);
  });

  it('CL-134.5 two runs of the same stored value give two different objects', async () => {
    const stored = { a: 1 };
    const r = createFakeRunner(ready);
    const [x, y] = await Promise.all([r.run(() => stored), r.run(() => stored)]);
    expect(x).not.toBe(y);
  });

  it('CL-134.6 a shared reference inside the value (same object twice) copies without throwing, and stays equal', async () => {
    const shared = { n: 1 };
    const stored = { a: shared, b: shared };
    const got = await createFakeRunner(ready).run(() => stored);
    expect(got).toEqual({ a: { n: 1 }, b: { n: 1 } });
    expect(got.a).not.toBe(shared);
  });

  it('CL-134.7 primitives pass through: string, number, boolean, empty string, 0, false', async () => {
    const r = createFakeRunner(ready);
    for (const v of ['s', '', 0, 1.5, true, false]) await expect(r.run(() => v)).resolves.toBe(v);
  });

  it('CL-134.8 empty containers stay empty containers', async () => {
    const r = createFakeRunner(ready);
    expect(await r.run(() => ({}))).toEqual({});
    expect(await r.run(() => [])).toEqual([]);
    expect([...(await r.run(() => new Map()))]).toEqual([]);
    expect([...(await r.run(() => new Set()))]).toEqual([]);
  });
});

describe('CL-135 the copy keeps types JSON would lose', () => {
  it('CL-135.1 Uint8Array stays a Uint8Array with the same bytes and not the same buffer', async () => {
    const bytes = new Uint8Array([1, 2, 3, 255]);
    const got = await createFakeRunner(ready).run(() => bytes);
    expect(got).toBeInstanceOf(Uint8Array);
    expect(Array.from(got)).toEqual([1, 2, 3, 255]);
    expect(got).not.toBe(bytes);
    expect(got.buffer).not.toBe(bytes.buffer);
    got[0] = 99;
    expect(bytes[0]).toBe(1);
  });

  it('CL-135.2 a Uint8Array view onto a bigger buffer copies only its own bytes', async () => {
    const big = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
    const view = big.subarray(2, 5);
    const got = await createFakeRunner(ready).run(() => view);
    expect(Array.from(got)).toEqual([2, 3, 4]);
    expect(got.length).toBe(3);
    expect(got.buffer).not.toBe(big.buffer);
  });

  it('CL-135.3 an empty Uint8Array stays empty', async () => {
    const got = await createFakeRunner(ready).run(() => new Uint8Array(0));
    expect(got).toBeInstanceOf(Uint8Array);
    expect(got.length).toBe(0);
  });

  it('CL-135.4 a Uint8Array inside an object stays a Uint8Array', async () => {
    const got = await createFakeRunner(ready).run(() => ({ data: new Uint8Array([7, 8]) }));
    expect(got.data).toBeInstanceOf(Uint8Array);
    expect(Array.from(got.data)).toEqual([7, 8]);
  });

  it('CL-135.5 a Date stays a Date with the same time and is a new object, even an invalid one keeps its NaN time', async () => {
    const d = new Date('2026-11-30T12:34:56.789Z');
    const got = await createFakeRunner(ready).run(() => d);
    expect(got).toBeInstanceOf(Date);
    expect(got.getTime()).toBe(d.getTime());
    expect(got).not.toBe(d);
    const bad = await createFakeRunner(ready).run(() => new Date(Number.NaN));
    expect(bad).toBeInstanceOf(Date);
    expect(Number.isNaN(bad.getTime())).toBe(true);
  });

  it('CL-135.6 a key set to undefined keeps the key, and undefined itself comes back as undefined', async () => {
    const r = createFakeRunner(ready);
    const got = await r.run(() => ({ a: undefined, b: 1 }) as { a: undefined; b: number });
    expect(Object.prototype.hasOwnProperty.call(got, 'a')).toBe(true);
    expect(got.a).toBeUndefined();
    expect(Object.keys(got)).toEqual(['a', 'b']);
    await expect(r.run(() => undefined)).resolves.toBeUndefined();
  });

  it('CL-135.7 null stays null, as a value and inside an object and array', async () => {
    const r = createFakeRunner(ready);
    await expect(r.run(() => null)).resolves.toBeNull();
    expect(await r.run(() => ({ a: null, l: [null] }))).toEqual({ a: null, l: [null] });
  });

  it('CL-135.8 -0 stays -0 and NaN stays NaN, alone and inside containers', async () => {
    const r = createFakeRunner(ready);
    expect(Object.is(await r.run(() => -0), -0)).toBe(true);
    expect(Number.isNaN(await r.run(() => Number.NaN))).toBe(true);
    const got = await r.run(() => ({ z: -0, n: Number.NaN, l: [-0, Number.NaN] }));
    expect(Object.is(got.z, -0)).toBe(true);
    expect(Number.isNaN(got.n)).toBe(true);
    expect(Object.is(got.l[0], -0)).toBe(true);
    expect(Number.isNaN(got.l[1])).toBe(true);
  });

  it('CL-135.9 Infinity and -Infinity and bigint-free large numbers survive', async () => {
    const r = createFakeRunner(ready);
    expect(await r.run(() => [Infinity, -Infinity, Number.MAX_SAFE_INTEGER])).toEqual([Infinity, -Infinity, Number.MAX_SAFE_INTEGER]);
  });

  it('CL-135.10 a Date and a Uint8Array inside a Map value and a Set member are kept too', async () => {
    const d = new Date(1_000);
    const got = await createFakeRunner(ready).run(() => ({ m: new Map([['k', { d, b: new Uint8Array([1]) }]]), s: new Set([new Uint8Array([2])]) }));
    const v = got.m.get('k')!;
    expect(v.d).toBeInstanceOf(Date);
    expect(v.d).not.toBe(d);
    expect(v.b).toBeInstanceOf(Uint8Array);
    expect([...got.s][0]).toBeInstanceOf(Uint8Array);
  });
});

describe('CL-136 hostile keys are plain data', () => {
  it('CL-136.1 a __proto__ key made with JSON.parse is copied as an own property and Object.prototype stays clean', async () => {
    const hostile = JSON.parse('{"__proto__":{"x":1},"ok":true}') as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(hostile, '__proto__')).toBe(true);
    const got = await createFakeRunner(ready).run(() => hostile);
    expect(Object.prototype.hasOwnProperty.call(got, '__proto__')).toBe(true);
    expect(Object.getOwnPropertyDescriptor(got, '__proto__')?.value).toEqual({ x: 1 });
    expect(Object.getPrototypeOf(got)).toBe(Object.prototype);
    expect(got.ok).toBe(true);
    expect((Object.prototype as Record<string, unknown>).x).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect((got as Record<string, unknown>).x).toBeUndefined();
  });

  it('CL-136.2 a nested __proto__ key (inside an array and an object) also stays own data', async () => {
    const hostile = JSON.parse('{"list":[{"__proto__":{"y":2}}],"deep":{"__proto__":{"z":3}}}') as { list: Record<string, unknown>[]; deep: Record<string, unknown> };
    const got = await createFakeRunner(ready).run(() => hostile);
    expect(Object.prototype.hasOwnProperty.call(got.list[0], '__proto__')).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(got.deep, '__proto__')).toBe(true);
    expect((Object.prototype as Record<string, unknown>).y).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).z).toBeUndefined();
  });

  it('CL-136.3 constructor and prototype keys are copied as plain data', async () => {
    const hostile = JSON.parse('{"constructor":{"prototype":{"p":1}},"prototype":{"q":2}}') as Record<string, unknown>;
    const got = await createFakeRunner(ready).run(() => hostile);
    expect(Object.prototype.hasOwnProperty.call(got, 'constructor')).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(got, 'prototype')).toBe(true);
    expect(got.constructor).toEqual({ prototype: { p: 1 } });
    expect(got.prototype).toEqual({ q: 2 });
    expect((Object.prototype as Record<string, unknown>).p).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).q).toBeUndefined();
    expect(typeof ({} as { constructor: unknown }).constructor).toBe('function');
  });

  it('CL-136.4 a hostile key inside a Map value is copied as data too', async () => {
    const hostile = JSON.parse('{"__proto__":{"m":1}}') as Record<string, unknown>;
    const got = await createFakeRunner(ready).run(() => new Map([['k', hostile]]));
    expect(Object.prototype.hasOwnProperty.call(got.get('k'), '__proto__')).toBe(true);
    expect((Object.prototype as Record<string, unknown>).m).toBeUndefined();
  });
});

describe('CL-137 cyclic input is rejected with a plain Error saying cyclic', () => {
  it('CL-137.1 a self-cycle rejects with a plain Error whose message says "cyclic", and does not hang', async () => {
    const a: Record<string, unknown> = {};
    a.self = a;
    const r = await settle(createFakeRunner(ready).run(() => a));
    expect(r.ok).toBe(false);
    const err = (r as { error: unknown }).error;
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).constructor).toBe(Error);
    expect((err as Error).message).toMatch(/cyclic/i);
  }, 5_000);

  it('CL-137.2 a two-step cycle through an array, a Map and a Set is rejected the same way', async () => {
    const arr: unknown[] = [];
    arr.push({ back: arr });
    const map = new Map<string, unknown>();
    map.set('me', map);
    const set = new Set<unknown>();
    set.add(set);
    for (const v of [arr, map, set]) {
      const r = await settle(createFakeRunner(ready).run(() => v));
      expect(r.ok).toBe(false);
      expect(((r as { error: Error }).error).message).toMatch(/cyclic/i);
    }
  }, 5_000);

  it('CL-137.3 the same object twice without a cycle is not called cyclic (a diamond is fine)', async () => {
    const leaf = { n: 1 };
    const got = await createFakeRunner(ready).run(() => ({ l: { leaf }, r: { leaf } }));
    expect(got.l.leaf).toEqual({ n: 1 });
  });

  it('CL-137.4 a very deep chain (10,000 levels) settles: copied, or rejected with an Error, never a stack overflow or a hang', async () => {
    let deep: Record<string, unknown> = { end: true };
    for (let i = 0; i < 10_000; i += 1) deep = { next: deep };
    const r = await settle(createFakeRunner(ready).run(() => deep));
    if (!r.ok) {
      expect((r.error as Error)).toBeInstanceOf(Error);
      expect((r.error as Error).constructor).toBe(Error);
      expect((r.error as Error).message).not.toMatch(/call stack/i);
    }
  }, 10_000);

  it('CL-137.5 runRaw does no copy, so a cycle passes through untouched', async () => {
    const a: Record<string, unknown> = {};
    a.self = a;
    expect(await createFakeRunner(ready).runRaw(() => a)).toBe(a);
  });
});

describe('CL-138 huge and unsupported payloads', () => {
  it('CL-138.1 a 5 MB Uint8Array copies without sharing the buffer', async () => {
    const big = new Uint8Array(5 * 1024 * 1024);
    big[0] = 1;
    big[big.length - 1] = 2;
    const got = await createFakeRunner(ready).run(() => big);
    expect(got.length).toBe(big.length);
    expect(got[0]).toBe(1);
    expect(got[got.length - 1]).toBe(2);
    expect(got.buffer).not.toBe(big.buffer);
    got[0] = 9;
    expect(big[0]).toBe(1);
  }, 20_000);

  it('CL-138.2 an array of 100,000 small objects copies without a stack overflow', async () => {
    const many = Array.from({ length: 100_000 }, (_, i) => ({ i }));
    const got = await createFakeRunner(ready).run(() => many);
    expect(got).toHaveLength(100_000);
    expect(got[0]).toEqual({ i: 0 });
    expect(got[99_999]).toEqual({ i: 99_999 });
    expect(got[5]).not.toBe(many[5]);
  }, 20_000);

  it('CL-138.3 a function value rejects with a plain Error naming the type, at the top and nested', async () => {
    for (const v of [() => 1, { f: () => 1 }, [() => 1], new Map([['k', () => 1]])]) {
      const r = await settle(createFakeRunner(ready).run(() => v));
      expect(r.ok).toBe(false);
      const err = (r as { error: Error }).error;
      expect(err).toBeInstanceOf(Error);
      expect(err.constructor).toBe(Error);
      expect(err.message).toMatch(/function/i);
    }
  });

  it('CL-138.4 a symbol value rejects with a plain Error naming the type, as a value and nested', async () => {
    for (const v of [Symbol('s'), { s: Symbol('s') }, [Symbol.iterator]]) {
      const r = await settle(createFakeRunner(ready).run(() => v));
      expect(r.ok).toBe(false);
      const err = (r as { error: Error }).error;
      expect(err.constructor).toBe(Error);
      expect(err.message).toMatch(/symbol/i);
    }
  });

  it('CL-138.5 runRaw does not copy and so accepts functions and symbols as they are', async () => {
    const f = () => 1;
    expect(await createFakeRunner(ready).runRaw(() => f)).toBe(f);
  });
});

describe('CL-139 runRaw resolves the very object', () => {
  it('CL-139.1 identity for an object, an array, a Uint8Array, a Map and a Date', async () => {
    const r = createFakeRunner(ready);
    for (const v of [{ a: 1 }, [1], new Uint8Array(3), new Map(), new Date(0)]) expect(await r.runRaw(() => v)).toBe(v);
  });

  it('CL-139.2 a promise from the hook is awaited and its value is the same object', async () => {
    const o = { a: 1 };
    expect(await createFakeRunner(ready).runRaw(async () => o)).toBe(o);
  });

  it('CL-139.3 runRaw and run differ on the same stored value: raw is the stored object, run is not', async () => {
    const stored = { a: 1 };
    const r = createFakeRunner(ready);
    expect(await r.runRaw(() => stored)).toBe(stored);
    expect(await r.run(() => stored)).not.toBe(stored);
  });

  it('CL-139.4 runRaw keeps order and independence for concurrent calls', async () => {
    const r = createFakeRunner(ready);
    const order: number[] = [];
    const a = r.runRaw(() => { order.push(1); return 'a'; });
    const b = settle(r.runRaw(() => { throw new Error('b'); }));
    const c = r.runRaw(() => { order.push(3); return 'c'; });
    expect(await a).toBe('a');
    expect((await b).ok).toBe(false);
    expect(await c).toBe('c');
    expect(order).toEqual([1, 3]);
  });
});

describe('CL-140 everywhere: words, header, entry, docs', () => {
  const src = path.join(ROOT, 'src', 'app-kit', 'fakeRunner.ts');
  const page = path.join(ROOT, 'docs', 'app-kit', 'fakeRunner.md');
  const fakes = path.join(ROOT, 'docs', 'app-kit', 'fakes.md');
  const read = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
  const hits = (f: string) => read(f).split('\n').flatMap((l, i) => (BAD.test(strip(l)) ? [`${path.relative(ROOT, f)}:${i + 1}`] : []));

  it('CL-140.1 src/app-kit/fakeRunner.ts exists and carries no product word (the same grep as CL-10, plus photo and video)', () => {
    expect(fs.existsSync(src)).toBe(true);
    expect(hits(src)).toEqual([]);
  });

  it('CL-140.2 docs/app-kit/fakeRunner.md exists, is not empty and carries no product word', () => {
    expect(fs.existsSync(page)).toBe(true);
    expect(read(page).trim().length).toBeGreaterThan(200);
    expect(hits(page)).toEqual([]);
  });

  it('CL-140.3 no product word anywhere in docs/app-kit', () => {
    const files = fs.readdirSync(path.join(ROOT, 'docs', 'app-kit')).filter((f) => /\.mdx?$/.test(f)).map((f) => path.join(ROOT, 'docs', 'app-kit', f));
    expect(files.flatMap(hits)).toEqual([]);
  });

  it('CL-140.4 fakeRunner.ts starts with the SPDX line then the MIT copyright line', () => {
    expect(fs.existsSync(src)).toBe(true);
    const [a, b] = read(src).split('\n');
    expect(a).toBe('// SPDX-License-Identifier: MIT');
    expect(b).toMatch(/^\/\/ Copyright \(C\) 2026 Chase Holroyd$/);
  });

  it('CL-140.5 fakeRunner.ts adds no dependency (every import is relative) and has no network, telemetry or logging', () => {
    expect(fs.existsSync(src)).toBe(true);
    const text = read(src);
    const imports = [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!).filter((i) => !i.startsWith('.'));
    expect(imports).toEqual([]);
    const FORBIDDEN = /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b|\bconsole\./;
    expect(text.split('\n').filter((l) => FORBIDDEN.test(l.replace(/\/\/.*$/, '')))).toEqual([]);
  });

  it('CL-140.6 the module exports only createFakeRunner (types are erased) and the /app-kit entry exports the same function', () => {
    expect(Object.keys(runnerMod).sort()).toEqual(['createFakeRunner']);
    expect((kit as Record<string, unknown>).createFakeRunner).toBe(runnerMod.createFakeRunner);
  });

  it('CL-140.7 the entry source re-exports createFakeRunner and its option and result types by relative path, and nothing else from it', () => {
    const entry = read(path.join(ROOT, 'src', 'app-kit', 'index.ts'));
    const line = entry.split('\n').join(' ').match(/export\s*\{([^}]*)\}\s*from\s*'\.\/fakeRunner'/);
    expect(line).not.toBeNull();
    const names = line![1]!.split(',').map((s) => s.trim()).filter(Boolean);
    expect(names).toContain('createFakeRunner');
    expect(names.filter((n) => /^type\s/.test(n)).length).toBeGreaterThanOrEqual(2);
    expect(names.filter((n) => !/^type\s/.test(n))).toEqual(['createFakeRunner']);
  });

  it('CL-140.8 the entry still exports the earlier fake pieces', () => {
    const k = kit as Record<string, unknown>;
    for (const n of ['FakeStore', 'ApiError', 'createRateLimiter', 'randomCode', 'normalizeCode', 'CODE_ALPHABET']) expect({ n, type: typeof k[n] }).not.toEqual({ n, type: 'undefined' });
  });

  it('CL-140.9 docs/app-kit/fakes.md gains a section naming createFakeRunner, with usage and the Rule that a fake is never shipped in a real build', () => {
    const m = read(fakes);
    expect(m).toMatch(/createFakeRunner/);
    expect(m).toMatch(/runRaw/);
    expect(m).toMatch(/never shipped|not shipped|never ship/i);
    expect(m).toMatch(/^#{2,3}\s+.*(runner|Fake runner)/im);
  });

  it('CL-140.10 docs/app-kit/fakeRunner.md shows usage, says run copies and runRaw does not, and names the cycle and function limits', () => {
    const m = read(page);
    expect(m).toMatch(/```(?:ts|tsx|typescript)?\n[\s\S]+?```/);
    expect(m).toMatch(/runRaw/);
    expect(m).toMatch(/cop(y|ies)/i);
    expect(m).toMatch(/cyclic/i);
    expect(m).toMatch(/RangeError|latencyMs/);
  });
});
