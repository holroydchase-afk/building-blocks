// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// One frame of a picked video, as a local JPEG, for its poster (SPEC-MEDIA-LAYER, CL-96).
// expo-video grabs the frame (a native image, never written by us); expo-image-manipulator writes it as a JPEG,
// which prepare.ts then re-encodes, cleans and verifies through the image thumb steps. The frame, the image ref and the
// player are released either way. Returns null when no frame comes back, and on the web, where expo-video can't make
// thumbnails yet (the caller then uses its placeholder poster). Never logs, so a uri cannot reach a console.
import { Platform } from 'react-native';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';

export async function makePoster(videoUri: string, atMs: number): Promise<string | null> {
  try {
    return await grabFrame(videoUri, atMs);
  } catch (e) {
    if (Platform.OS === 'web') return null;
    throw e;
  }
}

async function grabFrame(videoUri: string, atMs: number): Promise<string | null> {
  const player = createVideoPlayer(videoUri);
  try {
    const [frame] = await player.generateThumbnailsAsync(atMs / 1000);
    if (!frame) return null;
    try {
      const img = await ImageManipulator.manipulate(frame).renderAsync();
      try {
        const saved = await img.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
        return saved.uri;
      } finally {
        img.release();
      }
    } finally {
      frame.release();
    }
  } finally {
    player.release();
  }
}
