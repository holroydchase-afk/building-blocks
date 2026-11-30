// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MG-2..MG-12 (docs/product/SPEC-MESSENGER-LAYER.md): messenger registry and fake transport. Imports only from '../index'.
// Assumed shapes (spec is silent): conversations are string ids; hub.addMember(conversation, userId, name); hub.removeMember(conversation, userId).
import * as messenger from '../index';
import { andList } from '../../app-kit';

const { createMessengerRegistry, createFakeMessengerHub, MessengerNotFound, MessengerEmpty, MessengerTooLong } = messenger;

const NAMES: Record<string, string> = { a: 'Ann', b: 'Bo', c: 'Cy' };
const kind = (over: Record<string, unknown> = {}) => ({
  kind: 'family',
  people: (_c: string) => ['a', 'b'],
  title: (_c: string, viewer: string) => `Messenger for ${viewer}`,
  ...over,
});

describe('MG-2 registry', () => {
  it('MG-2 register adds a kind, get returns it, unknown is undefined, kinds() keeps registration order', () => {
    const r = createMessengerRegistry();
    r.register(kind({ kind: 'zeta' }));
    r.register(kind({ kind: 'alpha' }));
    expect(r.get('zeta')?.kind).toBe('zeta');
    expect(r.get('nope')).toBeUndefined();
    expect(r.kinds()).toEqual(['zeta', 'alpha']);
  });
  it('MG-2 registering the same name twice throws', () => {
    const r = createMessengerRegistry();
    r.register(kind());
    expect(() => r.register(kind())).toThrow();
  });
});

describe('MG-3 resolve', () => {
  it('MG-3 returns { kind, people, title } for a registered conversation', () => {
    const r = createMessengerRegistry({ kindOf: (c: string) => (c === 'c1' ? 'family' : undefined) });
    r.register(kind());
    const got = r.resolve('c1');
    expect(got?.kind).toBe('family');
    expect(got?.people).toEqual(['a', 'b']);
    expect(typeof got?.title).toBe('function');
  });
  it('MG-3 returns null (never throws) for an unknown conversation or an unregistered kind', () => {
    const r = createMessengerRegistry({ kindOf: (c: string) => (c === 'c2' ? 'ghost' : undefined) });
    r.register(kind());
    expect(r.resolve('c2')).toBeNull();
    expect(r.resolve('zzz')).toBeNull();
    expect(r.resolve(undefined as unknown as string)).toBeNull();
    expect(r.resolve(42 as unknown as string)).toBeNull();
  });
});

describe('MG-4 title per viewer and fallback', () => {
  const make = (title: (c: string, v: string) => string) => {
    const r = createMessengerRegistry({ kindOf: () => 'family', names: NAMES });
    r.register(kind({ title, people: () => ['a', 'b', 'c'] }));
    return r.resolve('c1');
  };
  it('MG-4 title can differ by viewer; the viewer is passed through untouched', () => {
    const got = make((_c, v) => `For ${v}`);
    expect(got?.title('c1', 'a')).toBe('For a');
    expect(got?.title('c1', 'b')).toBe('For b');
  });
  it('MG-4 a throwing or empty title falls back to the other people names via andList', () => {
    const throwing = make(() => { throw new Error('boom'); });
    expect(throwing?.title('c1', 'a')).toBe(andList(['Bo', 'Cy']));
    const empty = make(() => '');
    expect(empty?.title('c1', 'b')).toBe(andList(['Ann', 'Cy']));
  });
});

