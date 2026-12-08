// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A clock a test moves by hand: `now`, `setTimer` (nothing fires until `advance`), `pending` (the waits still due) and
// the small async helpers the queue tests use (`tick`, `until`).

export interface ManualClock {
  now(): number;
  setTimer(fn: () => void, ms: number): () => void;
  /** Milliseconds left on each timer that has not fired or been cancelled, soonest first. */
  pending(): number[];
  /** Moves time forward, firing every timer that falls due, in order. */
  advance(ms: number): void;
}

export function manualClock(start = 1_700_000_000_000): ManualClock {
  let t = start;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const sorted = () => [...timers.entries()].sort((a, b) => a[1].at - b[1].at || a[0] - b[0]);
  return {
    now: () => t,
    setTimer: (fn, ms) => {
      const id = ++seq;
      timers.set(id, { at: t + ms, fn });
      return () => { timers.delete(id); };
    },
    pending: () => sorted().map(([, x]) => x.at - t),
    advance: (ms) => {
      const target = t + ms;
      for (;;) {
        const first = sorted().find(([, x]) => x.at <= target);
        if (!first) break;
        timers.delete(first[0]);
        t = Math.max(t, first[1].at);
        first[1].fn();
      }
      t = target;
    },
  };
}

/** Lets pending promises and one round of timers run. */
export const tick = (): Promise<void> => new Promise((r) => setImmediate(r));

/** Waits (by ticking) until the condition is true; throws "condition never became true" after `max` ticks. */
export async function until(cond: () => boolean, max = 5000): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (cond()) return;
    await tick();
  }
  if (cond()) return;
  throw new Error('condition never became true');
}
