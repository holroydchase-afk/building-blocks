// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
/** Rejected by `withTimeout` when the time runs out. */
export class TimeoutError extends Error {
  readonly code = 'timeout';
  constructor(message = 'Timed out') {
    super(message);
    this.name = 'TimeoutError';
  }
}

export interface Timer {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

const defaultTimer: Timer = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** Settles like `work`, or rejects with `TimeoutError` after `ms`. The timer is always cleared, and a
 *  late result from `work` is ignored. Pass `timer` in tests. */
export function withTimeout<T>(work: Promise<T>, ms: number, opts: { timer?: Timer; message?: string } = {}): Promise<T> {
  if (!Number.isFinite(ms) || ms < 0) return Promise.reject(new RangeError('ms must be a finite number, 0 or more'));
  const timer = opts.timer ?? defaultTimer;
  return new Promise<T>((resolve, reject) => {
    const handle = timer.set(() => reject(new TimeoutError(opts.message)), ms);
    work.then(
      (v) => {
        timer.clear(handle);
        resolve(v);
      },
      (e: unknown) => {
        timer.clear(handle);
        reject(e);
      },
    );
  });
}
