// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CH-3..CH-13 (docs/product/SPEC-CHAT-LAYER.md): the pure controller. Written first, red, by qa-tdd. Ids and time are pinned.
import { ChatBusy, ChatEmpty, ChatTooLong, createChat, createComponentRegistry, type ChatAdapter, type ChatState } from '../index';
import { controlled, flush, pinned, replying } from './helpers';

afterEach(() => { jest.restoreAllMocks(); });
const text = (m: { parts: { type: string; text?: string }[] }) => m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('');

describe('CH-3 send, states and subscribers', () => {
  it('CH-3 send("hi") goes idle, sending, streaming, idle; user then assistant; ids from newId; at from now; text is the joined deltas', async () => {
    const chat = createChat({ adapter: replying('Hel', 'lo ', 'there'), ...pinned() });
    const seen: string[] = [];
    const states: ChatState[] = [];
    chat.subscribe(() => { const s = chat.getState(); states.push(s); if (seen[seen.length - 1] !== s.status) seen.push(s.status); });
    expect(chat.getState().status).toBe('idle');
    await chat.send('hi');
    expect(['idle', ...seen]).toEqual(['idle', 'sending', 'streaming', 'idle']);
    const { messages } = chat.getState();
    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({ id: 'm1', role: 'user', status: 'done', at: 1_700_000_000_000 });
    expect(text(messages[0]!)).toBe('hi');
    expect(messages[1]).toMatchObject({ id: 'm2', role: 'assistant', status: 'done', at: 1_700_000_000_000 });
    expect(text(messages[1]!)).toBe('Hello there');
    expect(new Set(states).size).toBe(states.length); // one call per change, each a new state object
  });
  it('CH-3 unsubscribe stops calls', async () => {
    const chat = createChat({ adapter: replying('a'), ...pinned() });
    const fn = jest.fn();
    const off = chat.subscribe(fn);
    off();
    await chat.send('hi');
    expect(fn).toHaveBeenCalledTimes(0);
  });
});

describe('CH-4 trimming and limits', () => {
  it('CH-4 empty and blank are refused with ChatEmpty and nothing is stored or sent', async () => {
    const stream = jest.fn();
    const chat = createChat({ adapter: { stream } as unknown as ChatAdapter, ...pinned() });
    await expect(chat.send('')).rejects.toBeInstanceOf(ChatEmpty);
    await expect(chat.send('   ')).rejects.toBeInstanceOf(ChatEmpty);
    expect(stream).not.toHaveBeenCalled();
    expect(chat.getState().messages).toEqual([]);
    expect(chat.getState().status).toBe('idle');
  });
  it('CH-4 4001 characters reject with ChatTooLong, exactly 4000 is accepted, and send trims', async () => {
    const chat = createChat({ adapter: replying('ok'), ...pinned() });
    await expect(chat.send('a'.repeat(4001))).rejects.toBeInstanceOf(ChatTooLong);
    expect(chat.getState().messages).toEqual([]);
    await expect(chat.send('a'.repeat(4000))).resolves.toBeUndefined();
    await chat.send('  trimmed  ');
    const users = chat.getState().messages.filter((m) => m.role === 'user');
    expect(text(users[1]!)).toBe('trimmed');
  });
  it('CH-4 boundary: a custom maxTextLength of 5 is honored and measured after trimming', async () => {
    const chat = createChat({ adapter: replying('ok'), maxTextLength: 5, ...pinned() });
    await expect(chat.send('abcdef')).rejects.toBeInstanceOf(ChatTooLong);
    await expect(chat.send('abcde')).resolves.toBeUndefined();
    await expect(chat.send('  abcde  ')).resolves.toBeUndefined(); // length is measured after trim
  });
});

