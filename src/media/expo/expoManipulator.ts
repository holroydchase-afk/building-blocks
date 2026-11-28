// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// expo-image-manipulator (SDK 58 context API) behind the pipeline's Manipulator interface.
// Loading decodes the image with its EXIF orientation applied; saving writes a fresh JPEG with
// little metadata (iOS still writes a small Exif block). pipeline.ts cleans and verifies the bytes (clean.ts).
// Native refs: the one `load` makes is released through `release` (the pipeline calls it on success and on error);
// each `render` releases the ref it made for its output, on success and when saving fails. Never logs.
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import type { LoadedImage, Manipulator } from '../pipeline';

export const expoManipulator: Manipulator = {
  async load(uri: string): Promise<LoadedImage> {
    const ref: ImageRef = await ImageManipulator.manipulate(uri).renderAsync();
    return { width: ref.width, height: ref.height, handle: ref };
  },
  async render(img, size, quality) {
    const ctx = ImageManipulator.manipulate(img.handle as ImageRef);
    if (size.width !== img.width || size.height !== img.height) ctx.resize({ width: size.width, height: size.height });
    const out = await ctx.renderAsync();
    try {
      const saved = await out.saveAsync({ compress: quality, format: SaveFormat.JPEG });
      return { uri: saved.uri, width: saved.width, height: saved.height };
    } finally {
      out.release();
    }
  },
  release(img) {
    (img.handle as ImageRef).release();
  },
};
