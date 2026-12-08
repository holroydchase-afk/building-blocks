// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30.3 Date and time math behind the DatePicker. Plain functions, no React, no phone APIs. Days travel as `YYYY-MM-DD` (see dayPicker.ts) and a Date is always
// built from LOCAL parts, never from UTC, so a day never shifts with the phone's time zone or a daylight saving change. Names are fixed English tables
// (same words on every phone and in every test); `formatDate` is the one place that uses Intl, and only when a `locale` is passed.
import { isoDay, isoOf, parseIso, shiftMonth } from './dayPicker';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MINUTES_PER_DAY = 24 * 60;
const NOON = 12;

export type PickerMode = 'date' | 'time' | 'datetime';
export interface FormatOptions { locale?: string; hour12?: boolean }
type Bound = Date | null | undefined;

const two = (n: number) => String(n).padStart(2, '0');

/** Days in a month (month0 is 0 for January); knows leap years. */
export function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/** A new local Date for a day and a time (noon by default: no daylight saving gap falls at noon). Invalid day gives an Invalid Date. */
export function dateFromParts(iso: string, hour = NOON, minute = 0): Date {
  const p = parseIso(iso);
  return p ? new Date(p.year, p.month0, p.day, hour, minute) : new Date(NaN);
}

/** The local day and time of a Date. */
export function partsOf(d: Date): { iso: string; hour: number; minute: number } {
  return { iso: isoOf(d), hour: d.getHours(), minute: d.getMinutes() };
}

