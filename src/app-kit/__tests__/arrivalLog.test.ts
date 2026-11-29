// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-6 and SH-7 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/app-kit/arrivalLog.ts:
//   createArrivalLog({ kv, keyPrefix, max = 200 }) -> { load(userId): Promise<Arrival[]>; record(userId, id, arrivedAt): Promise<void>; clear(userId): Promise<void> }
//   Arrival = { id: string; arrived_at: number }; key is `${keyPrefix}.${userId}`.
//   timingReport(arrivals, items: { id; published_at: string }[], { title, goalSeconds = 60, minSamples = 10 }) -> { count, p50s, p90s, text }
import { memoryKV, type KV } from '../../platform';
import { createArrivalLog, timingReport } from '../arrivalLog';

const make = (kv: KV, max?: number) => createArrivalLog({ kv, keyPrefix: 'app.arrivals.v1', ...(max === undefined ? {} : { max }) });
const throwingKv = (sync: boolean): KV => {
  const boom = (): never => { throw new Error('disk'); };
  return sync
    ? { getItem: boom as never, setItem: boom as never, removeItem: boom as never }
    : { getItem: async () => boom(), setItem: async () => boom(), removeItem: async () => boom() };
};
const U = 'user-1';

describe('SH-6 createArrivalLog', () => {
  it('SH-6 keeps the first arrival per id', async () => {
    const log = make(memoryKV());
    await log.record(U, 'p1', 2_000);
    await log.record(U, 'p1', 9_000);
    await log.record(U, 'p2', 5_000);
    expect(await log.load(U)).toEqual([{ id: 'p1', arrived_at: 2_000 }, { id: 'p2', arrived_at: 5_000 }]);
  });
  it('SH-6 keeps at most 200 by default, newest win', async () => {
    const log = make(memoryKV());
    for (let i = 0; i < 205; i++) await log.record(U, `p${i}`, i);
    const a = await log.load(U);
    expect(a).toHaveLength(200);
    expect(a[0]!.id).toBe('p5');
    expect(a[199]!.id).toBe('p204');
  });
  it('SH-6 max is an option', async () => {
    const log = make(memoryKV(), 3);
    for (let i = 0; i < 5; i++) await log.record(U, `p${i}`, i);
    expect((await log.load(U)).map((a) => a.id)).toEqual(['p2', 'p3', 'p4']);
  });
  it('SH-6 an arrival trimmed away may be recorded again', async () => {
    const log = make(memoryKV(), 2);
    for (const id of ['a', 'b', 'c']) await log.record(U, id, 1);
    await log.record(U, 'a', 9);
    expect(await log.load(U)).toEqual([{ id: 'c', arrived_at: 1 }, { id: 'a', arrived_at: 9 }]);
  });
  it('SH-6 two users on one phone never share a log; clear removes only one', async () => {
    const kv = memoryKV();
    const log = make(kv);
    await log.record('u1', 'p1', 1);
    await log.record('u2', 'p2', 2);
    expect(await log.load('u1')).toEqual([{ id: 'p1', arrived_at: 1 }]);
    await log.clear('u1');
    expect(await log.load('u1')).toEqual([]);
    expect(await log.load('u2')).toEqual([{ id: 'p2', arrived_at: 2 }]);
    expect(Object.keys(kv.dump())).toEqual(['app.arrivals.v1.u2']);
  });
  it('SH-6 load drops entries without a string id and a number arrived_at', async () => {
    const raw = JSON.stringify([
      { id: 'ok', arrived_at: 1 }, { id: 5, arrived_at: 2 }, { id: 'x', arrived_at: '3' }, { arrived_at: 4 }, { id: 'y' }, null, 'str', 7,
    ]);
    expect(await make(memoryKV({ 'app.arrivals.v1.user-1': raw })).load(U)).toEqual([{ id: 'ok', arrived_at: 1 }]);
  });
  it.each(['{not json', '{"id":"a","arrived_at":1}', 'null', ''])('SH-6 damaged or non-array store %j gives []', async (raw) => {
    expect(await make(memoryKV({ 'app.arrivals.v1.user-1': raw })).load(U)).toEqual([]);
  });
  it('SH-6 recording over a damaged store starts a fresh log', async () => {
    const log = make(memoryKV({ 'app.arrivals.v1.user-1': '{not json' }));
    await log.record(U, 'p1', 1);
    expect(await log.load(U)).toEqual([{ id: 'p1', arrived_at: 1 }]);
  });
  it.each([true, false])('SH-6 a store that throws (sync=%s): load gives [], record and clear never throw', async (sync) => {
    const log = make(throwingKv(sync));
    await expect(log.load(U)).resolves.toEqual([]);
    await expect(log.record(U, 'p1', 1)).resolves.toBeUndefined();
    await expect(log.clear(U)).resolves.toBeUndefined();
  });
});

