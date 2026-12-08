// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MC-16 (docs/product/SPEC-MEDIA-KEYS.md): the cache works with the real phone folder (createFileFolder) as its kept store and
// as its video file store, and a name the folder's rule refuses never reaches the disk.
const mockFiles = new Map<string, Uint8Array>();
const mockDirs = new Set<string>();
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(base: string | { uri: string }, name?: string) { this.uri = `${typeof base === 'string' ? base : base.uri}/${name ?? ''}`.replace(/\/$/, ''); }
    get exists() { return mockDirs.has(this.uri); }
    create() { mockDirs.add(this.uri); }
    delete() { mockDirs.delete(this.uri); for (const k of [...mockFiles.keys()]) if (k.startsWith(`${this.uri}/`)) mockFiles.delete(k); }
    list() { return [...mockFiles.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => ({ name: k.slice(this.uri.length + 1) })); }
  }
  class File {
    uri: string;
    constructor(base: string | { uri: string }, name?: string) { this.uri = name == null ? String(typeof base === 'string' ? base : base.uri) : `${typeof base === 'string' ? base : base.uri}/${name}`; }
    get exists() { return mockFiles.has(this.uri); }
    create() { mockFiles.set(this.uri, new Uint8Array()); }
    write(b: Uint8Array) { mockFiles.set(this.uri, b); }
    delete() { mockFiles.delete(this.uri); }
    bytes() { return Promise.resolve(mockFiles.get(this.uri)!); }
  }
  return { Directory, File, Paths: { cache: { uri: 'file:///cache' } } };
});
import { createFileFolder, memoryKV } from '../../platform';
import { MediaCache } from '../cache';
import { fakeSource } from './fakeSource';

beforeEach(() => { mockFiles.clear(); mockDirs.clear(); });

describe('MC-16 MediaCache on createFileFolder', () => {
  it('MC-16 keeps ciphertext in the folder, opens it offline, plays video from a file, and sign-out empties both folders', async () => {
    const f = fakeSource({ items: 1 });
    const store = createFileFolder({ folder: 'kept', accepts: /^[A-Za-z0-9-]+\.(thumb|display)$/ })!;
    const videos = createFileFolder({ folder: 'video', accepts: /^[A-Za-z0-9-]+\.mp4$/ })!;
    const keys = memoryKV();
    const disk = { store, keys, userId: 'u1' };
    const first = new MediaCache(f.source, { disk, videoFiles: videos });
    const uri = await first.uri(f.parentId, f.mediaIds[0]!, 'display');
    await first.flush();
    expect(await store.list()).toEqual([`${f.mediaIds[0]}.display`]);
    const offline = { signView: jest.fn().mockRejectedValue(new Error('down')), getObject: jest.fn().mockRejectedValue(new Error('down')) };
    expect(await new MediaCache(offline, { disk }).uri(f.parentId, f.mediaIds[0]!, 'display')).toBe(uri);
    expect(await first.videoUri(f.parentId, f.mediaIds[0]!)).toMatch(/\.mp4$/);
    expect(await videos.list()).toEqual([`${f.mediaIds[0]}.mp4`]);
    await first.clearDisk();
    await new Promise((r) => setTimeout(r, 0));
    expect(await store.list()).toEqual([]);
    expect(await videos.list()).toEqual([]);
    expect(JSON.stringify(keys.dump())).not.toContain(f.mediaIds[0]!);
  });
});