/** A calendar day moved by whole days. Calendar arithmetic, so daylight saving never skips or repeats a day. */
export function isoAddDays(iso: string, n: number): string {
  const p = parseIso(iso);
  if (!p) return iso;
  const t = new Date(Date.UTC(p.year, p.month0, p.day + n));
  return isoDay(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}

/** A calendar day moved by whole months; the day is kept when the month has it, else the month's last day (31 Jan + 1 month = 28 or 29 Feb). */
export function isoAddMonths(iso: string, n: number): string {
  const p = parseIso(iso);
  if (!p) return iso;
  let { year, month0 } = p;
  const step = n < 0 ? -1 : 1;
  for (let i = 0; i < Math.abs(n); i += 1) ({ year, month0 } = shiftMonth(year, month0, step));
  return isoDay(year, month0, Math.min(p.day, daysInMonth(year, month0)));
}

/** "Tuesday 3 March 2026", what a day cell says out loud. '' when it is not a real day. */
export function spokenDate(iso: string): string {
  const p = parseIso(iso);
  if (!p) return '';
  const weekday = WEEKDAYS[new Date(Date.UTC(p.year, p.month0, p.day)).getUTCDay()] as string;
  return `${weekday} ${p.day} ${MONTHS[p.month0] as string} ${p.year}`;
}

/** 0..23 as 1..12 and a PM flag (0 is 12 AM, 12 is 12 PM). */
export function to12Hour(hour: number): { hour12: number; pm: boolean } {
  return { hour12: hour % 12 === 0 ? 12 : hour % 12, pm: hour >= 12 };
}

/** The inverse of to12Hour. */
export function from12Hour(hour12: number, pm: boolean): number {
  return (hour12 % 12) + (pm ? 12 : 0);
}

/** A time moved by minutes, wrapping inside one day (23:55 + 5 = 0:00). Minutes carry into the hour. */
export function addMinutes(hour: number, minute: number, delta: number): { hour: number; minute: number } {
  const t = (((hour * 60 + minute + delta) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return { hour: Math.floor(t / 60), minute: t % 60 };
}

function timeWords(d: Date, hour12: boolean): string {
  if (!hour12) return `${two(d.getHours())}:${two(d.getMinutes())}`;
  const { hour12: h, pm } = to12Hour(d.getHours());
  return `${h}:${two(d.getMinutes())} ${pm ? 'PM' : 'AM'}`;
}
const dateWords = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()] as string} ${d.getFullYear()}`;

/**
 * The words shown in the trigger. English tables ("3 March 2026", "3:05 PM" or "15:05", "3 March 2026, 3:05 PM") unless a `locale` is given, then
 * Intl.DateTimeFormat in that locale; if Intl throws (an unknown locale) the English tables are used.
 */
export function formatDate(d: Date, mode: PickerMode, opts: FormatOptions = {}): string {
  const hour12 = opts.hour12 ?? true;
  if (opts.locale) {
    try {
      const o: Intl.DateTimeFormatOptions = {};
      if (mode !== 'time') Object.assign(o, { year: 'numeric', month: 'long', day: 'numeric' });
      if (mode !== 'date') Object.assign(o, { hour: 'numeric', minute: '2-digit', hour12 });
      return new Intl.DateTimeFormat(opts.locale, o).format(d);
    } catch { /* fall through to the English tables */ }
  }
  if (mode === 'time') return timeWords(d, hour12);
  if (mode === 'date') return dateWords(d);
  return `${dateWords(d)}, ${timeWords(d, hour12)}`;
}

/** What a screen reader says for the value: the weekday is added to the date. */
export function spokenValue(d: Date, mode: PickerMode, opts: FormatOptions = {}): string {
  if (mode === 'time') return formatDate(d, 'time', opts);
  if (opts.locale) return formatDate(d, mode, opts);
  const day = spokenDate(isoOf(d));
  return mode === 'date' ? day : `${day}, ${timeWords(d, opts.hour12 ?? true)}`;
}

/** min..max as instants; when min is after max, min wins (max is lifted to it). */
function range(min: Bound, max: Bound): { lo: Date | null; hi: Date | null } {
  const lo = min ?? null;
  let hi = max ?? null;
  if (lo && hi && lo.getTime() > hi.getTime()) hi = lo;
  return { lo, hi };
}

/**
 * A new Date inside min..max. `unit` 'minute' (default) compares instants; 'day' compares calendar days only and keeps the time of day.
 * A missing bound does not limit. When min is after max, min wins.
 */
export function clampDate(d: Date, min?: Bound, max?: Bound, unit: 'day' | 'minute' = 'minute'): Date {
  const { lo, hi } = range(min, max);
  if (unit === 'day') {
    const day = isoOf(d);
    const { hour, minute } = partsOf(d);
    if (lo && day < isoOf(lo)) return dateFromParts(isoOf(lo), hour, minute);
    if (hi && day > isoOf(hi)) return dateFromParts(isoOf(hi), hour, minute);
    return new Date(d.getTime());
  }
  if (lo && d.getTime() < lo.getTime()) return new Date(lo.getTime());
  if (hi && d.getTime() > hi.getTime()) return new Date(hi.getTime());
  return new Date(d.getTime());
}

/** True when the day is outside the days of min..max (the min day and the max day themselves are open). */
export function isDayDisabled(iso: string, min?: Bound, max?: Bound): boolean {
  const { lo, hi } = range(min, max);
  return (!!lo && iso < isoOf(lo)) || (!!hi && iso > isoOf(hi));
}

/**
 * Keyboard movement in a month grid of Sunday-first weeks: arrows move a day or a week, Home and End go to the week's first and last day,
 * PageUp and PageDown a month (with shift, a year). Clamped to the min and max days. null for any other key.
 */
export function moveDay(iso: string, key: string, shift = false, min?: string, max?: string): string | null {
  const p = parseIso(iso);
  if (!p) return null;
  const weekday = new Date(Date.UTC(p.year, p.month0, p.day)).getUTCDay();
  const moves: Record<string, () => string> = {
    ArrowLeft: () => isoAddDays(iso, -1),
    ArrowRight: () => isoAddDays(iso, 1),
    ArrowUp: () => isoAddDays(iso, -7),
    ArrowDown: () => isoAddDays(iso, 7),
    Home: () => isoAddDays(iso, -weekday),
    End: () => isoAddDays(iso, 6 - weekday),
    PageUp: () => isoAddMonths(iso, shift ? -12 : -1),
    PageDown: () => isoAddMonths(iso, shift ? 12 : 1),
  };
  const next = moves[key]?.() ?? null;
  if (next === null) return null;
  if (min && next < min) return min;
  if (max && next > max) return max;
  return next;
}
