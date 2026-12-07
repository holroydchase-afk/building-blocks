// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-1 PinPad: the pure digit logic and the keypad grid. Not exported from the package.

/** The keypad in reading order: 1 to 9, a blank cell, 0, Delete. */
export const PIN_GRID = ['1', '2', '3', '4', '5', '6', '7', '8', '9', null, '0', 'delete'] as const;
const COLUMNS = 3;

/** Digits only, cut to `length`. Anything that is not a string is empty; a bad length keeps nothing. */
export function sanitizePin(value: unknown, length: number): string {
  if (typeof value !== 'string' || !Number.isFinite(length) || length < 1) return '';
  return value.replace(/\D/g, '').slice(0, Math.floor(length));
}

/** The value with `digit` added, or null when it is already full. */
export function appendDigit(value: string, digit: string, length: number): string | null {
  return value.length >= length ? null : `${value}${digit}`;
}

/** The value with its last digit removed, or null when there is none. */
export function deleteLast(value: string): string | null {
  return value.length === 0 ? null : value.slice(0, -1);
}

/** The one spoken name of the dots row. Never says a digit. */
export function pinStatus(label: string, typed: number, length: number): string {
  return `${label}, ${typed} of ${length} digits typed`;
}

/** What a physical key does on the web: 0 to 9 type a digit, Backspace deletes, nothing else. */
export function pinKeyAction(key: string): { type: 'digit'; digit: string } | { type: 'delete' } | null {
  if (/^[0-9]$/.test(key)) return { type: 'digit', digit: key };
  if (key === 'Backspace') return { type: 'delete' };
  return null;
}

/** Where arrow-key focus goes from grid cell `cell`: left and right skip the blank cell, up and down move a row. Null when it stays. */
export function pinMoveFocus(cell: number, key: string): number | null {
  const last = PIN_GRID.length - 1;
  const ok = (i: number) => i >= 0 && i <= last && PIN_GRID[i] !== null;
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const step = key === 'ArrowRight' ? 1 : -1;
    for (let i = cell + step; i >= 0 && i <= last; i += step) if (ok(i)) return i;
    return null;
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const i = cell + (key === 'ArrowDown' ? COLUMNS : -COLUMNS);
    return ok(i) ? i : null;
  }
  return null;
}
