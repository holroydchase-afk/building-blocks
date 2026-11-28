// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-80 (docs/product/SPEC-MEDIA-LAYER.md), PR 2: src/media/expo/index.ts is the one entry of the adapters (`./media/expo`).
// Written first (red) by qa-tdd, 2026-11-28.
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: { manipulate: jest.fn() } }), { virtual: true });
jest.mock('expo-image-picker', () => ({ VideoExportPreset: { H264_1280x720: 6 }, requestMediaLibraryPermissionsAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }), { virtual: true });
jest.mock('expo-media-library/legacy', () => ({ getPermissionsAsync: jest.fn(), getAlbumAsync: jest.fn(), getAssetInfoAsync: jest.fn() }), { virtual: true });
jest.mock('expo-video', () => ({ createVideoPlayer: jest.fn() }), { virtual: true });
import * as adapters from '../index';
import type { PickedAsset, PickResult } from '../index';

describe('CL-80 the ./media/expo entry', () => {
  it('CL-80 exports the three adapters: expoManipulator, makePoster, and the pickers with the duration helper', () => {
    const api = adapters as unknown as Record<string, unknown>;
    expect(typeof api.makePoster).toBe('function');
    expect(typeof api.pickSome).toBe('function');
    expect(typeof api.pickMany).toBe('function');
    expect(typeof api.pickedDurationMs).toBe('function');
    expect(typeof (api.expoManipulator as { load?: unknown } | undefined)?.load).toBe('function');
    expect(typeof (api.expoManipulator as { render?: unknown } | undefined)?.render).toBe('function');
  });

  it('CL-80 the product limit and share helpers did not come across (no BULK_PICK_LIMIT, planBatch, pickPhotos, pickBulk)', () => {
    const api = adapters as unknown as Record<string, unknown>;
    for (const gone of ['BULK_PICK_LIMIT', 'planBatch', 'pickPhotos', 'pickBulk']) expect({ gone, has: api[gone] !== undefined }).toEqual({ gone, has: false });
  });

  it('CL-80 PickedAsset and PickResult are exported as types (checked by the typecheck)', () => {
    const asset: PickedAsset = { uri: 'file:///a.jpg', type: 'image', mimeType: 'image/jpeg', width: 1, height: 1, duration: null, exif: null, assetId: null };
    const denied: PickResult = { denied: true };
    expect(asset.uri).toBe('file:///a.jpg');
    expect(denied).toEqual({ denied: true });
  });

  it('CL-80 expoManipulator satisfies the core Manipulator shape', () => {
    const m: import('../../pipeline').Manipulator = adapters.expoManipulator;
    expect(m).toBeDefined();
  });
});
