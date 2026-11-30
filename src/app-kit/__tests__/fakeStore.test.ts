// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-45..CL-49 fakeStore (written first, red, by qa-tdd 2026-11-28). Contract, src/app-kit/fakeStore.ts:
//   CL-45 class FakeStore<S extends { lastTs: number }>(state, persist?) { state; ready: Promise<void>|null = null; flush: (() => Promise<void>)|null = null }
//   CL-46 subscribe(fn): () => void; changed() calls persist(state) then every listener in order; a throw never stops the others or the caller
//   CL-47 now(): ISO of max(Date.now(), lastTs + 1), stored in state.lastTs
//   CL-48 whenReady(): resolves at once when ready is null, waits otherwise, never rejects
//   CL-49 no product methods on the store; a subclass adds them
import { FakeStore } from '../fakeStore';

interface S { lastTs: number; n: number }
const make = (persist?: (s: S) => void, lastTs = 0) => new FakeStore<S>({ lastTs, n: 0 }, persist);

afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('CL-45 FakeStore basics', () => {
  it('CL-45.1 holds the very state object it was given and starts with no ready or flush', () => {
    const state = { lastTs: 5, n: 1 };
    const s = new FakeStore<S>(state);
    expect(s.state).toBe(state);
    expect(s.ready).toBeNull();
    expect(s.flush).toBeNull();
  });

  it('CL-45.2 ready and flush are plain fields the product sets', async () => {
    const s = make();
    const f = jest.fn(async () => undefined);
    s.flush = f;
    await s.flush();
    expect(f).toHaveBeenCalledTimes(1);
    s.ready = Promise.resolve();
    expect(s.ready).toBeInstanceOf(Promise);
  });

  it('CL-45.3 constructing does not call persist or touch the state', () => {
    const persist = jest.fn();
    const state = { lastTs: 3, n: 9 };
    new FakeStore<S>(state, persist);
    expect(persist).not.toHaveBeenCalled();
    expect(state).toEqual({ lastTs: 3, n: 9 });
  });
});

