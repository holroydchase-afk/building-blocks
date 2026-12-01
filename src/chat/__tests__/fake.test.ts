// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CH-25 (docs/product/SPEC-CHAT-LAYER.md): the fake adapter. Written first, red, by qa-tdd.
// Fixed here (QA-R3): script steps are { text } | { component: { kind, payload } } | { error } | { hang: true };
// clock is { sleep(ms): Promise<void> }, which this file fakes by hand.
import { createFakeChatAdapter, type ChatEvent } from '../index';
import { flush } from './helpers';

const run = async (a: ReturnType<typeof createFakeChatAdapter>, signal = new AbortController().signal): Promise<ChatEvent[]> => {
  const out: ChatEvent[] = [];
  for await (const e of a.stream({ messages: [], signal })) out.push(e);
  return out;
};
function fakeClock() {
  let t = 0; const waits: { at: number; r: () => void }[] = [];
  return {
    sleep: (ms: number) => new Promise<void>((r) => { waits.push({ at: t + ms, r }); }),
    advance(ms: number) { t += ms; for (const w of waits.filter((x) => x.at <= t)) { waits.splice(waits.indexOf(w), 1); w.r(); } },
  };
}
afterEach(() => { jest.restoreAllMocks(); });

describe('CH-25 fake adapter', () => {
  it('CH-25 steps replay in order, one per stream call, and wrap to the first after the last', async () => {
    const a = createFakeChatAdapter({ script: [{ text: 'one' }, { text: 'two' }] });
    const joined = (evs: ChatEvent[]) => evs.map((e) => (e.type === 'text-delta' ? e.text : '')).join('');
    expect(joined(await run(a))).toBe('one');
    expect(joined(await run(a))).toBe('two');
    expect(joined(await run(a))).toBe('one');
  });
  it('CH-25 text arrives as deltas of at most 12 characters, joined equal to the text, then done', async () => {
    const txt = 'The quick brown fox jumps over the lazy dog.';
    const evs = await run(createFakeChatAdapter({ script: [{ text: txt }] }));
    const deltas = evs.filter((e): e is Extract<ChatEvent, { type: 'text-delta' }> => e.type === 'text-delta');
    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.every((d) => d.text.length >= 1 && d.text.length <= 12)).toBe(true);
    expect(deltas.map((d) => d.text).join('')).toBe(txt);
    expect(evs[evs.length - 1]).toEqual({ type: 'done' });
  });
  it('CH-25 a component step and an error step', async () => {
    const a = createFakeChatAdapter({ script: [{ component: { kind: 'InfoCard', payload: { title: 't', body: 'b' } } }, { error: 'Pretend failure' }] });
    expect(await run(a)).toEqual([{ type: 'component', kind: 'InfoCard', payload: { title: 't', body: 'b' } }, { type: 'done' }]);
    expect(await run(a)).toEqual([{ type: 'error', message: 'Pretend failure' }]);
  });
  it('CH-25 with delayMs 40 on a fake clock the first delta lands at 40 ms and not at 39', async () => {
    const clock = fakeClock();
    const it = createFakeChatAdapter({ script: [{ text: 'hello' }], delayMs: 40, clock }).stream({ messages: [], signal: new AbortController().signal })[Symbol.asyncIterator]();
    let got: ChatEvent | undefined;
    const p = it.next().then((r) => { got = r.value as ChatEvent; });
    await flush();
    clock.advance(39); await flush();
    expect(got).toBeUndefined();
    clock.advance(1); await p;
    expect(got).toEqual({ type: 'text-delta', text: 'hello' });
  });
  it('CH-25 with delayMs unset no timer is used', async () => {
    const st = jest.spyOn(globalThis, 'setTimeout');
    const si = jest.spyOn(globalThis, 'setInterval');
    await run(createFakeChatAdapter({ script: [{ text: 'a fairly long reply that needs several deltas' }] }));
    expect(st).not.toHaveBeenCalled();
    expect(si).not.toHaveBeenCalled();
  });
  it('CH-25 hang ends only on abort and then the stream stops cleanly (no throw)', async () => {
    const ac = new AbortController();
    let finished = false;
    const p = run(createFakeChatAdapter({ script: [{ hang: true }] }), ac.signal).then((r) => { finished = true; return r; });
    await flush(); await flush();
    expect(finished).toBe(false);
    ac.abort();
    await expect(p).resolves.toEqual(expect.any(Array));
    expect(finished).toBe(true);
  });
  it('CH-25 an already aborted signal on a hang step ends at once', async () => {
    const ac = new AbortController(); ac.abort();
    await expect(run(createFakeChatAdapter({ script: [{ hang: true }] }), ac.signal)).resolves.toEqual(expect.any(Array));
  });
  it('CH-25 an empty script does not throw', async () => {
    await expect(run(createFakeChatAdapter({ script: [] }))).resolves.toEqual(expect.any(Array));
  });
});
