// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Test fake: an in-memory media source that hands out view grants the way a media server does (ciphertext plus a key per item).
import { toBase64 } from '../../platform';
import { encryptMedia } from '../../crypto';
import type { MediaSource, ViewGrant } from '../cache';

export const jpegBytes = (seed: number, n = 600) => {
  const b = new Uint8Array(n).map((_, i) => (i * seed + 1) & 0xff);
  b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff;
  return b;
};

let counter = 0;
/** One parent holding `n` items, each with an encrypted display and thumb. `allowed` decides who may view. */
export function fakeSource(o: { items?: number; video?: boolean; allowed?: boolean } = {}) {
  const objects = new Map<string, Uint8Array>();
  const plains: Uint8Array[] = [];
  const keyFor = () => toBase64(Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + ++counter) & 0xff));
  const parentId = 'parent-1';
  const items = Array.from({ length: o.items ?? 1 }, (_, i) => {
    const id = `m${i}-${'abcd'.repeat(2)}`;
    const dek = keyFor();
    const plain = o.video ? Uint8Array.from({ length: 900 }, (_, j) => (j * 7 + 3) & 0xff) : jpegBytes(i + 3);
    plains.push(plain);
    objects.set(`https://objects.test/${id}/display`, encryptMedia(plain, dek));
    objects.set(`https://objects.test/${id}/thumb`, encryptMedia(jpegBytes(99, 100), dek));
    return { id, dek, mime_type: o.video ? 'video/quicktime' : 'image/jpeg', thumb_url: `https://objects.test/${id}/thumb`, display_url: `https://objects.test/${id}/display` };
  });
  const source: MediaSource = {
    signView: jest.fn(async (id: string): Promise<ViewGrant> => {
      if (o.allowed === false || id !== parentId) throw Object.assign(new Error('not found'), { code: 'P0002' });
      return { expires_in: 600, items };
    }),
    getObject: jest.fn(async (url: string) => {
      const b = objects.get(url);
      if (!b) throw new Error('no such object');
      return b;
    }),
  };
  return { source, parentId, items, plains, mediaIds: items.map((i) => i.id) };
}
