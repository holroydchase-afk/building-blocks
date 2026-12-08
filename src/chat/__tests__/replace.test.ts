// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CR-1..CR-10 (docs/product/SPEC-CHAT-LAYER.md, "Update a card in place"): the controller side. Written first, red, by qa-tdd.
// Fixed here: ChatEvent `{ type: 'component-update'; id; kind; payload }`; `component` events and component parts may carry an optional `id`.
// Unknown id -> the update APPENDS as a new component part (stated in the spec). Missing, empty or non-string id -> the event is ignored.
import { createChat, createComponentRegistry, MAX_PAYLOAD_BYTES, type ChatAdapter, type ChatEvent, type ChatMessage, type ChatStore } from '../index';
import { controlled, flush, pinned } from './helpers';

// Built with a cast so the red is the behaviour, not a type error, until the engineer widens ChatEvent.
const card = (id: string | undefined, payload: unknown, kind = 'InfoCard') => ({ type: 'component', kind, payload, ...(id === undefined ? {} : { id }) }) as unknown as ChatEvent;
const upd = (id: unknown, payload: unknown, kind = 'InfoCard') => ({ type: 'component-update', id, kind, payload }) as unknown as ChatEvent;
const done: ChatEvent = { type: 'done' };
const script = (...replies: ChatEvent[][]): ChatAdapter => { let n = 0; return { async *stream() { for (const e of replies[Math.min(n, replies.length - 1)]!) yield e; n += 1; } }; };
type P = { type: string; id?: string; kind?: string; payload?: unknown; fallbackText?: string; text?: string };
const parts = (m: ChatMessage | undefined) => (m?.parts ?? []) as P[];
afterEach(() => { jest.restoreAllMocks(); });

describe('CR-1 a component can carry an id', () => {
  it('CR-1 a component event with an id keeps it on the part; without one the part has no id', async () => {
    const chat = createChat({ adapter: script([card('order', { n: 1 }), card(undefined, { n: 2 }), done]), ...pinned() });
    await chat.send('go');
    const ps = parts(chat.getState().messages[1]);
    expect(ps[0]).toMatchObject({ type: 'component', id: 'order', payload: { n: 1 } });
    expect('id' in (ps[1] as object) && (ps[1] as P).id !== undefined).toBe(false);
  });
});

describe('CR-2 replace in place, same reply', () => {
  it('CR-2 component-update swaps payload and kind at the same index; neighbours and order are untouched; part count unchanged', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    const p = chat.send('go');
    d.push({ type: 'text-delta', text: 'before' }, card('c1', { v: 'old' }), { type: 'text-delta', text: 'after' } as ChatEvent);
    await flush();
    expect(parts(chat.getState().messages[1])).toHaveLength(3);
    d.push(upd('c1', { v: 'new' }, 'Other'), done); d.end();
    await p;
    const ps = parts(chat.getState().messages[1]);
    expect(ps).toHaveLength(3);
    expect(ps[0]).toMatchObject({ type: 'text', text: 'before' });
    expect(ps[1]).toMatchObject({ type: 'component', id: 'c1', kind: 'Other', payload: { v: 'new' } });
    expect(ps[2]).toMatchObject({ type: 'text', text: 'after' });
    expect(chat.getState().messages).toHaveLength(2);
  });
  it('CR-2 the replaced part gets a new fallbackText from its kind', async () => {
    const registry = createComponentRegistry();
    registry.register<{ v: string }>({ kind: 'InfoCard', validate: (p) => ({ ok: true, value: p as { v: string } }), render: () => null, fallbackText: (p) => `card ${(p as { v: string }).v}` });
    const chat = createChat({ adapter: script([card('c1', { v: 'one' }), upd('c1', { v: 'two' }), done]), registry, ...pinned() });
    await chat.send('go');
    expect(parts(chat.getState().messages[1])).toHaveLength(1);
    expect(parts(chat.getState().messages[1])[0]!.fallbackText).toBe('card two');
  });
});

