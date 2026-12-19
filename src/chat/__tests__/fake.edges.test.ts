// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-CF (queue item 21, Dec 19, coverage floor): chat/fake.ts was among the ten lowest-covered source files (branches
// 75%). These pin the scripted adapter's chunking around emoji, its built-in clock, and a stop that lands while an error
// or a component step is still waiting.
import { createFakeChatAdapter, type ChatEvent } from '../index';

const run = async (a: ReturnType<typeof createFakeChatAdapter>, signal = new AbortController().signal): Promise<ChatEvent[]> => {
  const out: ChatEvent[] = [];
  for await (const e of a.stream({ messages: [], signal })) out.push(e);
  return out;
};
const texts = (evs: ChatEvent[]) => evs.flatMap((e) => (e.type === 'text-delta' ? [e.text] : []));

describe('COV-CF-1 chunking', () => {
  it('COV-CF-1 never cuts an emoji in half at a chunk edge, and the pieces join back to the text', async () => {
    const text = `${'a'.repeat(11)}😀b${'c'.repeat(10)}😀`;
    const parts = texts(await run(createFakeChatAdapter({ script: [{ text }] })));
    expect(parts.join('')).toBe(text);
    for (const p of parts) {
      const last = p.charCodeAt(p.length - 1);
      expect(last >= 0xd800 && last <= 0xdbff).toBe(false);
    }
    expect(parts[0]).toBe('a'.repeat(11)); // the pair moved whole into the next chunk
  });
});

describe('COV-CF-2 the built-in clock', () => {
  it('COV-CF-2 with delayMs and no clock, it waits on real timers and still finishes', async () => {
    jest.useFakeTimers();
    try {
      const a = createFakeChatAdapter({ script: [{ component: { kind: 'k', payload: 1 } }], delayMs: 50 });
      const done = run(a);
      await jest.advanceTimersByTimeAsync(200);
      expect(await done).toEqual([{ type: 'component', kind: 'k', payload: 1 }, { type: 'done' }]);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('COV-CF-3 a stop while a step waits', () => {
  const clockNeverFires = { sleep: () => new Promise<void>(() => {}) };
  it('COV-CF-3 an error step stopped during its delay yields nothing', async () => {
    const ac = new AbortController();
    const p = run(createFakeChatAdapter({ script: [{ error: 'nope' }], delayMs: 10, clock: clockNeverFires }), ac.signal);
    ac.abort();
    expect(await p).toEqual([]);
  });

  it('COV-CF-3 a component step stopped during its delay yields nothing', async () => {
    const ac = new AbortController();
    const p = run(createFakeChatAdapter({ script: [{ component: { kind: 'k', payload: {} } }], delayMs: 10, clock: clockNeverFires }), ac.signal);
    ac.abort();
    expect(await p).toEqual([]);
  });

  it('COV-CF-3 a stream started already stopped, with no delay, yields no error and no done', async () => {
    const ac = new AbortController();
    ac.abort();
    expect(await run(createFakeChatAdapter({ script: [{ error: 'nope' }] }), ac.signal)).toEqual([]);
    expect(await run(createFakeChatAdapter({ script: [{ component: { kind: 'k', payload: {} } }] }), ac.signal)).toEqual([]);
    expect(await run(createFakeChatAdapter({ script: [{ text: 'hello' }] }), ac.signal)).toEqual([]);
  });
});
