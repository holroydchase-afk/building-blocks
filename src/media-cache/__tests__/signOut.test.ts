// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MC-17..MC-22 (privacy-security review PS-R1..PS-R4, PS-R6, PS-R8): sign-out leaves nothing behind, even for work still in flight.
import fs from 'fs';
import path from 'path';
import { memoryKV } from '../../platform';
import { MediaCache } from '../cache';
import { memoryKeptStore } from '../keptStore';
import { fakeSource } from './fakeSource';

const tick = () => new Promise((r) => setTimeout(r, 0));
const flushAll = async () => { for (let i = 0; i < 10; i++) await tick(); };

describe('MC-17 a video still downloading or being written when sign-out runs leaves no file (PS-R1)', () => {
  it('MC-17 clearDisk during the write: the file is removed once the write settles and the caller gets AbortError', async () => {
    const f = fakeSource({ video: true });
    let finish!: () => void;
    const files = { write: jest.fn((n: string) => new Promise<string>((r) => { finish = () => r(`file:///v/${n}`); })), remove: jest.fn(async (_n: string) => {}), clear: jest.fn(async () => {}) };
    const cache = new MediaCache(f.source, { videoFiles: files });
    const p = cache.videoUri(f.parentId, f.mediaIds[0]!);
    const settled = p.then(() => 'resolved', (e: { name?: string }) => e.name);
    for (let i = 0; i < 50 && !files.write.mock.calls.length; i++) await tick();
    await cache.clearDisk();
    finish();
    expect(await settled).toBe('AbortError');
    await flushAll();
    expect(files.remove).toHaveBeenCalledWith(`${f.mediaIds[0]}.mp4`);
  });

  it('MC-17 clearDisk during the download: nothing is ever written', async () => {
    const f = fakeSource({ video: true });
    let release!: () => void;
    const real = f.source.getObject;
    f.source.getObject = jest.fn(async (u: string) => { await new Promise<void>((r) => { release = r; }); return real(u); });
    const files = { write: jest.fn(async (n: string) => `file:///v/${n}`), remove: jest.fn(async (_n: string) => {}), clear: jest.fn(async () => {}) };
    const cache = new MediaCache(f.source, { videoFiles: files });
    const settled = cache.videoUri(f.parentId, f.mediaIds[0]!).then(() => 'resolved', (e: { name?: string }) => e.name);
    for (let i = 0; i < 50 && !release; i++) await tick();
    await cache.clearDisk();
    release();
    expect(await settled).toBe('AbortError');
    expect(files.write).not.toHaveBeenCalled();
  });
});

describe('MC-18 a photo still downloading when sign-out runs is not kept afterwards (PS-R2)', () => {
  it('MC-18 no file and no key reappear after clearDisk', async () => {
    const f = fakeSource();
    let release!: () => void;
    const real = f.source.getObject;
    f.source.getObject = jest.fn(async (u: string) => { await new Promise<void>((r) => { release = r; }); return real(u); });
    const store = memoryKeptStore();
    const keys = memoryKV();
    const cache = new MediaCache(f.source, { disk: { store, keys, userId: 'u1' } });
    const p = cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    for (let i = 0; i < 50 && !release; i++) await tick();
    await cache.clearDisk();
    release();
    await p;
    await cache.flush();
    expect(store.dump()).toEqual({});
    expect(JSON.stringify(keys.dump())).not.toContain(f.mediaIds[0]!);
  });
});

describe('MC-19 the in-memory copies go at sign-out too (PS-R3)', () => {
  it('MC-19 after clearDisk the next view asks the source again, so a different person is checked, not served from memory', async () => {
    const f = fakeSource();
    const cache = new MediaCache(f.source, { disk: { store: memoryKeptStore(), keys: memoryKV(), userId: 'u1' } });
    await cache.uri(f.parentId, f.mediaIds[0]!, 'display');
    await cache.flush();
    await cache.clearDisk();
    (f.source.signView as jest.Mock).mockRejectedValue(Object.assign(new Error('no'), { code: 'P0002' }));
    await expect(cache.uri(f.parentId, f.mediaIds[0]!, 'display')).rejects.toMatchObject({ code: 'P0002' });
  });
});

describe('MC-20 a failed video write is cleaned up (PS-R4)', () => {
  it('MC-20 write throws: remove is called and the error reaches the caller', async () => {
    const f = fakeSource({ video: true });
    const files = { write: jest.fn(async () => { throw new Error('disk full'); }), remove: jest.fn(async (_n: string) => {}) };
    const cache = new MediaCache(f.source, { videoFiles: files });
    await expect(cache.videoUri(f.parentId, f.mediaIds[0]!)).rejects.toThrow('disk full');
    expect(files.remove).toHaveBeenCalledWith(`${f.mediaIds[0]}.mp4`);
  });
});

describe('MC-21 the type in a grant is not trusted (PS-R6)', () => {
  it('MC-21 a non image or video type becomes application/octet-stream in the data URI', async () => {
    const f = fakeSource();
    (f.source.signView as jest.Mock).mockImplementation(async () => ({ expires_in: 600, items: [{ ...f.items[0]!, mime_type: 'text/html' }] }));
    const uri = await new MediaCache(f.source).uri(f.parentId, f.mediaIds[0]!, 'display');
    expect(uri).toMatch(/^data:application\/octet-stream;base64,/);
  });
});

describe('MC-22 randomness only from randomBytes (MK-6, PS-R8)', () => {
  it('MC-22 neither layer mentions Math.random, fetch or console', () => {
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.name === '__tests__' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    const files = [...walk(path.join(__dirname, '../../crypto')), ...walk(path.join(__dirname, '..'))].filter((f) => /\.ts$/.test(f));
    for (const f of files) expect({ f, bad: /Math\.random|\bfetch\(|console\./.test(fs.readFileSync(f, 'utf8')) }).toEqual({ f, bad: false });
  });
});