describe('CR-3 replace reaches a card from an earlier reply', () => {
  it('CR-3 a later reply updates the card in the older assistant message; message order and count only grow by the new user turn', async () => {
    const chat = createChat({ adapter: script([card('c1', { v: 'old' }), done], [{ type: 'text-delta', text: 'updated it' } as ChatEvent, upd('c1', { v: 'new' }), done]), ...pinned() });
    await chat.send('one');
    const firstId = chat.getState().messages[1]!.id;
    await chat.send('two');
    const m = chat.getState().messages;
    expect(m.map((x) => x.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    expect(m[1]!.id).toBe(firstId);
    expect(parts(m[1])).toHaveLength(1);
    expect(parts(m[1])[0]).toMatchObject({ id: 'c1', payload: { v: 'new' } });
    expect(parts(m[3]).some((x) => x.type === 'component')).toBe(false); // not duplicated into the new message
  });
  it('CR-3 with two cards of the same id in history the most recent one is replaced', async () => {
    const chat = createChat({ adapter: script([card('dup', { v: 'a' }), done], [card('dup', { v: 'b' }), done], [upd('dup', { v: 'c' }), done]), ...pinned() });
    await chat.send('1'); await chat.send('2'); await chat.send('3');
    const m = chat.getState().messages;
    const vals = m.filter((x) => x.role === 'assistant').flatMap((x) => parts(x)).filter((x) => x.type === 'component').map((x) => (x.payload as { v: string }).v);
    expect(vals).toContain('c');
    expect(vals).not.toContain('b');
  });
});

describe('CR-4 unknown id appends (documented choice)', () => {
  it('CR-4 an update for an id never emitted is appended as a component part carrying that id', async () => {
    const chat = createChat({ adapter: script([upd('nope', { v: 1 }), done]), ...pinned() });
    await chat.send('go');
    const ps = parts(chat.getState().messages[1]);
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ type: 'component', id: 'nope', payload: { v: 1 } });
  });
  it('CR-4 a second update for that id then replaces it rather than appending again', async () => {
    const chat = createChat({ adapter: script([upd('nope', { v: 1 }), upd('nope', { v: 2 }), done]), ...pinned() });
    await chat.send('go');
    const ps = parts(chat.getState().messages[1]);
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ payload: { v: 2 } });
  });
});

describe('CR-5 immutability', () => {
  it('CR-5 an update gives new state, message and parts objects; the previous snapshot is not mutated', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    const p = chat.send('go');
    d.push(card('c1', { v: 'old' })); await flush();
    const before = chat.getState();
    const beforeMsg = before.messages[1]!;
    const beforePart = beforeMsg.parts[0];
    const frozen = JSON.stringify(before);
    d.push(upd('c1', { v: 'new' })); await flush();
    const after = chat.getState();
    expect(after).not.toBe(before);
    expect(after.messages[1]).not.toBe(beforeMsg);
    expect(after.messages[1]!.parts[0]).not.toBe(beforePart);
    expect(JSON.stringify(before)).toBe(frozen);
    d.push(done); d.end(); await p;
  });
  it('CR-5 the adapter cannot reach into state by keeping the payload object it sent', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    const p = chat.send('go');
    const payload = { v: 'x' };
    d.push(card('c1', {}), upd('c1', payload)); await flush();
    payload.v = 'mutated';
    expect(parts(chat.getState().messages[1])[0]!.payload).toEqual({ v: 'x' });
    d.push(done); d.end(); await p;
  });
});

describe('CR-6 limits apply to a replacement', () => {
  it('CR-6 a payload over the cap leaves the existing card as it was and adds nothing', async () => {
    const big = { v: 'x'.repeat(MAX_PAYLOAD_BYTES + 10) };
    const chat = createChat({ adapter: script([card('c1', { v: 'ok' }), upd('c1', big), done]), ...pinned() });
    await chat.send('go');
    const ps = parts(chat.getState().messages[1]);
    expect(ps).toHaveLength(1);
    expect(ps[0]).toMatchObject({ id: 'c1', payload: { v: 'ok' } });
    expect(JSON.stringify(chat.getState())).not.toContain('xxxxxxxxxx');
  });
  it('CR-6 a replace at the part cap does not count as a new part and does not add "(more not shown)"', async () => {
    const evs: ChatEvent[] = [card('c1', { v: 0 })];
    for (let i = 0; i < 19; i += 1) evs.push(card(`o${i}`, { v: i }));
    evs.push(upd('c1', { v: 'new' }), done);
    const chat = createChat({ adapter: script(evs), ...pinned() });
    await chat.send('go');
    const ps = parts(chat.getState().messages[1]);
    expect(ps).toHaveLength(20);
    expect(ps[0]).toMatchObject({ payload: { v: 'new' } });
    expect(ps.some((x) => x.text === '(more not shown)')).toBe(false);
  });
  it('CR-6 an append (unknown id) at the part cap is dropped like any other part', async () => {
    const evs: ChatEvent[] = [];
    for (let i = 0; i < 20; i += 1) evs.push(card(`o${i}`, { v: i }));
    evs.push(upd('fresh', { v: 1 }), done);
    const chat = createChat({ adapter: script(evs), ...pinned() });
    await chat.send('go');
    const ps = parts(chat.getState().messages[1]);
    expect(ps).toHaveLength(21);
    expect(ps[20]).toMatchObject({ type: 'text', text: '(more not shown)' });
    expect(ps.some((x) => x.id === 'fresh')).toBe(false);
  });
});

