// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The shape maths of the image mosaic: how many items go in the wide tile, how many in small ones, how many hide behind
// "+N", and each tile's shape. Pure (no React), so it is tested and reused without drawing anything.

/** How many items go in the wide tile, how many in small ones, and how many more hide behind "+N". Counts that are not
 *  whole numbers from 1 up (zero, negative, NaN, fractions, Infinity) are treated as 0. */
export function mosaicShape(n: number): { big: number; small: number; more: number } {
  if (!Number.isInteger(n) || n <= 0) return { big: 0, small: 0, more: 0 };
  if (n === 1) return { big: 1, small: 0, more: 0 };
  if (n === 2) return { big: 0, small: 2, more: 0 };
  if (n === 3) return { big: 1, small: 2, more: 0 };
  return { big: 1, small: 3, more: n - 4 };
}

/** Each tile's shape, in order: the wide one first (3:2, or `single` when there is one item), then the small ones (4:5
 *  when there are two, else squares). At most 4 tiles. */
export function mosaicTiles(n: number, single = 4 / 3): { aspect: number; wide: boolean }[] {
  const { big, small } = mosaicShape(n);
  const out: { aspect: number; wide: boolean }[] = [];
  if (big) out.push({ aspect: n === 1 ? single : 1.5, wide: true });
  for (let k = 0; k < small; k++) out.push({ aspect: n === 2 ? 0.8 : 1, wide: false });
  return out;
}

const valid = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** One item keeps its own shape, clamped to 4:5 (tallest) .. 3:2 (widest). 4:3 when the size is missing, zero, negative,
 *  NaN or infinite. */
export function clampAspect(item?: { width?: number; height?: number }): number {
  const w = item?.width;
  const h = item?.height;
  return valid(w) && valid(h) ? Math.max(0.8, Math.min(1.5, w / h)) : 4 / 3;
}
