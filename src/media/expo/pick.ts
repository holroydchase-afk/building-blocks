// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The pickers (CL-95): pickSome (a few items, no EXIF) and pickMany (a batch, with EXIF kept in memory so the capture
// date can be read). The limit is the caller's. Both ask for the picker's own permission once, return { denied: true }
// when it is refused (iOS "selected items" counts as allowed) and an empty list when the person cancels.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
// SDK 57 moved these functions to /legacy; the root import now throws on them at runtime.
import * as MediaLibrary from 'expo-media-library/legacy';
import { captureInfo } from '../captureDate';

/** One picked item for a queue: JSON-safe, duration in ms. */
export interface PickedItem {
  uri: string;
  kind: 'image' | 'video';
  width: number | undefined;
  height: number | undefined;
  durationMs: number | null;
}

/** One picked asset with what a batch plan needs: the picker's own fields (null when missing), EXIF kept in memory only. */
export interface PickedAsset {
  uri: string;
  type: string | null;
  mimeType: string | null;
  width: number | undefined;
  height: number | undefined;
  duration: number | null;
  exif: Record<string, unknown> | null;
  assetId: string | null;
  /** The media library's creation time (ms), only for an item with no usable EXIF date. */
  creationTime?: number;
  /** True when the library says the item is a screenshot. Only true/false is kept. */
  screenshot?: boolean;
}

export type PickResult = { items: PickedItem[] } | { denied: true };

/**
 * The picker gives a video's length in ms on phones but in seconds on the web (expo-image-picker 58). The web says 0
 * when it can't read the file's metadata; an unknown length is null, which checkVideo refuses.
 */
export const pickedDurationMs = (d: number | null | undefined, os: string = Platform.OS): number | null =>
  d == null || !Number.isFinite(d) || d <= 0 ? null : os === 'web' ? Math.round(d * 1000) : d;

const allowed = (perm: { granted: boolean; accessPrivileges?: string }) => perm.granted || perm.accessPrivileges === 'limited';

/**
 * Up to `limit` items, picked in one go, with no EXIF. Videos are offered only when `videos` is on; iPhone then
 * re-encodes them to 720p H.264 (Android hands over the camera's file). Either way cleanVideo strips the metadata.
 */
export async function pickSome(opts: { limit: number; videos?: boolean }): Promise<PickResult> {
  const { limit, videos = false } = opts;
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!allowed(perm)) return { denied: true };
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: videos ? ['images', 'videos'] : ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    exif: false,
    quality: 1,
    ...(videos ? { videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720 } : {}),
  });
  if (r.canceled) return { items: [] };
  return {
    items: r.assets.slice(0, limit).map((a) => ({
      uri: a.uri,
      kind: videos && a.type === 'video' ? ('video' as const) : ('image' as const),
      width: a.width,
      height: a.height,
      durationMs: pickedDurationMs(a.duration),
    })),
  };
}

/**
 * Up to `limit` images (and videos, unless `imagesOnly`, so a caller can say they were skipped), with EXIF so the
 * capture date can be read on the phone. The EXIF stays in memory; the caller keeps only the date. The pipeline
 * re-encodes and refuses any output with EXIF. With `videos` on (and not `imagesOnly`) iPhone exports at 720p H.264.
 */
export async function pickMany(opts: { limit: number; videos?: boolean; imagesOnly?: boolean }): Promise<{ assets: PickedAsset[] } | { denied: true }> {
  const { limit, videos = false, imagesOnly = false } = opts;
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!allowed(perm)) return { denied: true };
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: imagesOnly ? ['images'] : ['images', 'videos'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    exif: true,
    quality: 1,
    ...(videos && !imagesOnly ? { videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720 } : {}),
  });
  if (r.canceled) return { assets: [] };
  const assets: PickedAsset[] = r.assets.map((a) => ({
    uri: a.uri, type: a.type ?? null, mimeType: a.mimeType ?? null, width: a.width, height: a.height,
    duration: pickedDurationMs(a.duration), exif: (a.exif as Record<string, unknown> | null | undefined) ?? null,
    assetId: a.assetId ?? null,
  }));
  await addLibraryInfo(assets, r.assets.map((a) => a.assetId ?? null));
  return { assets };
}

/**
 * An item with no usable EXIF date (screenshots, saved or forwarded images) takes the library's creation time. Read
 * only for those items (and PNGs, the usual screenshot format), and only when the access the picker already asked for
 * is there: never a new prompt. Only the number and a screenshot true/false are kept; the library's location and EXIF
 * are dropped here. Any failure (web, no access, a missing asset) leaves the date null.
 */
async function addLibraryInfo(assets: PickedAsset[], ids: (string | null)[]): Promise<void> {
  const undated = assets.map((_, i) => i).filter((i) => ids[i] && (!captureInfo({ exif: assets[i]!.exif }) || assets[i]!.mimeType === 'image/png'));
  if (!undated.length) return;
  let shotsAlbum: Promise<string | null> | null = null;
  const screenshotsAlbumId = () => (shotsAlbum ??= MediaLibrary.getAlbumAsync('Screenshots').then((a) => a?.id ?? null, () => null));
  try {
    const perm = await MediaLibrary.getPermissionsAsync();
    if (!allowed(perm)) return;
  } catch {
    return;
  }
  for (const i of undated) {
    try {
      const info = await MediaLibrary.getAssetInfoAsync(ids[i]!, { shouldDownloadFromNetwork: false });
      const ct = info.creationTime;
      if (!captureInfo({ exif: assets[i]!.exif }) && typeof ct === 'number' && Number.isFinite(ct) && ct > 0) assets[i]!.creationTime = ct;
      if (info.mediaSubtypes?.includes('screenshot')) assets[i]!.screenshot = true;
      else if (info.albumId && info.albumId === (await screenshotsAlbumId())) assets[i]!.screenshot = true;
    } catch {
      /* leave it undated */
    }
  }
}
