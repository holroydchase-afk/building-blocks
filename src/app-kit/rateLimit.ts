// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A sliding-window rate limiter that keeps its state in a map the caller owns, so it can live in a fake's saved state.

export interface RateLimiterOptions {
  /** Window length in milliseconds (above 0). */
  windowMs: number;
  /** How many records inside the window make a key limited (1 or more). */
  max: number;
  /** Clock in milliseconds; defaults to Date.now. */
  now?: () => number;
}

export interface RateLimiter {
  /** True when the key already has `max` records inside the window. Prunes that key's old times; never adds one. */
  limited(map: Record<string, number[]>, key: string): boolean;
  /** Adds a record for the key at the current time. */
  record(map: Record<string, number[]>, key: string): void;
}

const own = (map: object, key: string): unknown => (Object.prototype.hasOwnProperty.call(map, key) ? (map as Record<string, unknown>)[key] : undefined);

// defineProperty so a key such as __proto__ is stored as data and never changes a prototype.
const put = (map: Record<string, number[]>, key: string, value: number[]): void => {
  try {
    Object.defineProperty(map, key, { value, writable: true, enumerable: true, configurable: true });
  } catch {
    // a frozen map: skip the write, never throw
  }
};

/** Builds a limiter. Invalid options throw a RangeError here, and nowhere else. */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const windowMs = options?.windowMs;
  const max = options?.max;
  if (typeof windowMs !== 'number' || !Number.isFinite(windowMs) || windowMs <= 0) throw new RangeError('windowMs must be a number above 0');
  if (typeof max !== 'number' || !Number.isFinite(max) || max < 1) throw new RangeError('max must be a number of 1 or more');
  const clock = options.now ?? Date.now;

  // Times inside the window; a damaged entry (not an array, not a finite number) counts as no usage.
  const live = (value: unknown, at: number): number[] => (Array.isArray(value) ? value.filter((t): t is number => typeof t === 'number' && Number.isFinite(t) && t > at - windowMs) : []);

  return {
    limited(map, key) {
      const raw = own(map, key);
      const kept = live(raw, clock());
      if (Array.isArray(raw) && kept.length !== raw.length) put(map, key, kept);
      return kept.length >= max;
    },
    record(map, key) {
      const at = clock();
      const kept = live(own(map, key), at);
      kept.push(at);
      // Only the newest `max` times can matter, so a long burst stays small.
      put(map, key, kept.length > max ? kept.slice(-Math.ceil(max)) : kept);
    },
  };
}
