// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-1..SH-8 post-build tests by qa-tdd, 2026-11-28: boundaries, privacy, throwing stores.
import { memoryKV, type KV } from '../../platform';
import { createArrivalLog, timingReport } from '../arrivalLog';
import { createDataPrefs } from '../dataPrefs';
import { createLastPicks } from '../lastPicks';

const throwingKv = (sync: boolean): KV => {
  const boom = (): never => { throw new Error('disk'); };
  return sync
    ? { getItem: boom as never, setItem: boom as never, removeItem: boom as never }
    : { getItem: async () => boom(), setItem: async () => boom(), removeItem: async () => boom() };
};
const iso = (ms: number): string => new Date(ms).toISOString();

describe('SH-6 arrival log post-build', () => {
  it.each([true, false])('SH-6 record, load and clear never throw on a throwing store (sync=%s)', async (sync) => {
    const log = createArrivalLog({ kv: throwingKv(sync), keyPrefix: 'k' });
    await expect(log.record('u', 'a', 1)).resolves.toBeUndefined();
    await expect(log.load('u')).resolves.toEqual([]);
    await expect(log.clear('u')).resolves.toBeUndefined();
  });
  it('SH-6 max of 1 keeps only the newest', async () => {
    const log = createArrivalLog({ kv: memoryKV(), keyPrefix: 'k', max: 1 });
    await log.record('u', 'a', 1);
    await log.record('u', 'b', 2);
    expect(await log.load('u')).toEqual([{ id: 'b', arrived_at: 2 }]);
  });
  it('SH-6 load drops null and primitive entries and strips extra fields', async () => {
    const kv = memoryKV();
    await kv.setItem('k.u', JSON.stringify([null, 5, 'x', { id: 'a', arrived_at: 1, caption: 'private' }]));
    expect(await createArrivalLog({ kv, keyPrefix: 'k' }).load('u')).toEqual([{ id: 'a', arrived_at: 1 }]);
  });
  it('SH-6 an empty id is a real id and is kept once', async () => {
    const log = createArrivalLog({ kv: memoryKV(), keyPrefix: 'k' });
    await log.record('u', '', 1);
    await log.record('u', '', 2);
    expect(await log.load('u')).toEqual([{ id: '', arrived_at: 1 }]);
  });
});

describe('SH-7 timingReport post-build', () => {
  const opts = { title: 'T' };
  it('SH-7 text carries no id and no raw timestamps, even for many samples', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ id: `SECRET-${i}`, published_at: iso(0) }));
    const arr = items.map((p, i) => ({ id: p.id, arrived_at: (i + 1) * 1000 }));
    const r = timingReport(arr, items, opts);
    expect(r.text).not.toMatch(/SECRET/);
    expect(r.text).not.toContain(iso(0));
    expect(r.count).toBe(12);
  });
  it('SH-7 duplicate arrivals for one id are each counted only if passed in (caller dedupes)', () => {
    const r = timingReport([{ id: 'a', arrived_at: 1000 }], [{ id: 'a', published_at: iso(0) }, { id: 'a', published_at: iso(0) }], opts);
    expect(r.count).toBe(1);
  });
});

describe('SH-4 and SH-5 throwing stores post-build', () => {
  it.each([true, false])('SH-4 dataPrefs load gives defaults and save does not throw (sync=%s)', async (sync) => {
    const p = createDataPrefs({ kv: throwingKv(sync), key: 'k' });
    expect(await p.load()).toEqual({ autoplay: true, saveData: null });
    await expect(p.save({ autoplay: false, saveData: true })).resolves.toBeUndefined();
  });
  it.each([true, false])('SH-5 lastPicks load gives [] and save does not throw (sync=%s)', async (sync) => {
    const p = createLastPicks({ kv: throwingKv(sync), keyPrefix: 'k' });
    expect(await p.load('u', ['a'])).toEqual([]);
    await expect(p.save('u', ['a'])).resolves.toBeUndefined();
  });
  it('SH-5 empty available list returns nothing; duplicates in storage are kept in order', async () => {
    const kv = memoryKV();
    const p = createLastPicks({ kv, keyPrefix: 'k' });
    await p.save('u', ['a', 'a', 'b']);
    expect(await p.load('u', [])).toEqual([]);
    expect(await p.load('u', ['b', 'a'])).toEqual(['a', 'a', 'b']);
  });
});