describe('MG-5..MG-11 fake transport', () => {
  const clock = () => '2026-11-28T10:00:00.000Z';
  const hub = (opts: Record<string, unknown> = {}) => {
    const h = createFakeMessengerHub({ now: clock, ...opts });
    h.addMember('c1', 'a', 'Ann');
    h.addMember('c1', 'b', 'Bo');
    return h;
  };

  it('MG-5 two users exchange messages oldest first, mine only on own lines, name, increasing numeric id, ISO at', async () => {
    const h = hub();
    const a = h.transportFor('a'), b = h.transportFor('b');
    await a.open('c1'); await b.open('c1');
    await a.send('c1', 'hi');
    await b.send('c1', 'hello');
    const va = await a.open('c1'), vb = await b.open('c1');
    expect(va.status).toBe('ready');
    expect(va.lines.map((l: messenger.MessengerLine) => l.text)).toEqual(['hi', 'hello']);
    expect(va.lines.map((l: messenger.MessengerLine) => l.mine)).toEqual([true, false]);
    expect(vb.lines.map((l: messenger.MessengerLine) => l.mine)).toEqual([false, true]);
    expect(va.lines.map((l: messenger.MessengerLine) => l.name)).toEqual(['Ann', 'Bo']);
    expect(va.lines.map((l: messenger.MessengerLine) => l.sender_id)).toEqual(['a', 'b']);
    expect(typeof va.lines[0]?.id).toBe('number');
    expect(va.lines[1]?.id).toBeGreaterThan(va.lines[0]?.id ?? 0);
    expect(va.lines[0]?.at).toBe('2026-11-28T10:00:00.000Z');
  });

  it('MG-6 a non-member and an unknown conversation get MessengerNotFound (P0002) and nothing is stored', async () => {
    const h = hub();
    const c = h.transportFor('c');
    await expect(c.open('c1')).rejects.toBeInstanceOf(MessengerNotFound);
    await expect(c.send('c1', 'sneak')).rejects.toMatchObject({ code: 'P0002' });
    await expect(h.transportFor('a').open('nope')).rejects.toMatchObject({ code: 'P0002' });
    await expect(h.transportFor('a').send('nope', 'x')).rejects.toBeInstanceOf(MessengerNotFound);
    expect(JSON.stringify(h.dump())).not.toContain('sneak');
  });

  it('MG-7 a member added later reads only newer messages; waiting once, then ready', async () => {
    const h = hub();
    await h.transportFor('a').open('c1');
    await h.transportFor('a').send('c1', 'before');
    h.addMember('c1', 'c', 'Cy');
    await h.transportFor('a').send('c1', 'after');
    const c = h.transportFor('c');
    const first = await c.open('c1');
    expect(first.status).toBe('waiting');
    const second = await c.open('c1');
    expect(second.status).toBe('ready');
    expect(second.lines.map((l: messenger.MessengerLine) => l.text)).toEqual(['after']);
  });

  it('MG-8 a removed member is refused at once; the others keep history', async () => {
    const h = hub();
    await h.transportFor('a').open('c1'); await h.transportFor('b').open('c1');
    await h.transportFor('a').send('c1', 'kept');
    h.removeMember('c1', 'b');
    await expect(h.transportFor('b').open('c1')).rejects.toBeInstanceOf(MessengerNotFound);
    await expect(h.transportFor('b').send('c1', 'x')).rejects.toMatchObject({ code: 'P0002' });
    const va = await h.transportFor('a').open('c1');
    expect(va.lines.map((l: messenger.MessengerLine) => l.text)).toEqual(['kept']);
  });

  it('MG-9 send trims; empty or whitespace rejects MessengerEmpty; over 4000 chars rejects MessengerTooLong; nothing stored', async () => {
    const h = hub();
    const a = h.transportFor('a');
    await a.open('c1');
    await a.send('c1', '  padded  ');
    await expect(a.send('c1', '')).rejects.toBeInstanceOf(MessengerEmpty);
    await expect(a.send('c1', ' \n\t ')).rejects.toBeInstanceOf(MessengerEmpty);
    await expect(a.send('c1', 'x'.repeat(4001))).rejects.toBeInstanceOf(MessengerTooLong);
    await a.send('c1', 'y'.repeat(4000));
    const v = await a.open('c1');
    expect(v.lines).toHaveLength(2);
    expect(v.lines[0]?.text).toBe('padded');
  });

  it('MG-10 messages at the same clock time keep send order; ids decide', async () => {
    const h = hub();
    const a = h.transportFor('a');
    await a.open('c1');
    for (const t of ['1', '2', '3', '4']) await a.send('c1', t);
    const v = await a.open('c1');
    expect(v.lines.map((l: messenger.MessengerLine) => l.text)).toEqual(['1', '2', '3', '4']);
    const ids = v.lines.map((l: messenger.MessengerLine) => l.id);
    expect([...ids].sort((x: number, y: number) => x - y)).toEqual(ids);
    expect(new Set(ids).size).toBe(4);
  });

  it('MG-11 dump is a JSON-safe copy and a hub built from it carries on with the same ids', async () => {
    const h = hub();
    await h.transportFor('a').open('c1');
    await h.transportFor('a').send('c1', 'one');
    const snap = h.dump();
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
    const h2 = createFakeMessengerHub({ now: clock, from: snap });
    const v = await h2.transportFor('a').open('c1');
    expect(v.lines.map((l: messenger.MessengerLine) => l.text)).toEqual(['one']);
    await h2.transportFor('a').send('c1', 'two');
    const v2 = await h2.transportFor('a').open('c1');
    expect(v2.lines[1]?.id).toBeGreaterThan(v2.lines[0]?.id ?? 0);
    expect(v2.lines[0]?.id).toBe(v.lines[0]?.id);
    // dump is a copy: mutating it must not change the hub
    (snap as unknown as Record<string, unknown>).mutated = true;
    expect((h.dump() as unknown as Record<string, unknown>).mutated).toBeUndefined();
  });

  it('MG-12 makes no network call and uses no randomness', async () => {
    const fetchSpy = jest.fn();
    const g = globalThis;
    const realFetch = g.fetch;
    g.fetch = fetchSpy;
    const rnd = jest.spyOn(Math, 'random');
    try {
      const h = hub();
      await h.transportFor('a').open('c1');
      await h.transportFor('a').send('c1', 'quiet');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(rnd).not.toHaveBeenCalled();
    } finally {
      g.fetch = realFetch;
      rnd.mockRestore();
    }
  });
});
