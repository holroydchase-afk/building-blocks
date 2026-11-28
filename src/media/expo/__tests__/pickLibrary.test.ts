// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-95 (docs/product/SPEC-MEDIA-LAYER.md), PR 2: an item with no usable EXIF date takes the library's creation time; the library
// also says whether an item is a screenshot. Read only when the access the picker already asked for is there (never a second
// prompt); only a number and a true/false are kept (the library's location and EXIF are dropped); every library failure
// means "no date" and never stops the pick.
// Written first (red) by qa-tdd, 2026-11-28.
const mockAssets: Array<Record<string, unknown>> = [];
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: mockAssets })),
}), { virtual: true });
jest.mock('expo-media-library/legacy', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getAlbumAsync: jest.fn(),
  getAssetInfoAsync: jest.fn(),
}), { virtual: true });
import * as MediaLibrary from 'expo-media-library/legacy';
import { pickMany } from '../pick';

const lib = MediaLibrary as unknown as Record<'getPermissionsAsync' | 'requestPermissionsAsync' | 'getAlbumAsync' | 'getAssetInfoAsync', jest.Mock>;
const CREATED = Date.UTC(2023, 11, 25, 15, 0, 0);
const dated = { uri: 'file:///dated.jpg', assetId: 'A1', type: 'image', mimeType: 'image/jpeg', exif: { DateTimeOriginal: '2024:07:04 08:00:00' } };
const undated = { uri: 'file:///saved.jpg', assetId: 'A2', type: 'image', mimeType: 'image/jpeg', exif: {} };
const noId = { uri: 'file:///no-id.jpg', assetId: null, type: 'image', mimeType: 'image/jpeg', exif: null };

const picked = async () => {
  const r = await pickMany({ limit: 100 });
  if (!('assets' in r)) throw new Error('denied');
  return r.assets;
};
const set = (...a: Array<Record<string, unknown>>) => { mockAssets.length = 0; mockAssets.push(...a); };

beforeEach(() => {
  jest.clearAllMocks();
  set(dated, undated, noId);
  lib.getPermissionsAsync.mockResolvedValue({ granted: true, accessPrivileges: 'all' });
  lib.getAlbumAsync.mockResolvedValue(null);
  lib.getAssetInfoAsync.mockImplementation(async (id: string) => ({
    id, creationTime: CREATED, location: { latitude: 38.3, longitude: -81.6 }, exif: { GPSLatitude: 38.3 }, filename: 'IMG_0001.JPG',
  }));
});

