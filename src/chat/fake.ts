// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A scripted ChatAdapter for tests, stories and the docs. NEVER FOR REAL USE: it does not talk to any model, it replays
// a fixed script. No randomness, no network. Timers are used only when delayMs is set, through the injected clock.
import type { ChatAdapter, ChatEvent } from './types';

export type FakeChatStep = { text: string } | { component: { kind: string; payload: unknown } } | { error: string } | { hang: true };
export interface FakeChatClock { sleep(ms: number): Promise<void> }
export interface FakeChatOptions { script: FakeChatStep[]; delayMs?: number; clock?: FakeChatClock }

const realClock: FakeChatClock = { sleep: (ms) => new Promise<void>((r) => { setTimeout(r, ms); }) };
const CHUNK = 12;

function chunks(text: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + CHUNK, text.length);
    const c = text.charCodeAt(end - 1);
    if (end < text.length && c >= 0xd800 && c <= 0xdbff && end - i > 1) end -= 1; // never cut a surrogate pair
    out.push(text.slice(i, end));
    i = end;
  }
  return out;
}

/** Never for real use. Steps replay in order, one per stream call, and wrap to the first after the last. */
export function createFakeChatAdapter(opts: FakeChatOptions): ChatAdapter {
  let next = 0;
  return {
    stream({ signal }) {
      const script = opts.script;
      const step = script.length > 0 ? script[next % script.length] : undefined;
      next += 1;
      return (async function* (): AsyncGenerator<ChatEvent> {
        const aborted = new Promise<'abort'>((r) => { if (signal.aborted) r('abort'); else signal.addEventListener('abort', () => r('abort'), { once: true }); });
        const wait = async (): Promise<boolean> => {
          if (opts.delayMs === undefined) return !signal.aborted;
          const r = await Promise.race([(opts.clock ?? realClock).sleep(opts.delayMs), aborted]);
          return r !== 'abort' && !signal.aborted;
        };
        if (!step) { yield { type: 'done' }; return; }
        if ('hang' in step) { await aborted; return; }
        if ('error' in step) { if (await wait()) yield { type: 'error', message: step.error }; return; }
        if ('component' in step) {
          if (!(await wait())) return;
          yield { type: 'component', kind: step.component.kind, payload: step.component.payload };
        } else {
          for (const t of chunks(step.text)) {
            if (!(await wait())) return;
            yield { type: 'text-delta', text: t };
          }
        }
        if (await wait()) yield { type: 'done' };
      })();
    },
  };
}
