// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-4 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/app-kit/dataPrefs.ts: createDataPrefs({ kv, key }) -> { load(): Promise<DataPrefs>; save(p: DataPrefs): Promise<void> };
//   DataPrefs = { autoplay: boolean; saveData: boolean | null }; autoplayOn(p, reduceMotion). Built on createPrefs.
import { memoryKV, type KV } from '../../platform';
import { autoplayOn, createDataPrefs } from '../dataPrefs';

const KEY = 'app.dataPrefs.v1';
const make = (kv: KV) => createDataPrefs({ kv, key: KEY });
const DEFAULTS = { autoplay: true, saveData: null };

const throwingKv = (sync: boolean): KV => {
  const boom = (): never => { throw new Error('disk'); };
  return sync
    ? { getItem: boom as never, setItem: boom as never, removeItem: boom as never }
    : { getItem: async () => boom(), setItem: async () => boom(), removeItem: async () => boom() };
};

describe('SH-4 createDataPrefs', () => {
  it('SH-4 nothing saved: autoplay on, saveData not answered yet', async () => {
    expect(await make(memoryKV()).load()).toEqual(DEFAULTS);
  });
  it('SH-4 saves and loads both choices, and survives an app kill', async () => {
    const kv = memoryKV();
    await make(kv).save({ autoplay: false, saveData: true });
    expect(await make(memoryKV(kv.dump())).load()).toEqual({ autoplay: false, saveData: true });
    await make(kv).save({ autoplay: true, saveData: false });
    expect(await make(kv).load()).toEqual({ autoplay: true, saveData: false });
  });
  it('SH-4 writes only { autoplay, saveData } under the given key', async () => {
    const kv = memoryKV();
    await make(kv).save({ autoplay: false, saveData: null, extra: 'x', userId: 'u1' } as never);
    expect(Object.keys(kv.dump())).toEqual([KEY]);
    expect(JSON.parse(kv.dump()[KEY]!)).toEqual({ autoplay: false, saveData: null });
  });
  it.each(['{not json', 'null', '[]', '"text"', '42', 'true', ''])('SH-4 damaged or non-object store %j gives the defaults', async (raw) => {
    expect(await make(memoryKV({ [KEY]: raw })).load()).toEqual(DEFAULTS);
  });
  it('SH-4 each field falls back on its own when it is not a boolean', async () => {
    expect(await make(memoryKV({ [KEY]: JSON.stringify({ autoplay: 'yes', saveData: true }) })).load()).toEqual({ autoplay: true, saveData: true });
    expect(await make(memoryKV({ [KEY]: JSON.stringify({ autoplay: false, saveData: 'no' }) })).load()).toEqual({ autoplay: false, saveData: null });
    expect(await make(memoryKV({ [KEY]: JSON.stringify({ autoplay: 1, saveData: 0 }) })).load()).toEqual(DEFAULTS);
    expect(await make(memoryKV({ [KEY]: JSON.stringify({ autoplay: false }) })).load()).toEqual({ autoplay: false, saveData: null });
  });
  it.each([true, false])('SH-4 a store that throws (sync=%s): load gives defaults, save never throws', async (sync) => {
    const p = make(throwingKv(sync));
    await expect(p.load()).resolves.toEqual(DEFAULTS);
    await expect(p.save({ autoplay: false, saveData: true })).resolves.toBeUndefined();
  });
});

describe('SH-4 autoplayOn', () => {
  it('SH-4 true only with autoplay on, saveData not true and reduce motion off', () => {
    expect(autoplayOn({ autoplay: true, saveData: null }, false)).toBe(true);
    expect(autoplayOn({ autoplay: true, saveData: false }, false)).toBe(true);
    expect(autoplayOn({ autoplay: false, saveData: null }, false)).toBe(false);
    expect(autoplayOn({ autoplay: true, saveData: true }, false)).toBe(false);
    expect(autoplayOn({ autoplay: true, saveData: null }, true)).toBe(false);
    expect(autoplayOn({ autoplay: false, saveData: true }, true)).toBe(false);
  });
});