describe('CH-5 busy', () => {
  it('CH-5 send while sending or streaming rejects with ChatBusy and the first reply finishes with 2 messages', async () => {
    const c = controlled();
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const first = chat.send('one');
    await expect(chat.send('two')).rejects.toBeInstanceOf(ChatBusy); // status is sending
    c.push({ type: 'text-delta', text: 'a' });
    await flush();
    expect(chat.getState().status).toBe('streaming');
    await expect(chat.send('two')).rejects.toBeInstanceOf(ChatBusy); // the same action twice
    c.push({ type: 'text-delta', text: 'b' }, { type: 'done' });
    c.end();
    await first;
    expect(chat.getState().messages).toHaveLength(2);
    expect(text(chat.getState().messages[1]!)).toBe('ab');
    expect(c.inputs).toHaveLength(1);
  });
});

describe('CH-6 stop', () => {
  it('CH-6 stop() while streaming aborts the signal, keeps the 2 deltas, marks the message stopped, status idle', async () => {
    const c = controlled();
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const p = chat.send('hi');
    c.push({ type: 'text-delta', text: 'ab' }, { type: 'text-delta', text: 'cd' });
    await flush();
    chat.stop();
    expect(c.signals[0]!.aborted).toBe(true);
    await p;
    const last = chat.getState().messages[1]!;
    expect(last.status).toBe('stopped');
    expect(text(last)).toBe('abcd');
    expect(chat.getState().status).toBe('idle');
  });
  it('CH-6 stop() while idle does nothing and does not throw', () => {
    const chat = createChat({ adapter: replying('x'), ...pinned() });
    const before = chat.getState();
    const fn = jest.fn();
    chat.subscribe(fn);
    expect(() => chat.stop()).not.toThrow();
    expect(chat.getState()).toBe(before);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('CH-7 stale streams', () => {
  it.each(['stop', 'reset'] as const)('CH-7 after %s(), 3 more deltas from an adapter that ignores abort change nothing', async (how) => {
    const c = controlled({ ignoreAbort: true });
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const p = chat.send('hi');
    c.push({ type: 'text-delta', text: 'ab' });
    await flush();
    chat[how]();
    const snap = chat.getState();
    const fn = jest.fn();
    chat.subscribe(fn);
    c.push({ type: 'text-delta', text: 'x' }, { type: 'text-delta', text: 'y' }, { type: 'text-delta', text: 'z' }, { type: 'done' });
    c.end();
    await p;
    await flush();
    expect(chat.getState()).toEqual(snap);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('CH-8 errors', () => {
  it('CH-8 an error event keeps the partial text as an error message with the adapter message and send does not throw', async () => {
    const c = controlled();
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const p = chat.send('hi');
    c.push({ type: 'text-delta', text: 'part' }, { type: 'error', message: 'Out of credit' });
    await expect(p).resolves.toBeUndefined();
    const s = chat.getState();
    expect(s.status).toBe('error');
    expect(s.error).toBe('Out of credit');
    expect(s.messages[1]).toMatchObject({ status: 'error' });
    expect(text(s.messages[1]!)).toBe('part');
  });
  it.each([['a plain value', 'boom'], ['an object', { code: 7 }], ['an Error', new Error('stack words')]])('CH-8 an iterator that throws %s gives "Something went wrong" and never throws out of send', async (_n, thrown) => {
    const c = controlled();
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const p = chat.send('hi');
    c.push({ type: 'text-delta', text: 'p' });
    c.fail(thrown);
    await expect(p).resolves.toBeUndefined();
    expect(chat.getState().status).toBe('error');
    expect(chat.getState().error).toBe('Something went wrong');
    expect(chat.getState().messages[1]!.status).toBe('error');
  });
  it('CH-8 an adapter whose stream() itself throws is an error state, not a throw', async () => {
    const chat = createChat({ adapter: { stream() { throw 'nope'; } } as unknown as ChatAdapter, ...pinned() });
    await expect(chat.send('hi')).resolves.toBeUndefined();
    expect(chat.getState().status).toBe('error');
  });
});

describe('CH-9 retry', () => {
  it('CH-9 retry() re-sends the last user message, replaces the failed assistant message, keeps 1 user message', async () => {
    let calls = 0;
    const seen: number[] = [];
    const adapter: ChatAdapter = {
      async *stream({ messages }) {
        calls += 1; seen.push(messages.length);
        if (calls === 1) { yield { type: 'text-delta', text: 'half' }; yield { type: 'error', message: 'Try again' }; return; }
        yield { type: 'text-delta', text: 'whole' }; yield { type: 'done' };
      },
    };
    const chat = createChat({ adapter, ...pinned() });
    await chat.send('hi');
    expect(chat.getState().status).toBe('error');
    await chat.retry();
    const { messages, status, error } = chat.getState();
    expect(messages.filter((m) => m.role === 'user')).toHaveLength(1);
    expect(messages).toHaveLength(2);
    expect(text(messages[1]!)).toBe('whole');
    expect(messages[1]!.status).toBe('done');
    expect(status).toBe('idle');
    expect(error).toBeUndefined();
    expect(seen).toEqual([1, 1]); // the failed reply is not sent back to the adapter
  });
  it('CH-9 retry() with no error does nothing', async () => {
    const stream = jest.fn(replying('x').stream);
    const chat = createChat({ adapter: { stream }, ...pinned() });
    await chat.retry();
    expect(stream).not.toHaveBeenCalled();
    await chat.send('hi');
    const before = chat.getState();
    await chat.retry();
    expect(chat.getState()).toBe(before);
    expect(stream).toHaveBeenCalledTimes(1);
  });
});

describe('CH-10 reset', () => {
  it('CH-10 reset() aborts the stream, clears 4 messages and the error, status idle, and the next send gets a fresh list', async () => {
    const c = controlled();
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const a = chat.send('one'); c.push({ type: 'done' }); c.end(); await a;
    const b = chat.send('two'); c.push({ type: 'text-delta', text: 'x' }); await flush();
    expect(chat.getState().messages).toHaveLength(4);
    chat.reset();
    expect(c.signals[1]!.aborted).toBe(true);
    expect(chat.getState()).toMatchObject({ messages: [], status: 'idle' });
    expect(chat.getState().error).toBeUndefined();
    await b;
    const d = chat.send('three'); c.push({ type: 'done' }); c.end(); await d;
    expect(c.inputs[2]).toHaveLength(1);
  });
  it('CH-10 reset() clears an error state', async () => {
    const chat = createChat({ adapter: { async *stream() { yield { type: 'error', message: 'bad' }; } }, ...pinned() });
    await chat.send('hi');
    expect(chat.getState().status).toBe('error');
    chat.reset();
    expect(chat.getState()).toMatchObject({ status: 'idle', messages: [] });
    expect(chat.getState().error).toBeUndefined();
  });
});

describe('CH-11 caps', () => {
  const reg = () => { const r = createComponentRegistry(); r.register({ kind: 'x', validate: (v) => ({ ok: true, value: v }), render: () => null, fallbackText: () => 'x' }); return r; };
  it('CH-11 21 parts with maxParts 20 keeps 20, adds "(more not shown)", stays done', async () => {
    const adapter: ChatAdapter = { async *stream() { for (let i = 0; i < 21; i += 1) yield { type: 'component', kind: 'x', payload: { i } }; yield { type: 'done' }; } };
    const chat = createChat({ adapter, registry: reg(), maxParts: 20, ...pinned() });
    await chat.send('hi');
    const m = chat.getState().messages[1]!;
    expect(m.status).toBe('done');
    expect(m.parts).toHaveLength(21);
    expect(m.parts.slice(0, 20).every((p) => p.type === 'component')).toBe(true);
    expect(m.parts[20]).toEqual({ type: 'text', text: '(more not shown)' });
  });
  it('CH-11 exactly maxParts parts is not truncated', async () => {
    const adapter: ChatAdapter = { async *stream() { for (let i = 0; i < 20; i += 1) yield { type: 'component', kind: 'x', payload: { i } }; yield { type: 'done' }; } };
    const chat = createChat({ adapter, registry: reg(), ...pinned() });
    await chat.send('hi');
    expect(chat.getState().messages[1]!.parts).toHaveLength(20);
  });
  it('CH-11 total text over the cap is cut at the cap and never thrown', async () => {
    const chat = createChat({ adapter: replying('abcdef', 'ghijkl'), maxTextLength: 10, ...pinned() });
    await expect(chat.send('hi')).resolves.toBeUndefined();
    expect(text(chat.getState().messages[1]!)).toBe('abcdefghij');
    expect(chat.getState().messages[1]!.status).toBe('done');
  });
  it('CH-11 a done with no parts yields one text part "(no reply)"', async () => {
    const chat = createChat({ adapter: replying(), ...pinned() });
    await chat.send('hi');
    expect(chat.getState().messages[1]!.parts).toEqual([{ type: 'text', text: '(no reply)' }]);
  });
});

describe('CH-12 copies and immutability', () => {
  it('CH-12 an adapter that mutates its messages argument changes nothing in getState()', async () => {
    const adapter: ChatAdapter = {
      async *stream({ messages }) {
        messages.push({ id: 'evil', role: 'user', parts: [], status: 'done', at: 0 });
        (messages[0]!.parts[0] as { text: string }).text = 'HACKED';
        messages.length = 0;
        yield { type: 'text-delta', text: 'ok' };
        yield { type: 'done' };
      },
    };
    const chat = createChat({ adapter, ...pinned() });
    await chat.send('hi');
    const { messages } = chat.getState();
    expect(messages).toHaveLength(2);
    expect(text(messages[0]!)).toBe('hi');
  });
  it('CH-12 getState() before and after a delta are different objects and the old one is untouched', async () => {
    const c = controlled();
    const chat = createChat({ adapter: c.adapter, ...pinned() });
    const p = chat.send('hi');
    c.push({ type: 'text-delta', text: 'a' }); await flush();
    const s1 = chat.getState(); const m1 = s1.messages[1]!; const t1 = text(m1);
    c.push({ type: 'text-delta', text: 'b' }); await flush();
    const s2 = chat.getState();
    expect(s2).not.toBe(s1);
    expect(s2.messages).not.toBe(s1.messages);
    expect(s2.messages[1]).not.toBe(m1);
    expect(text(m1)).toBe(t1);
    expect(t1).toBe('a');
    c.push({ type: 'done' }); c.end(); await p;
  });
});

describe('CH-13 no logging, store', () => {
  it('CH-13 message text "secret-text" causes 0 console calls (also on error and stop)', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => {}));
    const chat = createChat({ adapter: replying('secret-text'), ...pinned() });
    await chat.send('secret-text');
    // eslint-disable-next-line require-yield
    const bad = createChat({ adapter: { async *stream() { throw new Error('secret-text'); } }, ...pinned() });
    await bad.send('secret-text');
    bad.retry(); bad.reset();
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
  it('CH-13 a ChatStore save gets the finished list once per completed reply, not per delta', async () => {
    const save = jest.fn(() => Promise.resolve());
    const chat = createChat({ adapter: replying('a', 'b', 'c'), store: { load: () => Promise.resolve([]), save }, ...pinned() });
    await chat.send('one');
    await flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect((save.mock.calls[0] as unknown as [unknown[]])[0]).toHaveLength(2);
    await chat.send('two');
    await flush();
    expect(save).toHaveBeenCalledTimes(2);
  });
  it('CH-13 a load failure starts empty and does not throw', async () => {
    const chat = createChat({ adapter: replying('a'), store: { load: () => Promise.reject(new Error('disk')), save: () => Promise.resolve() }, ...pinned() });
    await flush();
    expect(chat.getState().messages).toEqual([]);
    await expect(chat.send('hi')).resolves.toBeUndefined();
    expect(chat.getState().messages).toHaveLength(2);
  });
});
