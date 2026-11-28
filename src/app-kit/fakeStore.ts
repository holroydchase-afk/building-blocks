// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The generic half of an in-memory fake backend: state, change listeners, a clock that never repeats, and a ready gate.
// A subclass holds the product's methods; this class holds none.

/** Holds the fake's state object. Call `changed()` after every write so storage and screens follow. */
export class FakeStore<S extends { lastTs: number }> {
  /** Set by the product while it loads saved state; `whenReady()` waits for it. */
  ready: Promise<void> | null = null;
  /** Set by the product to write pending changes out now. */
  flush: (() => Promise<void>) | null = null;
  private readonly listeners = new Set<{ fn: () => void }>();

  constructor(
    public state: S,
    private readonly persist?: (s: S) => void,
  ) {}

  /** Calls `fn` after every change. Returns an unsubscribe (safe to call twice). */
  subscribe(fn: () => void): () => void {
    const entry = { fn };
    this.listeners.add(entry);
    return () => {
      this.listeners.delete(entry);
    };
  }

  /** Saves, then tells every listener. A failing save or listener never stops the others or the caller. */
  changed(): void {
    try {
      this.persist?.(this.state);
    } catch {
      // a fake must keep working when saving fails
    }
    for (const entry of Array.from(this.listeners)) {
      if (!this.listeners.has(entry)) continue;
      try {
        entry.fn();
      } catch {
        // one bad listener must not hide the change from the rest
      }
    }
  }

  /** An ISO time that never repeats and never goes back: max(now, lastTs + 1). A damaged lastTs falls back to the clock. */
  now(): string {
    const clock = Date.now();
    const last = this.state.lastTs;
    let t = Number.isFinite(last) ? Math.max(clock, last + 1) : clock;
    if (!(t <= 8.64e15)) t = clock;
    this.state.lastTs = t;
    return new Date(t).toISOString();
  }

  /** Resolves when `ready` has settled (or at once when it is not set). Never rejects. */
  async whenReady(): Promise<void> {
    try {
      await this.ready;
    } catch {
      // a failed load is the product's to report; callers just continue
    }
  }
}
