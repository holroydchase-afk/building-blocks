// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared builders for the pipeline and prepare tests: a fake manipulator and a fake device, all in memory.
import type { Manipulator } from '../pipeline';
import { APP0_JFIF, APP1_IOS_EXIF, iosReencode, imageData, jpeg } from '../testing';

/** A readable JPEG close to `size` bytes (exact when the size is over 400), optionally carrying an encoder's Exif block. */
export function jpegOfSize(size: number, withExif = false): Uint8Array {
  const blocks = (scan: number) => jpeg(APP0_JFIF, ...(withExif ? [APP1_IOS_EXIF] : []), imageData(64, 48, scan));
  return blocks(Math.max(12, size - blocks(12).length + 12));
}

export interface MockOptions {
  /** Output bytes of a thumbnail render, by quality and long edge. */
  thumbBytes?: (quality: number, longEdge: number) => number;
  displayBytes?: number;
  /** The encoder leaves an Exif block in what it writes. */
  leaveExif?: boolean;
  /** Called on every render; throw to make the encoder fail. */
  onRender?: (n: number, size: { width: number; height: number }) => void;
}

/** A manipulator whose decoder reports `oriented` (EXIF rotation already applied) and whose outputs are small readable JPEGs. */
export function mockManipulator(oriented: { width: number; height: number }, opts: MockOptions = {}) {
  const files = new Map<string, Uint8Array>();
  let n = 0;
  const calls: { size: { width: number; height: number }; quality: number }[] = [];
  const m: Manipulator = {
    load: jest.fn(async (uri: string) => ({ width: oriented.width, height: oriented.height, handle: uri })),
    render: jest.fn(async (_img, size, quality) => {
      calls.push({ size, quality });
      opts.onRender?.(calls.length, size);
      const uri = `file:///cache/out-${++n}.jpg`;
      const isThumb = quality < 0.7; // the display render uses the policy's 0.82; every thumbnail step is lower
      const len = isThumb ? (opts.thumbBytes ?? (() => 30_000))(quality, Math.max(size.width, size.height)) : opts.displayBytes ?? 350_000;
      files.set(uri, jpegOfSize(len, !!opts.leaveExif));
      return { uri, width: size.width, height: size.height };
    }),
  };
  const readBytes = jest.fn(async (uri: string) => {
    const b = files.get(uri);
    if (!b) throw new Error('no file ' + uri);
    return b;
  });
  return { m, readBytes, calls, files };
}

/**
 * A fake device for prepareItem: picked files and every manipulator output live in `files`. makePoster writes a frame JPEG
 * that still carries an iOS-style Exif block (as a native encoder can), at `frame` size; render re-encodes like iOS does.
 */
export function phone(o: { frame?: { width: number; height: number }; poster?: 'ok' | 'throws' | 'null' | 'missing' | 'rendererThrows' } = {}) {
  const files = new Map<string, Uint8Array>();
  const frame = o.frame ?? { width: 640, height: 360 };
  let n = 0;
  const manipulator: Manipulator = {
    load: jest.fn(async (uri: string) => {
      if (!files.has(uri)) throw new Error('no file');
      return { width: frame.width, height: frame.height, handle: uri };
    }),
    render: jest.fn(async (_img, size) => {
      if (o.poster === 'rendererThrows') throw new Error('encoder failed');
      const uri = `file:///cache/ImageManipulator/${++n}.jpg`;
      files.set(uri, iosReencode(size.width, size.height, 400));
      return { uri, ...size };
    }),
  };
  const makePoster = jest.fn(async (_videoUri: string, _atMs: number): Promise<string | null> => {
    if (o.poster === 'throws') throw new Error('frame grabber failed for file:///picked/CLIP_0001.mov');
    if (o.poster === 'null') return null;
    if (o.poster === 'missing') return 'file:///cache/frames/never-written.jpg';
    const uri = `file:///cache/frames/${++n}.jpg`;
    files.set(uri, iosReencode(frame.width, frame.height, 400));
    return uri;
  });
  const placeholder = jpeg(APP0_JFIF, imageData(480, 270, 64));
  const placeholderPoster = jest.fn(async () => placeholder);
  const readBytes = jest.fn(async (uri: string) => {
    const b = files.get(uri);
    if (!b) throw new Error('no file');
    return b;
  });
  const deps = { readBytes, manipulator, makePoster, placeholderPoster };
  return { files, deps, placeholder, makePoster, placeholderPoster, manipulator, readBytes };
}
