// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-70: the pure shape maths of the image mosaic (mosaicShape, mosaicTiles, clampAspect). Written first (red) by qa-tdd, 2026-11-28.
//
// ===== CONTRACT for the engineer (src/native/mosaic.ts, no React imports, exported from src/native/index.ts) =====
// mosaicShape(n): { big, small, more }. n <= 0, NaN and non-integers count as 0 (all zeros). 1 = big 1; 2 = small 2; 3 = big 1 small 2;
//   4 or more = big 1, small 3, more n - 4. Huge n is fine.
// mosaicTiles(n, single = 4/3): [{ aspect, wide }]: the wide one first (3:2, or `single` when n is 1), then the small ones
//   (0.8 when n is 2, else 1). At most 4 tiles.
// clampAspect(item?): width / height clamped to 0.8..1.5; 4/3 when the item, its width or its height is missing, zero or NaN.
import fs from 'fs';
import path from 'path';
import { clampAspect, mosaicShape, mosaicTiles } from '..';

describe('CL-70 mosaicShape', () => {
  it.each([
    [1, { big: 1, small: 0, more: 0 }],
    [2, { big: 0, small: 2, more: 0 }],
    [3, { big: 1, small: 2, more: 0 }],
    [4, { big: 1, small: 3, more: 0 }],
    [5, { big: 1, small: 3, more: 1 }],
    [100, { big: 1, small: 3, more: 96 }],
    [Number.MAX_SAFE_INTEGER, { big: 1, small: 3, more: Number.MAX_SAFE_INTEGER - 4 }],
  ])('n=%s gives %j', (n: number, want: { big: number; small: number; more: number }) => {
    expect(mosaicShape(n)).toEqual(want);
  });
  it.each([[0], [-1], [-100], [Number.NaN], [2.5], [0.5], [4.9]])('n=%s is treated as 0: all zeros', (n: number) => {
    expect(mosaicShape(n)).toEqual({ big: 0, small: 0, more: 0 });
  });
  it('the three counts always add up to the count for whole numbers from 0 to 50', () => {
    for (let n = 0; n <= 50; n++) {
      const s = mosaicShape(n);
      expect(s.big + s.small + s.more).toBe(n);
    }
  });
});

describe('CL-70 mosaicTiles', () => {
  it('0, negative and NaN counts give no tiles', () => {
    expect(mosaicTiles(0)).toEqual([]);
    expect(mosaicTiles(-1)).toEqual([]);
    expect(mosaicTiles(Number.NaN)).toEqual([]);
    expect(mosaicTiles(2.5)).toEqual([]);
  });
  it('1 is one wide tile in the single shape (4:3 by default)', () => {
    expect(mosaicTiles(1)).toEqual([{ aspect: 4 / 3, wide: true }]);
    expect(mosaicTiles(1, 0.9)).toEqual([{ aspect: 0.9, wide: true }]);
  });
  it('2 is two 4:5 tiles side by side, neither wide, and the single shape is ignored', () => {
    expect(mosaicTiles(2, 1.5)).toEqual([{ aspect: 0.8, wide: false }, { aspect: 0.8, wide: false }]);
  });
  it('3 is one wide 3:2 then two squares', () => {
    expect(mosaicTiles(3)).toEqual([{ aspect: 1.5, wide: true }, { aspect: 1, wide: false }, { aspect: 1, wide: false }]);
  });
  it.each([[4], [5], [100], [Number.MAX_SAFE_INTEGER]])('%s is one wide 3:2 then three squares, never more than 4 tiles', (n: number) => {
    expect(mosaicTiles(n, 0.8)).toEqual([{ aspect: 1.5, wide: true }, { aspect: 1, wide: false }, { aspect: 1, wide: false }, { aspect: 1, wide: false }]);
  });
});

describe('CL-70 clampAspect', () => {
  it.each([
    [undefined], [{}], [{ width: 100 }], [{ height: 100 }], [{ width: 0, height: 100 }], [{ width: 100, height: 0 }], [{ width: 0, height: 0 }],
    [{ width: Number.NaN, height: 100 }], [{ width: 100, height: Number.NaN }],
  ])('missing, zero or NaN size %j gives 4:3', (item?: { width?: number; height?: number }) => {
    expect(clampAspect(item)).toBe(4 / 3);
  });
  it.each([
    [{ width: 1000, height: 1000 }, 1],
    [{ width: 4, height: 3 }, 4 / 3],
    [{ width: 3000, height: 1000 }, 1.5],
    [{ width: 1000, height: 3000 }, 0.8],
    [{ width: 1500, height: 1000 }, 1.5],
    [{ width: 800, height: 1000 }, 0.8],
    [{ width: 1501, height: 1000 }, 1.5],
    [{ width: 799, height: 1000 }, 0.8],
    [{ width: 1400, height: 1000 }, 1.4],
    [{ width: 900, height: 1000 }, 0.9],
  ])('%j gives %s, clamped to 0.8..1.5', (item: { width?: number; height?: number }, want: number) => {
    expect(clampAspect(item)).toBeCloseTo(want, 10);
  });
});

describe('CL-70 mosaic.ts is pure and wordless', () => {
  const file = path.join(__dirname, '..', 'mosaic.ts');
  it('exists and imports neither react nor react-native', () => {
    expect(fs.existsSync(file)).toBe(true);
    const src = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 'import "react"';
    expect(/from ['"]react(-native)?['"]|require\(['"]react/.test(src)).toBe(false);
  });
  it('has the SPDX header and says "image" or "item", never "photo"', () => {
    const src = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 'photo';
    expect(src.split('\n')[0]).toBe('// SPDX-License-Identifier: MIT');
    expect(/photo/i.test(src)).toBe(false);
  });
});
