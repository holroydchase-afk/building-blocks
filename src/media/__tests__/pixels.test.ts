// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-93 (docs/product/SPEC-MEDIA-LAYER.md): plain image arithmetic on a small grayscale picture, in pure TypeScript.
// No model, nothing leaves the process. Ported from the seed's pixels tests, then extended with boundaries.
// Written first (red) by qa-tdd, 2026-11-28.
import { NEAR_DUPLICATE_BITS, dHash64, grayFromJpeg, hamming, isDark, meanLuma, nearDuplicateGroups, sharpness, type Gray } from '../pixels';
import { MediaError } from '../errors';
import { blur, dark, edges, img, other, scene, toJpeg } from './pictures';

const bits = (n: number): Uint8Array => { const a = new Uint8Array(8); for (let i = 0; i < n; i++) a[i >> 3]! |= 1 << (i & 7); return a; };

describe('CL-93 dHash and near-duplicates', () => {
  it('CL-93 the same picture hashes the same; a slightly brighter copy stays within 6 bits', () => {
    expect(hamming(dHash64(scene()), dHash64(scene()))).toBe(0);
    const base = scene();
    const brighter = img(96, 72, (x, y) => base.data[y * 96 + x]! * 1.08 + 6);
    expect(hamming(dHash64(scene()), dHash64(brighter))).toBeLessThanOrEqual(6);
  });

  it('CL-93 a different picture is more than 6 bits away; the hash is 8 bytes', () => {
    expect(hamming(dHash64(scene()), dHash64(other()))).toBeGreaterThan(6);
    expect(dHash64(scene())).toHaveLength(8);
  });

  it('CL-93 near-duplicates group together and the sharpest of each group is kept', () => {
    const items = [blur(scene(), 2), scene(), other(), blur(scene(), 1)];
    const groups = nearDuplicateGroups(items.map((g) => ({ hash: dHash64(g), sharpness: sharpness(g) })));
    expect(groups).toHaveLength(1);
    expect(groups[0]!.keep).toBe(1);
    expect([...groups[0]!.setAside].sort()).toEqual([0, 3]);
  });

  it('CL-93 hamming: identical is 0, opposite is 64, and each differing bit counts once', () => {
    expect(hamming(bits(0), bits(0))).toBe(0);
    expect(hamming(new Uint8Array(8), new Uint8Array(8).fill(255))).toBe(64);
    expect(hamming(bits(5), bits(0))).toBe(5);
  });

  it('CL-93 the boundary is exactly 6 differing bits: 6 groups, 7 does not', () => {
    expect(NEAR_DUPLICATE_BITS).toBe(6);
    expect(nearDuplicateGroups([{ hash: bits(0), sharpness: 1 }, { hash: bits(6), sharpness: 2 }])).toEqual([{ keep: 1, setAside: [0] }]);
    expect(nearDuplicateGroups([{ hash: bits(0), sharpness: 1 }, { hash: bits(7), sharpness: 2 }])).toEqual([]);
  });

  it('CL-93 none, one, or all different items: no groups; a chain A~B~C is one group even when A and C differ by more than 6', () => {
    expect(nearDuplicateGroups([])).toEqual([]);
    expect(nearDuplicateGroups([{ hash: bits(0), sharpness: 1 }])).toEqual([]);
    const a = new Uint8Array(8);
    const b = bits(6);
    const c = bits(7); // one bit from b, seven from a
    expect(hamming(a, c)).toBeGreaterThan(6);
    const g = nearDuplicateGroups([{ hash: a, sharpness: 1 }, { hash: b, sharpness: 3 }, { hash: c, sharpness: 2 }]);
    expect(g).toHaveLength(1);
    expect(g[0]!.keep).toBe(1);
    expect([...g[0]!.setAside].sort()).toEqual([0, 2]);
  });

  it('CL-93 identical sharpness keeps the first (a stable choice), and every item lands in exactly one place', () => {
    const items = [0, 1, 2, 3, 4].map(() => ({ hash: bits(0), sharpness: 5 }));
    const g = nearDuplicateGroups(items);
    expect(g).toHaveLength(1);
    expect(g[0]!.keep).toBe(0);
    expect([g[0]!.keep, ...g[0]!.setAside].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('CL-93 a flat picture hashes to all zeros, and a 1 x 1 picture does not throw', () => {
    expect(dHash64(img(32, 32, () => 100))).toEqual(new Uint8Array(8));
    expect(() => dHash64(img(1, 1, () => 7))).not.toThrow();
  });
});

describe('CL-93 sharpness, brightness', () => {
  it('CL-93 a blurred copy scores well under the sharp original', () => {
    expect(sharpness(blur(edges(), 4))).toBeLessThan(sharpness(edges()) / 5);
  });

  it('CL-93 a dark picture is recognised (mean under 15%); a normal one is not', () => {
    expect(meanLuma(dark())).toBeLessThan(0.15);
    expect(isDark(dark())).toBe(true);
    expect(isDark(scene())).toBe(false);
  });

  it('CL-93 boundaries: pictures with no inner pixels have sharpness 0; an empty picture has mean 0', () => {
    for (const [w, h] of [[1, 1], [2, 2], [3, 1], [1, 3]] as const) expect({ w, h, s: sharpness(img(w, h, () => 200)) }).toEqual({ w, h, s: 0 });
    const empty: Gray = { width: 0, height: 0, data: new Uint8Array(0) };
    expect(meanLuma(empty)).toBe(0);
    expect(sharpness(empty)).toBe(0);
  });

  it('CL-93 mean luma runs from 0 (black) to 1 (white); isDark is exactly the 15% line', () => {
    expect(meanLuma(img(4, 4, () => 0))).toBe(0);
    expect(meanLuma(img(4, 4, () => 255))).toBe(1);
    expect(isDark(img(4, 4, () => 38))).toBe(true); // 38 / 255 = 14.9%
    expect(isDark(img(4, 4, () => 39))).toBe(false); // 39 / 255 = 15.3%
  });
});

describe('CL-93 grayFromJpeg', () => {
  it('CL-93 a JPEG decodes on the phone to the same picture (same hash within 2 bits)', () => {
    const g = grayFromJpeg(toJpeg(scene()));
    expect([g.width, g.height]).toEqual([96, 72]);
    expect(g.data).toHaveLength(96 * 72);
    expect(hamming(dHash64(g), dHash64(scene()))).toBeLessThanOrEqual(2);
  });

  it('CL-93 nothing leaves the process: no fetch, no XMLHttpRequest, while hashing and decoding', () => {
    const f = jest.fn();
    const g = globalThis as unknown as { fetch?: unknown; XMLHttpRequest?: unknown };
    const saved = { fetch: g.fetch, xhr: g.XMLHttpRequest };
    g.fetch = f; g.XMLHttpRequest = f;
    try {
      const gray = grayFromJpeg(toJpeg(scene()));
      dHash64(gray); sharpness(gray); meanLuma(gray);
    } finally { g.fetch = saved.fetch; g.XMLHttpRequest = saved.xhr; }
    expect(f).not.toHaveBeenCalled();
  });

  it('CL-93 a file that is not a JPEG is refused with UNREADABLE (a MediaError, not a raw decoder error)', () => {
    let err: unknown;
    try { grayFromJpeg(new Uint8Array([1, 2, 3])); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(MediaError);
    expect((err as MediaError).code).toBe('UNREADABLE');
  });
});