describe('CL-46 FakeStore.subscribe and changed', () => {
  it('CL-46.1 changed calls persist first, then every listener in order', () => {
    const order: string[] = [];
    const s = make(() => order.push('persist'));
    s.subscribe(() => order.push('a'));
    s.subscribe(() => order.push('b'));
    s.changed();
    expect(order).toEqual(['persist', 'a', 'b']);
  });

  it('CL-46.2 works with no persist and no listeners', () => { expect(() => make().changed()).not.toThrow(); });

  it('CL-46.3 unsubscribe stops calls; unsubscribing twice is fine and does not remove another listener', () => {
    const s = make();
    const a = jest.fn(); const b = jest.fn();
    const offA = s.subscribe(a); s.subscribe(b);
    offA(); offA();
    s.changed();
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('CL-46.4 the same function subscribed twice and unsubscribed twice is never called afterwards (spec is silent on duplicates)', () => {
    const s = make();
    const f = jest.fn();
    const off1 = s.subscribe(f); const off2 = s.subscribe(f);
    off1(); off2();
    s.changed();
    expect(f).not.toHaveBeenCalled();
  });

  it('CL-46.5 a throwing persist never stops the listeners or the caller', () => {
    const s = make(() => { throw new Error('disk full'); });
    const f = jest.fn();
    s.subscribe(f);
    expect(() => s.changed()).not.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('CL-46.6 a throwing listener never stops later listeners, persist or the caller', () => {
    const persist = jest.fn();
    const s = make(persist);
    const after = jest.fn();
    s.subscribe(() => { throw new Error('bad listener'); });
    s.subscribe(after);
    expect(() => s.changed()).not.toThrow();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('CL-46.7 a listener that throws a non-Error (string, undefined) is also contained', () => {
    const s = make();
    const after = jest.fn();
    s.subscribe(() => { throw 'str'; });
    s.subscribe(() => { throw undefined; });
    s.subscribe(after);
    expect(() => s.changed()).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
  });

  it('CL-46.8 a persist that throws a non-Error is contained too', () => {
    const s = make(() => { throw 'str'; });
    expect(() => s.changed()).not.toThrow();
  });

  it('CL-46.9 a listener that unsubscribes itself, or subscribes another, during changed does not skip the next listener', () => {
    const s = make();
    const second = jest.fn();
    const late = jest.fn();
    const off = s.subscribe(() => { off(); s.subscribe(late); });
    s.subscribe(second);
    expect(() => s.changed()).not.toThrow();
    expect(second).toHaveBeenCalledTimes(1);
    expect(late.mock.calls.length).toBeLessThanOrEqual(1);
    s.changed();
    expect(late).toHaveBeenCalled();
  });

  it('CL-46.10 a listener that unsubscribes an earlier-registered neighbour mid-run never breaks the loop', () => {
    const s = make();
    const calls: string[] = [];
    let offB: () => void = () => undefined;
    s.subscribe(() => { calls.push('a'); offB(); });
    offB = s.subscribe(() => calls.push('b'));
    s.subscribe(() => calls.push('c'));
    expect(() => s.changed()).not.toThrow();
    expect(calls).toContain('a');
    expect(calls).toContain('c');
  });

  it('CL-46.11 a listener that calls changed again recurses only as often as the caller allows', () => {
    const s = make();
    let depth = 0;
    s.subscribe(() => { if (depth++ < 3) s.changed(); });
    expect(() => s.changed()).not.toThrow();
    expect(depth).toBe(4);
  });

  it('CL-46.12 persist receives the live state object, not a copy', () => {
    const persist = jest.fn();
    const s = make(persist);
    s.state.n = 7;
    s.changed();
    expect(persist.mock.calls[0]?.[0]).toBe(s.state);
  });

  it('CL-46.13 many listeners (10000) all run', () => {
    const s = make();
    let n = 0;
    for (let i = 0; i < 10000; i++) s.subscribe(() => { n += 1; });
    s.changed();
    expect(n).toBe(10000);
  });

  it('CL-46.14 each changed() persists once, so three changes persist three times', () => {
    const persist = jest.fn();
    const s = make(persist);
    s.changed(); s.changed(); s.changed();
    expect(persist).toHaveBeenCalledTimes(3);
  });
});

describe('CL-47 FakeStore.now', () => {
  it('CL-47.1 is an ISO string at the current time', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    expect(make().now()).toBe('2026-11-28T10:00:00.000Z');
  });

  it('CL-47.2 never repeats within one millisecond: each call is 1 ms after the last', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    const s = make();
    const a = Date.parse(s.now()); const b = Date.parse(s.now()); const c = Date.parse(s.now());
    expect(b).toBe(a + 1);
    expect(c).toBe(b + 1);
  });

  it('CL-47.3 never goes back when the clock goes back', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    const s = make();
    const first = Date.parse(s.now());
    jest.setSystemTime(new Date('2026-11-28T09:00:00.000Z'));
    expect(Date.parse(s.now())).toBe(first + 1);
  });

  it('CL-47.4 stores the value in state.lastTs so it survives a persist and reload', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    const s = make();
    const t = Date.parse(s.now());
    expect(s.state.lastTs).toBe(t);
    const reloaded = new FakeStore<S>({ ...s.state });
    expect(Date.parse(reloaded.now())).toBeGreaterThan(t);
  });

  it('CL-47.5 a lastTs in the future wins over the clock (the max rule)', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    const future = Date.parse('2030-01-01T00:00:00.000Z');
    expect(make(undefined, future).now()).toBe(new Date(future + 1).toISOString());
  });

  it('CL-47.6 a fresh state with lastTs 0 uses the clock, not 1970', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-28T10:00:00.000Z'));
    expect(make(undefined, 0).now().startsWith('2026-11-28')).toBe(true);
  });

  it('CL-47.7 1000 calls are strictly increasing', () => {
    const s = make();
    let prev = 0;
    for (let i = 0; i < 1000; i++) { const t = Date.parse(s.now()); expect(t).toBeGreaterThan(prev); prev = t; }
  });

  it('CL-47.8 a NaN, negative or infinite lastTs from a damaged save still gives a valid ISO time and never throws', () => {
    for (const bad of [NaN, -5, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]) {
      const store = make(undefined, bad);
      expect(() => store.now()).not.toThrow();
      expect(Number.isNaN(Date.parse(store.now()))).toBe(false);
    }
  });

  it('CL-47.9 the result is a full ISO-8601 UTC string (round trips through Date)', () => {
    const out = make().now();
    expect(new Date(out).toISOString()).toBe(out);
  });

  it('CL-47.10 does not call persist or listeners (now is not a change)', () => {
    const persist = jest.fn(); const f = jest.fn();
    const s = make(persist);
    s.subscribe(f);
    s.now();
    expect(persist).not.toHaveBeenCalled();
    expect(f).not.toHaveBeenCalled();
  });
});

