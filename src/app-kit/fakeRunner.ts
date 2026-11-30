// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Wraps the calls of an in-memory fake so each one behaves like a network call: it waits for the store, takes time, and hands back copies.

/** The one thing the runner needs from a store: a promise that is settled once saved state has loaded. */
export interface FakeRunnerStore {
  whenReady(): Promise<void>;
}

export interface FakeRunnerOptions {
  /** Milliseconds each call waits before its hook runs. Unset or 0 means no timer at all. Must be finite and not negative. */
  latencyMs?: number;
}

export interface FakeRunner {
  /** Waits for the store, then the delay, runs `f`, and resolves a deep copy of its result. */
  run<T>(f: () => T | Promise<T>): Promise<T>;
  /** Same waiting and errors as `run`, but resolves the very object `f` returned (no copy). */
  runRaw<T>(f: () => T | Promise<T>): Promise<T>;
}

type Task = { v: unknown; set: (x: unknown) => void } | { obj: object; done: () => void };

/** Deep copy without recursion (so deep chains and huge arrays cannot overflow the stack). Throws a plain Error for a cycle, a function or a symbol. */
function deepCopy<T>(root: T): T {
  let result: unknown;
  const path = new Set<object>();
  const stack: Task[] = [{ v: root, set: (x) => { result = x; } }];
  while (stack.length > 0) {
    const t = stack.pop() as Task;
    if ('done' in t) {
      path.delete(t.obj);
      t.done();
      continue;
    }
    const v = t.v;
    if (typeof v === 'function') throw new Error('Cannot copy a function');
    if (typeof v === 'symbol') throw new Error('Cannot copy a symbol');
    if (v === null || typeof v !== 'object') {
      t.set(v);
      continue;
    }
    if (v instanceof Date) {
      t.set(new Date(v.getTime()));
      continue;
    }
    if (v instanceof Uint8Array) {
      t.set(new Uint8Array(v));
      continue;
    }
    if (path.has(v)) throw new Error('Cannot copy a cyclic value');
    path.add(v);
    if (Array.isArray(v)) {
      const out: unknown[] = new Array<unknown>(v.length);
      t.set(out);
      stack.push({ obj: v, done: () => undefined });
      for (let i = v.length - 1; i >= 0; i -= 1) stack.push({ v: v[i], set: (x) => { out[i] = x; } });
    } else if (v instanceof Map) {
      const entries = [...v.entries()] as [unknown, unknown][];
      const ks: unknown[] = [];
      const vs: unknown[] = [];
      const out = new Map<unknown, unknown>();
      t.set(out);
      stack.push({ obj: v, done: () => { for (let i = 0; i < entries.length; i += 1) out.set(ks[i], vs[i]); } });
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        const [k, val] = entries[i] as [unknown, unknown];
        stack.push({ v: val, set: (x) => { vs[i] = x; } });
        stack.push({ v: k, set: (x) => { ks[i] = x; } });
      }
    } else if (v instanceof Set) {
      const members = [...v.values()] as unknown[];
      const ms: unknown[] = [];
      const out = new Set<unknown>();
      t.set(out);
      stack.push({ obj: v, done: () => { for (const m of ms) out.add(m); } });
      for (let i = members.length - 1; i >= 0; i -= 1) stack.push({ v: members[i], set: (x) => { ms[i] = x; } });
    } else {
      const src = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      t.set(out);
      stack.push({ obj: v, done: () => undefined });
      const keys = Object.keys(src);
      for (let i = keys.length - 1; i >= 0; i -= 1) {
        const key = keys[i] as string;
        stack.push({
          v: src[key],
          set: (x) => { Object.defineProperty(out, key, { value: x, writable: true, enumerable: true, configurable: true }); },
        });
      }
    }
  }
  return result as T;
}

/** Makes `run` and `runRaw` for a fake. Throws a RangeError for a bad `latencyMs`; nothing else ever throws (errors come back as rejections). */
export function createFakeRunner(store: FakeRunnerStore, opts: FakeRunnerOptions = {}): FakeRunner {
  const latencyMs = opts.latencyMs;
  if (latencyMs !== undefined && (typeof latencyMs !== 'number' || !Number.isFinite(latencyMs) || latencyMs < 0)) {
    throw new RangeError('latencyMs must be a finite number, 0 or more');
  }
  const wait = async <T>(f: () => T | Promise<T>): Promise<T> => {
    await store.whenReady();
    if (latencyMs) await new Promise<void>((r) => { setTimeout(r, latencyMs); });
    else await Promise.resolve();
    return f();
  };
  return {
    run: async <T>(f: () => T | Promise<T>): Promise<T> => deepCopy(await wait(f)),
    runRaw: <T>(f: () => T | Promise<T>): Promise<T> => wait(f),
  };
}
