// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-2 RangeBar: the pure position and spoken-text logic. Not exported from the package.

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
/** `String`, but -0 reads as "0". */
const say = (n: number) => String(n === 0 ? 0 : n);

/** The two ends in order (swapped when low is above high); null when either is not a finite number. */
export function orderRange(low: number, high: number): { low: number; high: number } | null {
  if (!isNum(low) || !isNum(high)) return null;
  return low <= high ? { low, high } : { low: high, high: low };
}

/** Where the best estimate sits, 0 to 100, on the unrounded clamped value. Equal ends give 50. Null with no estimate or a bad end. */
export function rangePosition(low: number, high: number, value: number | undefined): number | null {
  const r = orderRange(low, high);
  if (!r || typeof value !== 'number' || Number.isNaN(value)) return null;
  if (r.low === r.high) return 50;
  const clamped = Math.min(r.high, Math.max(r.low, value));
  return ((clamped - r.low) / (r.high - r.low)) * 100;
}

export interface RangeSpokenInput { label: string; low: number; high: number; lowLabel?: string; highLabel?: string; value?: number; valueText?: string }

/** The one spoken name. A label follows its own number when the ends are swapped. */
export function rangeSpoken(p: RangeSpokenInput): string {
  const r = orderRange(p.low, p.high);
  if (!r) return p.label;
  const swapped = p.low > p.high;
  const lowLabel = swapped ? p.highLabel : p.lowLabel;
  const highLabel = swapped ? p.lowLabel : p.highLabel;
  const best = typeof p.value === 'number' && !Number.isNaN(p.value)
    ? `best estimate ${p.valueText ?? say(Math.round(p.value))}`
    : 'no best estimate';
  return `${p.label}, between ${lowLabel ?? say(r.low)} and ${highLabel ?? say(r.high)}, ${best}`;
}
