// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-3 StepScale: pure selection, naming and keyboard rules. Not exported from the package.

/** Index of the first step whose key is `value`, else -1. */
export function selectedIndex(steps: readonly { key: string }[], value: string | undefined): number {
  return value === undefined ? -1 : steps.findIndex((s) => s.key === value);
}

/** The spoken name of a row: "2, Medium, Some effect". No (or empty) description leaves it out. */
export function stepName(n: number, label: string, description?: string): string {
  return description ? `${n}, ${label}, ${description}` : `${n}, ${label}`;
}

/** Where ArrowDown, ArrowUp, Home or End go from row `from` of `count`. Never wraps; null for any other key or past an end. */
export function stepNavTarget(key: string, from: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const to = key === 'ArrowDown' ? from + 1 : key === 'ArrowUp' ? from - 1 : null;
  return to !== null && to >= 0 && to < count ? to : null;
}

/** The one row in the tab order: the selected one, else the first, else none (-1). */
export function tabStop(steps: readonly { key: string }[], value: string | undefined): number {
  const i = selectedIndex(steps, value);
  if (i >= 0) return i;
  return steps.length > 0 ? 0 : -1;
}
