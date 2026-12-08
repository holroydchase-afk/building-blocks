// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A 160 px JPEG of a picked image, for the look-alike and blur arithmetic (pixels.ts). Made and read on the device;
// never sent or kept. A failing dependency is reported as MediaError('UNREADABLE'), never with its own text (it can hold a uri).
import { guarded } from './errors';
import { checkedSize, fitLongEdge, type Manipulator } from './pipeline';

export const PREVIEW_LONG_EDGE = 160;

export function makePreviewBytes(m: Manipulator, read: (uri: string) => Promise<Uint8Array>) {
  return (uri: string): Promise<Uint8Array | null> => guarded(async () => {
    const img = await m.load(uri);
    checkedSize(img);
    const out = await m.render(img, fitLongEdge(img.width, img.height, PREVIEW_LONG_EDGE), 0.7);
    return read(out.uri);
  });
}
