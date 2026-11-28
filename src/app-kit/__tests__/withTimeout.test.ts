// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Written first (red). Contract: `withTimeout`, `TimeoutError` in src/app-kit/withTimeout.ts.
// Loaded at run time so typecheck stays clean before the module exists. No real waiting: a fake injected timer.

type Timer = { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
type Opts = { timer?: Timer; message?: string };
type WT = <T>(work: Promise<T>, ms: number, opts?: Opts) => Promise<T>;
type TE = new (message?: string) => Error & { code: string };
const mod = () => require('../withTimeout') as { withTimeout?: WT; TimeoutError?: TE };
const withTimeout: WT = (work, ms, opts) => {
  const f = mod().withTimeout;
  if (typeof f !== 'function') throw new Error('TIME-1 withTimeout is not exported from src/app-kit/withTimeout.ts');
  return f(work, ms, opts);
};
const timeoutError = (): TE => {
  const c = mod().TimeoutError;
  if (typeof c !== 'function') throw new Error('TIME-3 TimeoutError is not exported from src/app-kit/withTimeout.ts');
  return c;
};

function fakeTimer() {
  const pending = new Map<number, () => void>();
  let next = 1;
  const cleared: unknown[] = [];
  const timer: Timer = {
    set: (fn) => {
      const h = next++;
      pending.set(h, fn);
      return h;
    },
    clear: (h) => {
      cleared.push(h);
      pending.delete(h as number);
    },
  };
  return { timer, pending, cleared, fire: () => [...pending.values()].forEach((f) => f()) };
}
// A rejected promise that is already handled, so a missing module cannot crash the run with an unhandled rejection.
const rejected = <T = never,>(e: unknown): Promise<T> => {
  const p = Promise.reject<T>(e);
  p.catch(() => {});
  return p;
};
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};

describe('TIME-1 work wins the race', () => {
  it('TIME-1 resolves with the work value and clears the timer', async () => {
    const t = fakeTimer();
    const d = deferred<string>();
    const p = withTimeout(d.promise, 1000, { timer: t.timer });
    expect(t.pending.size).toBe(1);
    d.resolve('ok');
    await expect(p).resolves.toBe('ok');
    expect(t.pending.size).toBe(0);
    expect(t.cleared.length).toBe(1);
  });
  it('TIME-1 rejects with the work error (same object) and clears the timer', async () => {
    const t = fakeTimer();
    const err = new Error('nope');
    const d = deferred<string>();
    const p = withTimeout(d.promise, 1000, { timer: t.timer });
    d.reject(err);
    await expect(p).rejects.toBe(err);
    expect(t.pending.size).toBe(0);
  });
  it('TIME-1 passes ms to the timer', () => {
    const set = jest.fn(() => 1);
    const p = withTimeout(new Promise<void>(() => {}), 2500, { timer: { set, clear: () => {} } });
    expect(set).toHaveBeenCalledWith(expect.any(Function), 2500);
    void p.catch(() => {});
  });
});

describe('TIME-2 the timer wins the race', () => {
  it('TIME-2 rejects with TimeoutError when the timer fires first', async () => {
    const t = fakeTimer();
    const p = withTimeout(new Promise<string>(() => {}), 1000, { timer: t.timer });
    t.fire();
    await expect(p).rejects.toBeInstanceOf(timeoutError());
  });
  it('TIME-2 a late resolve after the timeout does not change the outcome', async () => {
    const t = fakeTimer();
    const d = deferred<string>();
    const p = withTimeout(d.promise, 1000, { timer: t.timer });
    t.fire();
    d.resolve('late');
    await expect(p).rejects.toBeInstanceOf(timeoutError());
  });
  it('TIME-2 a late rejection after the timeout is swallowed (no unhandled rejection)', async () => {
    const t = fakeTimer();
    const d = deferred<string>();
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const p = withTimeout(d.promise, 1000, { timer: t.timer });
      t.fire();
      await expect(p).rejects.toBeDefined();
      d.reject(new Error('late failure'));
      await new Promise((r) => setImmediate(r));
      await new Promise((r) => setImmediate(r));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});

describe('TIME-3 TimeoutError shape', () => {
  it('TIME-3 name, code, default message, and is an Error', () => {
    const e = new (timeoutError())();
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe('TimeoutError');
    expect(e.code).toBe('timeout');
    expect(e.message).toBe('Timed out');
  });
  it('TIME-3 opts.message replaces the default on a real timeout', async () => {
    const t = fakeTimer();
    const p = withTimeout(new Promise<string>(() => {}), 10, { timer: t.timer, message: 'Took too long' });
    t.fire();
    await expect(p).rejects.toMatchObject({ name: 'TimeoutError', code: 'timeout', message: 'Took too long' });
  });
  it('TIME-3 default message on a real timeout is "Timed out"', async () => {
    const t = fakeTimer();
    const p = withTimeout(new Promise<string>(() => {}), 10, { timer: t.timer });
    t.fire();
    await expect(p).rejects.toMatchObject({ message: 'Timed out' });
  });
  it('TIME-3 no product words in the default message or name', () => {
    const e = new (timeoutError())();
    expect(`${e.name} ${e.message}`).not.toMatch(/hearth|family|photo|grandparent/i);
  });
});

describe('TIME-4 default timer and no leaks', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  it('TIME-4 default timer: times out after ms and leaves no timers behind', async () => {
    const p = withTimeout(new Promise<string>(() => {}), 5000);
    const assertion = expect(p).rejects.toBeInstanceOf(timeoutError());
    jest.advanceTimersByTime(4999);
    expect(jest.getTimerCount()).toBe(1);
    jest.advanceTimersByTime(1);
    await assertion;
    expect(jest.getTimerCount()).toBe(0);
  });
  it('TIME-4 default timer: resolving early clears the timer', async () => {
    await expect(withTimeout(Promise.resolve(1), 5000)).resolves.toBe(1);
    expect(jest.getTimerCount()).toBe(0);
  });
  it('TIME-4 default timer: rejecting early clears the timer', async () => {
    await expect(withTimeout(rejected(new Error('x')), 5000)).rejects.toThrow('x');
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('TIME-5 bad ms rejects with RangeError', () => {
  it.each([['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity], ['negative', -1]])('TIME-5 %s', async (_n, ms) => {
    const t = fakeTimer();
    let p: Promise<string> | undefined;
    expect(() => {
      p = withTimeout(Promise.resolve('x'), ms as number, { timer: t.timer });
    }).not.toThrow();
    await expect(p).rejects.toBeInstanceOf(RangeError);
    expect(t.pending.size).toBe(0);
  });
  it('TIME-5 bad ms does not start a timer', async () => {
    const set = jest.fn(() => 1);
    await expect(withTimeout(Promise.resolve(1), NaN, { timer: { set, clear: () => {} } })).rejects.toBeInstanceOf(RangeError);
    expect(set).not.toHaveBeenCalled();
  });
  it('TIME-5 zero is a valid, immediate-ish timeout (timer fires -> TimeoutError)', async () => {
    const t = fakeTimer();
    const p = withTimeout(new Promise<string>(() => {}), 0, { timer: t.timer });
    t.fire();
    await expect(p).rejects.toBeInstanceOf(timeoutError());
  });
});