describe('CL-95 creation-time fallback', () => {
  it('CL-95 an item with no EXIF date gets the library creation time, and one with an EXIF date never asks the library', async () => {
    const a = await picked();
    expect(a[1]!.creationTime).toBe(CREATED);
    expect(a[0]!.creationTime ?? null).toBeNull();
    expect(lib.getAssetInfoAsync.mock.calls.map((c) => c[0])).toEqual(['A2']);
  });

  it('CL-95 it reads the library without downloading anything from the network', async () => {
    await picked();
    expect(lib.getAssetInfoAsync).toHaveBeenCalledWith('A2', { shouldDownloadFromNetwork: false });
  });

  it('CL-95 no asset id means no lookup, no date, and the item is still picked', async () => {
    const a = await picked();
    expect(a[2]!.uri).toBe('file:///no-id.jpg');
    expect(a[2]!.creationTime ?? null).toBeNull();
  });

  it('CL-95 only the number is kept: the library\'s location, EXIF and file name never reach the asset', async () => {
    const a = await picked();
    const text = JSON.stringify(a[1]);
    expect(Object.keys(a[1]!)).not.toContain('location');
    for (const leak of ['38.3', '-81.6', 'GPSLatitude', 'IMG_0001']) expect({ leak, found: text.includes(leak) }).toEqual({ leak, found: false });
  });

  it('CL-95 access not granted: no new prompt, no lookup, dates stay null and the whole pick still comes back', async () => {
    lib.getPermissionsAsync.mockResolvedValue({ granted: false, accessPrivileges: 'none' });
    const a = await picked();
    expect(lib.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(lib.getAssetInfoAsync).not.toHaveBeenCalled();
    expect(a).toHaveLength(3);
    expect(a.every((x) => (x.creationTime ?? null) === null)).toBe(true);
  });

  it('CL-95 limited access (iOS "selected items") still reads the picked item', async () => {
    lib.getPermissionsAsync.mockResolvedValue({ granted: false, accessPrivileges: 'limited' });
    const a = await picked();
    expect(a[1]!.creationTime).toBe(CREATED);
  });

  it('CL-95 it never prompts a second time, in any case', async () => {
    await picked();
    lib.getPermissionsAsync.mockResolvedValue({ granted: false, accessPrivileges: 'none' });
    await picked();
    expect(lib.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('CL-95 a lookup that throws leaves that date null; the others in the batch are still read', async () => {
    set(undated, { ...undated, uri: 'file:///two.jpg', assetId: 'A3' }, dated);
    lib.getAssetInfoAsync.mockRejectedValueOnce(new Error('no such asset file:///saved.jpg'));
    const a = await picked();
    expect(a).toHaveLength(3);
    expect(a[0]!.creationTime ?? null).toBeNull();
    expect(a[1]!.creationTime).toBe(CREATED);
  });

  it('CL-95 a library that is unavailable (web: the permission check throws) leaves every date null and the pick goes through', async () => {
    lib.getPermissionsAsync.mockRejectedValue(new Error('unavailable on web'));
    const a = await picked();
    expect(a).toHaveLength(3);
    expect(a.every((x) => (x.creationTime ?? null) === null)).toBe(true);
  });

  it.each([[0], [-5], [NaN], [Infinity], ['1700000000000'], [null], [undefined]])('CL-95 a creation time of %p is not a date: it is dropped, not kept', async (ct) => {
    set(undated);
    lib.getAssetInfoAsync.mockResolvedValue({ creationTime: ct });
    const a = await picked();
    expect(a[0]!.creationTime ?? null).toBeNull();
  });

  it('CL-95 a date in the EXIF is never overwritten by the library, even for a PNG the library is asked about', async () => {
    set({ ...dated, mimeType: 'image/png', assetId: 'P1' });
    const a = await picked();
    expect(lib.getAssetInfoAsync).toHaveBeenCalledWith('P1', expect.anything());
    expect(a[0]!.creationTime ?? null).toBeNull();
  });
});

describe('CL-95 screenshot flag', () => {
  const shots = [
    { uri: 'file:///dated.jpg', assetId: 'A1', type: 'image', mimeType: 'image/jpeg', exif: dated.exif },
    { uri: 'file:///ios-shot.png', assetId: 'A2', type: 'image', mimeType: 'image/png', exif: {} },
    { uri: 'file:///android-shot.png', assetId: 'A3', type: 'image', mimeType: 'image/png', exif: {} },
    { uri: 'file:///saved.jpg', assetId: 'A4', type: 'image', mimeType: 'image/jpeg', exif: {} },
  ];
  beforeEach(() => {
    set(...shots);
    lib.getAlbumAsync.mockImplementation(async (name: string) => (name === 'Screenshots' ? { id: 'shots-album' } : null));
    lib.getAssetInfoAsync.mockImplementation(async (id: string) => ({
      id, creationTime: CREATED, mediaSubtypes: id === 'A2' ? ['screenshot'] : [], albumId: id === 'A3' ? 'shots-album' : 'camera-album',
    }));
  });

  it('CL-95 the iPhone subtype and the Android "Screenshots" album mark a screenshot; other items are not', async () => {
    const a = await picked();
    expect(a.map((x) => !!x.screenshot)).toEqual([false, true, true, false]);
  });

  it('CL-95 an item that has an EXIF date and is not a PNG is never looked up', async () => {
    await picked();
    expect(lib.getAssetInfoAsync.mock.calls.map((c) => c[0])).not.toContain('A1');
  });

  it('CL-95 the Screenshots album is looked up once for the whole batch, not once per item', async () => {
    await picked();
    expect(lib.getAlbumAsync).toHaveBeenCalledTimes(1);
    expect(lib.getAlbumAsync).toHaveBeenCalledWith('Screenshots');
  });

  it('CL-95 an album lookup that fails means "not a screenshot" and does not lose the creation time', async () => {
    lib.getAlbumAsync.mockRejectedValue(new Error('no album'));
    const a = await picked();
    expect(a.map((x) => !!x.screenshot)).toEqual([false, true, false, false]);
    expect(a[2]!.creationTime).toBe(CREATED);
  });

  it('CL-95 only true/false is kept: no album id or subtype list on the asset', async () => {
    const a = await picked();
    const text = JSON.stringify(a[2]);
    expect(text).not.toContain('shots-album');
    expect(text).not.toContain('mediaSubtypes');
  });

  it('CL-95 the library id is carried so the same item picked twice can be found', async () => {
    const a = await picked();
    expect(a.map((x) => x.assetId)).toEqual(['A1', 'A2', 'A3', 'A4']);
  });
});
