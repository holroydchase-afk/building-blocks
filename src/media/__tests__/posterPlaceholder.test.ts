// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VP-8/VP-9 placeholderPoster: the plain dark poster for a video no frame can be taken from. Written first (red).
import { placeholderPoster, PLACEHOLDER_POSTER_SIZE } from '../posterPlaceholder';
import { hasExif } from '../pipeline';

describe('VP-8 placeholderPoster', () => {
  it('is a real JPEG (starts FFD8FF, ends FFD9), small, and 480 by 270', async () => {
    const b = await placeholderPoster();
    expect([...b.slice(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect([...b.slice(-2)]).toEqual([0xff, 0xd9]);
    expect(b.length).toBeLessThan(3000);
    expect(PLACEHOLDER_POSTER_SIZE).toEqual({ width: 480, height: 270 });
  });
  it('VP-9 carries no Exif and no words (no APP1 segment)', async () => {
    const b = await placeholderPoster();
    expect(hasExif(b)).toBe(false);
  });
  it('returns a fresh copy each time, so a caller cannot change the next one', async () => {
    const a = await placeholderPoster(); a[0] = 0;
    expect((await placeholderPoster())[0]).toBe(0xff);
  });
});
