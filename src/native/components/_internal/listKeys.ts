// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Keyboard rules shared by Select and Menu lists, as pure functions. Not exported from the package.

/** Where the active row goes for ArrowDown, ArrowUp, Home or End, skipping disabled rows and never wrapping. Null for any other key. */
export function moveActive(key: string, active: number, disabled: readonly boolean[]): number | null {
  const ok = (i: number) => i >= 0 && i < disabled.length && !disabled[i];
  const scan = (from: number, step: 1 | -1): number => {
    for (let i = from; i >= 0 && i < disabled.length; i += step) if (ok(i)) return i;
    return -1;
  };
  const pick = (i: number): number => (i >= 0 ? i : active);
  if (key === 'ArrowDown') return pick(scan(active + 1, 1));
  if (key === 'ArrowUp') return pick(scan(active - 1, -1));
  if (key === 'Home') return pick(scan(0, 1));
  if (key === 'End') return pick(scan(disabled.length - 1, -1));
  return null;
}

/** The first enabled label that starts with what was typed, searching after `from` and wrapping round. -1 when none. */
export function typeAhead(buffer: string, labels: readonly string[], disabled: readonly boolean[], from: number): number {
  const q = buffer.toLowerCase();
  if (!q) return -1;
  for (let n = 1; n <= labels.length; n += 1) {
    const i = (from + n + labels.length) % labels.length;
    if (!disabled[i] && (labels[i] ?? '').toLowerCase().startsWith(q)) return i;
  }
  return -1;
}
