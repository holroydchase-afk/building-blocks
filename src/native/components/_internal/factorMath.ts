// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-4 FactorMeter: the pure scale, rounding and spoken-text rules. Not exported from the package.

const DEFAULT_MAX = 100;
const isPositive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const isScore = (n: unknown): n is number => typeof n === 'number' && !Number.isNaN(n);

/** The scale of one row: its own max, else the list's, else 100. Anything that is not a finite number above 0 is skipped. */
export function factorMax(rowMax: unknown, listMax: unknown): number {
  if (isPositive(rowMax)) return rowMax;
  if (isPositive(listMax)) return listMax;
  return DEFAULT_MAX;
}

const clamp = (score: number, max: number) => Math.min(max, Math.max(0, score));

/** Bar width, 0 to 100, from the unrounded clamped score. Null when there is no score. */
export function factorFill(score: unknown, max: number): number | null {
  return isScore(score) ? (clamp(score, max) * 100) / max : null;
}

/** The number shown and spoken: the clamped score, rounded. Null when there is no score. -0 is 0. */
export function factorShown(score: unknown, max: number): number | null {
  return isScore(score) ? Math.round(clamp(score, max)) || 0 : null;
}

/** "72 of 100", or "No score". */
export function factorText(score: unknown, max: number): string {
  const shown = factorShown(score, max);
  return shown === null ? 'No score' : `${shown} of ${String(max)}`;
}

/** The spoken name of a row: "Moat, 72 of 100. Strong brand". */
export function factorSpoken(label: string, score: unknown, max: number, note?: string): string {
  const text = factorShown(score, max) === null ? 'no score' : factorText(score, max);
  return `${label}, ${text}${note ? `. ${note}` : ''}`;
}