describe('SH-7 timingReport', () => {
  const t0 = Date.parse('2026-11-01T12:00:00Z');
  const iso = (ms: number) => new Date(ms).toISOString();
  const ten = () => ({
    arrivals: Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, arrived_at: t0 + (i + 1) * 10_000 })),
    items: Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, published_at: iso(t0) })),
  });
  const opts = { title: 'Notice timing' };

  it('SH-7 p50 and p90 by nearest rank, title first, goal no when p90 is over 60', () => {
    const { arrivals, items } = ten();
    const r = timingReport(arrivals, items, opts);
    expect(r.count).toBe(10);
    expect(r.p50s).toBe(50);
    expect(r.p90s).toBe(90);
    const lines = r.text.split('\n');
    expect(lines[0]).toBe('Notice timing');
    expect(r.text).toContain('90% arrived within: 90 seconds');
    expect(r.text).toContain('Half arrived within: 50 seconds');
    expect(r.text).toContain('Meets the 60-second goal: no');
    expect(r.text).toContain('10, 20, 30, 40, 50, 60, 70, 80, 90, 100');
  });
  it('SH-7 goal yes when p90 is at or under the goal (boundary 60 is yes)', () => {
    const arrivals = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, arrived_at: t0 + (i === 9 ? 60_000 : 1_000) }));
    const items = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, published_at: iso(t0) }));
    const r = timingReport(arrivals, items, opts);
    expect(r.p90s).toBe(1);
    expect(r.text).toContain('Meets the 60-second goal: yes');
    const slow = arrivals.map((a, i) => (i >= 8 ? { ...a, arrived_at: t0 + 60_000 } : a));
    expect(timingReport(slow, items, opts).p90s).toBe(60);
    expect(timingReport(slow, items, opts).text).toContain('goal: yes');
    const slower = arrivals.map((a, i) => (i >= 8 ? { ...a, arrived_at: t0 + 61_000 } : a));
    expect(timingReport(slower, items, opts).text).toContain('goal: no');
  });
  it('SH-7 goalSeconds and minSamples are options', () => {
    const { arrivals, items } = ten();
    expect(timingReport(arrivals, items, { ...opts, goalSeconds: 120 }).text).toContain('Meets the 120-second goal: yes');
    expect(timingReport(arrivals.slice(0, 3), items, { ...opts, minSamples: 3 }).text).not.toContain('not enough');
    expect(timingReport(arrivals.slice(0, 3), items, opts).text).toContain('not enough');
    expect(timingReport(arrivals.slice(0, 3), items, opts).text).toContain('(need 10)');
    expect(timingReport(arrivals.slice(0, 3), items, { ...opts, minSamples: 4 }).text).toContain('(need 4)');
  });
  it('SH-7 ids not in items are left out, and the text carries no ids', () => {
    const r = timingReport(
      [{ id: 'secret-id-123', arrived_at: 5_000 }, { id: 'gone', arrived_at: 1 }],
      [{ id: 'secret-id-123', published_at: iso(0) }], opts);
    expect(r.count).toBe(1);
    expect(r.text).not.toContain('secret-id-123');
    expect(r.text).not.toContain('gone');
    expect(r.text).toContain('not enough');
  });
  it('SH-7 a notice that arrived before its publish time counts as 0 seconds, never negative', () => {
    const r = timingReport([{ id: 'a', arrived_at: t0 - 30_000 }], [{ id: 'a', published_at: iso(t0) }], opts);
    expect(r.count).toBe(1);
    expect(r.p50s).toBe(0);
    expect(r.p90s).toBe(0);
    expect(r.text).not.toMatch(/-\d/);
  });
  it('SH-7 delays are whole seconds (rounded)', () => {
    const r = timingReport([{ id: 'a', arrived_at: t0 + 1_400 }, { id: 'b', arrived_at: t0 + 1_600 }],
      [{ id: 'a', published_at: iso(t0) }, { id: 'b', published_at: iso(t0) }], opts);
    expect(r.text).toContain('1, 2');
  });
  it('SH-7 empty input: count 0, no percentiles, dashes, not enough', () => {
    const r = timingReport([], [], opts);
    expect(r.count).toBe(0);
    expect(r.p50s).toBeNull();
    expect(r.p90s).toBeNull();
    expect(r.text).toContain('-');
    expect(r.text).toContain('not enough');
  });
  it('SH-7 a single sample: p50 and p90 are that sample', () => {
    const r = timingReport([{ id: 'a', arrived_at: t0 + 7_000 }], [{ id: 'a', published_at: iso(t0) }], opts);
    expect([r.p50s, r.p90s]).toEqual([7, 7]);
  });
  it('SH-7 an unparseable published_at is not counted as a number', () => {
    const r = timingReport([{ id: 'a', arrived_at: 5 }], [{ id: 'a', published_at: 'not a date' }], opts);
    expect(r.text).not.toContain('NaN');
  });
});
