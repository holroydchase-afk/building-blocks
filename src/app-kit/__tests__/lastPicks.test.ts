// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-5 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/app-kit/lastPicks.ts: createLastPicks({ kv, keyPrefix }) -> { load(userId, available: string[]): Promise<string[]>;
//   save(userId, ids: string[]): Promise<void> }. Key is `${keyPrefix}.${userId}`. Ported from Hearth's audienceMemory tests.
import { memoryKV, type KV } from '../../platform';
import { createLastPicks } from '../lastPicks';

const make = (kv: KV) => createLastPicks({ kv, keyPrefix: 'app.lastPicks.v1' });
const throwingKv = (sync: boolean): KV => {
  const boom = (): never => { throw new Error('disk'); };
  return sync
    ? { getItem: boom as never, setItem: boom as never, removeItem: boom as never }
    : { getItem: async () => boom(), setItem: async () => boom(), removeItem: async () => boom() };
};

describe('SH-5 createLastPicks', () => {
  it('SH-5 remembers the last picks for the same user, in order', async () => {
    const kv = memoryKV();
    await make(kv).save('u1', ['b', 'a']);
    expect(await make(kv).load('u1', ['a', 'b', 'c'])).toEqual(['b', 'a']);
  });
  it('SH-5 two users on one phone never share a value (both directions)', async () => {
    const kv = memoryKV();
    const p = make(kv);
    await p.save('u1', ['a']);
    expect(await p.load('u2', ['a', 'b'])).toEqual([]);
    await p.save('u2', ['b']);
    expect(await p.load('u1', ['a', 'b'])).toEqual(['a']);
    expect(await p.load('u2', ['a', 'b'])).toEqual(['b']);
  });
  it('SH-5 the key is keyPrefix.userId', async () => {
    const kv = memoryKV();
    await make(kv).save('u1', ['a']);
    expect(Object.keys(kv.dump())).toEqual(['app.lastPicks.v1.u1']);
  });
  it('SH-5 drops ids that are no longer available; empty available gives empty', async () => {
    const kv = memoryKV();
    await make(kv).save('u1', ['a', 'gone']);
    expect(await make(kv).load('u1', ['a'])).toEqual(['a']);
    expect(await make(kv).load('u1', [])).toEqual([]);
  });
  it('SH-5 keeps only strings', async () => {
    const kv = memoryKV({ 'app.lastPicks.v1.u1': JSON.stringify(['a', 1, null, { id: 'a' }, 'b']) });
    expect(await make(kv).load('u1', ['a', 'b', '1'])).toEqual(['a', 'b']);
  });
  it.each(['{not json', '{"a":1}', 'null', '"a"', '7'])('SH-5 damaged or non-array store %j gives []', async (raw) => {
    expect(await make(memoryKV({ 'app.lastPicks.v1.u1': raw })).load('u1', ['a'])).toEqual([]);
  });
  it('SH-5 missing store gives []', async () => {
    expect(await make(memoryKV()).load('u1', ['a'])).toEqual([]);
  });
  it.each([true, false])('SH-5 a store that throws (sync=%s): load gives [], save never throws', async (sync) => {
    const p = make(throwingKv(sync));
    await expect(p.load('u1', ['a'])).resolves.toEqual([]);
    await expect(p.save('u1', ['a'])).resolves.toBeUndefined();
  });
});