describe('CR-7 bad events never throw', () => {
  it.each([[undefined], [''], [42], [null], [{}]])('CR-7 an update with id %p is ignored: no part added, no error, reply still ends', async (bad) => {
    const chat = createChat({ adapter: script([card('c1', { v: 1 }), upd(bad, { v: 2 }), done]), ...pinned() });
    await expect(chat.send('go')).resolves.toBeUndefined();
    const s = chat.getState();
    expect(s.status).toBe('idle');
    expect(parts(s.messages[1])).toHaveLength(1);
    expect(parts(s.messages[1])[0]).toMatchObject({ payload: { v: 1 } });
  });
  it('CR-7 an id like __proto__ or constructor is an ordinary id and Object.prototype is untouched', async () => {
    const chat = createChat({ adapter: script([card('__proto__', { v: 1 }), upd('__proto__', { v: 2 }), upd('constructor', { v: 3 }), done]), ...pinned() });
    await chat.send('go');
    expect(parts(chat.getState().messages[1]).map((x) => x.id)).toEqual(['__proto__', 'constructor']);
    expect(({} as Record<string, unknown>).v).toBeUndefined();
  });
});

describe('CR-8 an update-only reply', () => {
  it('CR-8 a reply that only updates an existing card makes no empty "(no reply)" bubble and ends idle', async () => {
    const chat = createChat({ adapter: script([card('c1', { v: 'old' }), done], [upd('c1', { v: 'new' }), done]), ...pinned() });
    await chat.send('one');
    await chat.send('two');
    const s = chat.getState();
    expect(s.status).toBe('idle');
    expect(s.messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(JSON.stringify(s)).not.toContain('(no reply)');
    expect(parts(s.messages[1])[0]).toMatchObject({ payload: { v: 'new' } });
  });
});

describe('CR-9 stale and failed streams', () => {
  it('CR-9 after stop() or reset() a late update from an adapter that ignores abort changes nothing', async () => {
    for (const how of ['stop', 'reset'] as const) {
      const d = controlled({ ignoreAbort: true });
      const chat = createChat({ adapter: d.adapter, ...pinned() });
      const p = chat.send('go');
      d.push(card('c1', { v: 'old' })); await flush();
      chat[how]();
      const snap = JSON.stringify(chat.getState());
      d.push(upd('c1', { v: 'late' }), upd('zzz', { v: 'late' }), done); d.end(); await p; await flush();
      expect(JSON.stringify(chat.getState())).toBe(snap);
    }
  });
  it('CR-9 an update applied before an error stays applied, and retry does not resurrect the old payload', async () => {
    let n = 0;
    const adapter: ChatAdapter = { async *stream() { n += 1; if (n === 1) { yield card('c1', { v: 'old' }); yield upd('c1', { v: 'mid' }); yield { type: 'error', message: 'Dropped' } as ChatEvent; } else { yield { type: 'text-delta', text: 'ok' } as ChatEvent; yield done; } } };
    const chat = createChat({ adapter, ...pinned() });
    await chat.send('go');
    expect(chat.getState().status).toBe('error');
    expect(parts(chat.getState().messages[1])[0]).toMatchObject({ payload: { v: 'mid' } });
    await chat.retry();
    expect(chat.getState().status).toBe('idle');
    expect(JSON.stringify(chat.getState())).not.toContain('"old"');
  });
});

describe('CR-10 the adapter and the store see the replaced card', () => {
  it('CR-10 the next send hands the adapter the replaced payload, not the original', async () => {
    const d = controlled();
    const chat = createChat({ adapter: d.adapter, ...pinned() });
    const p1 = chat.send('one');
    d.push(card('c1', { v: 'old' }), upd('c1', { v: 'new' }), done); d.end(); await p1;
    const p2 = chat.send('two'); d.push(done); d.end(); await p2;
    expect(JSON.stringify(d.inputs[1])).toContain('new');
    expect(JSON.stringify(d.inputs[1])).not.toContain('old');
  });
  it('CR-10 store.save runs once per finished reply and holds the replaced payload; load keeps a part id', async () => {
    const saves: ChatMessage[][] = [];
    const store: ChatStore = { load: async () => [], save: async (m) => { saves.push(JSON.parse(JSON.stringify(m))); } };
    const chat = createChat({ adapter: script([card('c1', { v: 'old' }), upd('c1', { v: 'new' }), done]), store, ...pinned() });
    await chat.send('go'); await flush();
    expect(saves).toHaveLength(1);
    expect(JSON.stringify(saves[0])).toContain('new');
    expect(JSON.stringify(saves[0])).not.toContain('old');
    const loaded: ChatMessage[] = JSON.parse(JSON.stringify(saves[0]));
    const again = createChat({ adapter: script([done]), store: { load: async () => loaded, save: async () => undefined }, ...pinned() });
    await flush();
    expect(parts(again.getState().messages[1])[0]).toMatchObject({ id: 'c1' });
  });
});
