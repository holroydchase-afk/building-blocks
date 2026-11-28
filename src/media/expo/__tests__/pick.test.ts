// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-95 (docs/product/SPEC-MEDIA-LAYER.md), PR 2: pickSome (a few items, no EXIF) and pickMany (a batch, with EXIF kept in memory
// so the capture date can be read). Both take { limit, videos, imagesOnly? }, ask for permission once, return { denied: true }
// when refused (limited access counts as allowed), and return an empty list when the person cancels.
// Written first (red) by qa-tdd, 2026-11-28.
jest.mock('expo-image-picker', () => ({
  VideoExportPreset: { Passthrough: 0, H264_1280x720: 6 },
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}), { virtual: true });
jest.mock('expo-media-library/legacy', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, accessPrivileges: 'all' })),
  requestPermissionsAsync: jest.fn(),
  getAlbumAsync: jest.fn(async () => null),
  getAssetInfoAsync: jest.fn(async () => ({})),
}), { virtual: true });
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library/legacy';
import { pickMany, pickSome } from '../pick';

const perm = ImagePicker.requestMediaLibraryPermissionsAsync as unknown as jest.Mock;
const launch = ImagePicker.launchImageLibraryAsync as unknown as jest.Mock;
const lib = MediaLibrary as unknown as Record<'getPermissionsAsync' | 'requestPermissionsAsync' | 'getAlbumAsync' | 'getAssetInfoAsync', jest.Mock>;

const ASSETS = [
  { uri: 'file:///a.jpg', type: 'image', width: 4032, height: 3024, exif: { DateTimeOriginal: '2024:07:04 08:00:00' }, assetId: 'A1', mimeType: 'image/jpeg' },
  { uri: 'file:///b.mov', type: 'video', width: 1920, height: 1080, duration: 12_000, assetId: 'A2', mimeType: 'video/quicktime' },
];
beforeEach(() => {
  jest.clearAllMocks();
  perm.mockResolvedValue({ granted: true, accessPrivileges: 'all' });
  launch.mockResolvedValue({ canceled: false, assets: ASSETS });
});

describe('CL-95 pickSome', () => {
  it('CL-95 asks for permission first, then for multiple items up to limit, with no EXIF', async () => {
    await pickSome({ limit: 10 });
    expect(perm).toHaveBeenCalledTimes(1);
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: true, selectionLimit: 10, exif: false, mediaTypes: ['images'] }));
    expect(perm.mock.invocationCallOrder[0]).toBeLessThan(launch.mock.invocationCallOrder[0]!);
  });

  it('CL-95 the limit is the caller\'s: 3 asks for 3, and a picker that hands back more is cut to 3', async () => {
    launch.mockResolvedValue({ canceled: false, assets: [1, 2, 3, 4, 5].map((n) => ({ uri: `file:///${n}.jpg`, type: 'image' })) });
    const r = await pickSome({ limit: 3 });
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ selectionLimit: 3 }));
    expect('items' in r && r.items.map((i) => i.uri)).toEqual(['file:///1.jpg', 'file:///2.jpg', 'file:///3.jpg']);
  });

  it('CL-95 with videos on it offers images and videos and asks iPhone for 720p H.264', async () => {
    await pickSome({ limit: 10, videos: true });
    expect(launch).toHaveBeenLastCalledWith(expect.objectContaining({ mediaTypes: ['images', 'videos'], videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720 }));
  });

  it('CL-95 with videos off there is no export preset, and a video the picker still hands over is kept as an image item', async () => {
    const r = await pickSome({ limit: 10 });
    expect(launch.mock.calls[0]![0]).not.toHaveProperty('videoExportPreset');
    expect('items' in r && r.items.map((i) => i.kind)).toEqual(['image', 'image']);
  });

  it('CL-95 items say "image" or "video" (never the product word for a picture), with size and duration in ms', async () => {
    const r = await pickSome({ limit: 10, videos: true });
    expect('items' in r && r.items).toEqual([
      { uri: 'file:///a.jpg', kind: 'image', width: 4032, height: 3024, durationMs: null },
      { uri: 'file:///b.mov', kind: 'video', width: 1920, height: 1080, durationMs: 12_000 },
    ]);
  });

  it('CL-95 refused permission returns { denied: true } and never opens the picker', async () => {
    perm.mockResolvedValue({ granted: false, accessPrivileges: 'none' });
    await expect(pickSome({ limit: 10 })).resolves.toEqual({ denied: true });
    expect(launch).not.toHaveBeenCalled();
  });

  it('CL-95 limited access (iOS "selected items") counts as allowed', async () => {
    perm.mockResolvedValue({ granted: false, accessPrivileges: 'limited' });
    const r = await pickSome({ limit: 10 });
    expect('items' in r && r.items).toHaveLength(2);
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it('CL-95 cancel returns an empty list, not a denial', async () => {
    launch.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickSome({ limit: 10 })).resolves.toEqual({ items: [] });
  });

  it('CL-95 a picker that cancels with no assets key at all is still an empty list', async () => {
    launch.mockResolvedValue({ canceled: true });
    await expect(pickSome({ limit: 10 })).resolves.toEqual({ items: [] });
  });

  it('CL-95 it never reads the library itself (no second prompt, no creation-time lookup)', async () => {
    await pickSome({ limit: 10 });
    expect(lib.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(lib.getAssetInfoAsync).not.toHaveBeenCalled();
  });
});

