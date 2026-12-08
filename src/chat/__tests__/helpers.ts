// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared by the CH-* tests (SPEC-CHAT-LAYER), written first, red, by qa-tdd. Not a test file (no .test suffix).
import type { ChatAdapter, ChatEvent, ChatMessage } from '../index';

export const flush = async (n = 20) => { for (let i = 0; i < n; i += 1) await Promise.resolve(); };

type Item = { ev: ChatEvent } | { end: true } | { fail: unknown };

/** An adapter the test drives by hand: push events, end the stream or make it throw. Honors abort unless `ignoreAbort`. */
export function controlled(opts: { ignoreAbort?: boolean } = {}) {
  const queue: Item[] = [];
  const signals: AbortSignal[] = [];
  const inputs: ChatMessage[][] = [];
  let wake: (() => void) | undefined;
  const poke = () => { const w = wake; wake = undefined; w?.(); };
  const adapter: ChatAdapter = {
    stream(input) {
      signals.push(input.signal);
      inputs.push(input.messages);
      return (async function* () {
        for (;;) {
          while (queue.length === 0) {
            if (!opts.ignoreAbort && input.signal.aborted) return;
            await new Promise<void>((r) => { wake = r; input.signal.addEventListener('abort', () => poke(), { once: true }); });
          }
          const it = queue.shift() as Item;
          if ('end' in it) return;
          if ('fail' in it) throw it.fail;
          yield it.ev;
        }
      })();
    },
  };
  return {
    adapter, signals, inputs,
    push(...evs: ChatEvent[]) { evs.forEach((ev) => queue.push({ ev })); poke(); },
    end() { queue.push({ end: true }); poke(); },
    fail(v: unknown) { queue.push({ fail: v }); poke(); },
  };
}

/** A one-reply adapter: yields the given deltas then done. */
export const replying = (...deltas: string[]): ChatAdapter => ({
  async *stream() {
    for (const text of deltas) yield { type: 'text-delta', text } as ChatEvent;
    yield { type: 'done' } as ChatEvent;
  },
});

export const pinned = () => { let n = 0; return { now: () => 1_700_000_000_000, newId: () => { n += 1; return `m${n}`; } }; };