describe('CL-48 FakeStore.whenReady', () => {
  it('CL-48.1 resolves at once when there is no ready', async () => { await expect(make().whenReady()).resolves.toBeUndefined(); });

  it('CL-48.2 waits for ready', async () => {
    const s = make();
    let release: () => void = () => undefined;
    s.ready = new Promise<void>((r) => { release = r; });
    let done = false;
    const p = s.whenReady().then(() => { done = true; });
    await Promise.resolve();
    expect(done).toBe(false);
    release();
    await p;
    expect(done).toBe(true);
  });

  it('CL-48.3 never rejects when ready rejects', async () => {
    const s = make();
    s.ready = Promise.reject(new Error('load failed'));
    await expect(s.whenReady()).resolves.toBeUndefined();
  });

  it('CL-48.4 never rejects when ready rejects with a non-Error', async () => {
    const s = make();
    s.ready = Promise.reject(undefined);
    await expect(s.whenReady()).resolves.toBeUndefined();
  });

  it('CL-48.5 can be called many times, before and after ready settles', async () => {
    const s = make();
    s.ready = Promise.resolve();
    await Promise.all([s.whenReady(), s.whenReady(), s.whenReady()]);
    await expect(s.whenReady()).resolves.toBeUndefined();
  });

  it('CL-48.6 reads ready at call time, so a ready set after construction is honoured', async () => {
    const s = make();
    await s.whenReady();
    let release: () => void = () => undefined;
    s.ready = new Promise<void>((r) => { release = r; });
    let done = false;
    const p = s.whenReady().then(() => { done = true; });
    await Promise.resolve();
    expect(done).toBe(false);
    release();
    await p;
  });

  it('CL-48.7 does not call flush', async () => {
    const s = make();
    const f = jest.fn(async () => undefined);
    s.flush = f;
    await s.whenReady();
    expect(f).not.toHaveBeenCalled();
  });
});

describe('CL-49 FakeStore holds no product methods', () => {
  it('CL-49.1 the class itself has only the generic members', () => {
    const allowed = ['changed', 'constructor', 'now', 'subscribe', 'whenReady'];
    expect(Object.getOwnPropertyNames(FakeStore.prototype).filter((n) => !allowed.includes(n))).toEqual([]);
    for (const n of allowed) expect(typeof (FakeStore.prototype as unknown as Record<string, unknown>)[n]).toBe('function');
  });

  it('CL-49.2 a subclass can add methods and use changed()', () => {
    class Mine extends FakeStore<S> { bump(): void { this.state.n += 1; this.changed(); } }
    const persist = jest.fn();
    const m = new Mine({ lastTs: 0, n: 0 }, persist);
    const seen: number[] = [];
    m.subscribe(() => seen.push(m.state.n));
    m.bump();
    expect(seen).toEqual([1]);
    expect(persist).toHaveBeenCalledWith(m.state);
  });
});
