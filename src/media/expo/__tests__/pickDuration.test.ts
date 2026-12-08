// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-95 (docs/product/SPEC-MEDIA-LAYER.md), PR 2: expo-image-picker gives a video's length in ms on phones but in seconds on
// the web, and 0 on the web when it cannot read the file. An unknown length is null, which checkVideo refuses.
// Written first (red) by qa-tdd, 2026-11-28.
jest.mock('expo-image-picker', () => ({
  VideoExportPreset: { Passthrough: 0, H264_1280x720: 6 },
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(),
}), { virtual: true });
jest.mock('expo-media-library/legacy', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAlbumAsync: jest.fn(async () => null),
  getAssetInfoAsync: jest.fn(async () => ({})),
}), { virtual: true });
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { checkVideo } from '../../pipeline';
import { pickMany, pickSome, pickedDurationMs } from '../pick';

const launch = ImagePicker.launchImageLibraryAsync as unknown as jest.Mock;
afterEach(() => jest.restoreAllMocks());

describe('CL-95 pickedDurationMs units', () => {
  it('CL-95 is ms on iOS and Android, and seconds turned into ms on the web', () => {
    expect(pickedDurationMs(12_000, 'ios')).toBe(12_000);
    expect(pickedDurationMs(12_000, 'android')).toBe(12_000);
    expect(pickedDurationMs(12.4, 'web')).toBe(12_400);
    expect(pickedDurationMs(61, 'web')).toBe(61_000);
  });

  it.each([[0], [-1], [-0.5], [NaN], [Infinity], [-Infinity], [null], [undefined]])('CL-95 %p is an unknown length (null) on every platform', (d) => {
    for (const os of ['ios', 'android', 'web']) expect({ os, v: pickedDurationMs(d as number | null | undefined, os) }).toEqual({ os, v: null });
  });

  it('CL-95 the web 0 for "metadata unreadable" is refused by checkVideo like null', () => {
    expect(() => checkVideo({ durationMs: pickedDurationMs(0, 'web') })).toThrow(expect.objectContaining({ code: 'VIDEO_TOO_LONG' }));
  });

  it('CL-95 the 60 s boundary on the web: 60 s is kept as 60000 ms, 60.001 s as 60001 ms', () => {
    expect(pickedDurationMs(60, 'web')).toBe(60_000);
    expect(pickedDurationMs(60.001, 'web')).toBe(60_001);
  });

  it('CL-95 with no os given it reads react-native Platform.OS (phone: ms; web: seconds)', () => {
    expect(pickedDurationMs(12_000)).toBe(12_000);
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(pickedDurationMs(12)).toBe(12_000);
  });

  it('CL-95 pickSome and pickMany apply the same units to the picked assets (web: seconds)', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    launch.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.mp4', type: 'video', duration: 12 }, { uri: 'file:///b.mp4', type: 'video', duration: 0 }] });
    const some = await pickSome({ limit: 5, videos: true });
    expect('items' in some && some.items.map((i) => i.durationMs)).toEqual([12_000, null]);
    const many = await pickMany({ limit: 5, videos: true });
    expect('assets' in many && many.assets.map((a) => a.duration)).toEqual([12_000, null]);
  });
});