describe('CL-95 pickMany', () => {
  it('CL-95 asks for permission, then multiple items up to limit, with EXIF, images and videos', async () => {
    const r = await pickMany({ limit: 100 });
    expect(perm).toHaveBeenCalledTimes(1);
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: true, selectionLimit: 100, exif: true, mediaTypes: ['images', 'videos'] }));
    expect('assets' in r && r.assets.map((a) => a.uri)).toEqual(['file:///a.jpg', 'file:///b.mov']);
  });

  it('CL-95 imagesOnly offers images alone and never an export preset, even with videos on', async () => {
    await pickMany({ limit: 100, videos: true, imagesOnly: true });
    expect(launch).toHaveBeenLastCalledWith(expect.objectContaining({ mediaTypes: ['images'] }));
    expect(launch.mock.calls[0]![0]).not.toHaveProperty('videoExportPreset');
  });

  it('CL-95 videos on (and not imagesOnly) asks iPhone for 720p H.264; videos off does not', async () => {
    await pickMany({ limit: 100, videos: true });
    expect(launch).toHaveBeenLastCalledWith(expect.objectContaining({ videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720 }));
    await pickMany({ limit: 100 });
    expect(launch.mock.calls[1]![0]).not.toHaveProperty('videoExportPreset');
  });

  it('CL-95 the limit is the caller\'s and no default is exported: 25 asks for 25', async () => {
    await pickMany({ limit: 25 });
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ selectionLimit: 25 }));
  });

  it('CL-95 assets carry the picker\'s own fields, with missing ones as null and the duration in ms', async () => {
    launch.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///c.png', width: 10, height: 20 }] });
    const r = await pickMany({ limit: 100 });
    expect('assets' in r && r.assets[0]).toMatchObject({ uri: 'file:///c.png', type: null, mimeType: null, width: 10, height: 20, duration: null, exif: null, assetId: null });
  });

  it('CL-95 refused permission returns { denied: true } and never opens the picker or the library', async () => {
    perm.mockResolvedValue({ granted: false, accessPrivileges: 'none' });
    await expect(pickMany({ limit: 100 })).resolves.toEqual({ denied: true });
    expect(launch).not.toHaveBeenCalled();
    expect(lib.getAssetInfoAsync).not.toHaveBeenCalled();
  });

  it('CL-95 limited access counts as allowed', async () => {
    perm.mockResolvedValue({ granted: false, accessPrivileges: 'limited' });
    const r = await pickMany({ limit: 100 });
    expect('assets' in r && r.assets).toHaveLength(2);
  });

  it('CL-95 cancel returns an empty list and reads nothing from the library', async () => {
    launch.mockResolvedValue({ canceled: true, assets: [] });
    await expect(pickMany({ limit: 100 })).resolves.toEqual({ assets: [] });
    expect(lib.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('CL-95 a picker that throws is not swallowed into a denial', async () => {
    launch.mockRejectedValue(new Error('picker crashed'));
    await expect(pickMany({ limit: 100 })).rejects.toThrow('picker crashed');
  });
});
