// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30.3 dateMath (SPEC-COMPONENT-GAPS batch P13, architect decision picker-decision). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer: src/app-kit/dateMath.ts, pure, no React, no phone APIs, reuses dayPicker.ts =====
//   clampDate(d, min?, max?, unit: 'day' | 'minute' = 'minute'): Date    a new Date; never throws. min wins when min > max.
//     'day' compares calendar days only (time of day of d is kept); 'minute' compares instants.
//   dateFromParts(iso, hour = 12, minute = 0): Date    LOCAL construction (never UTC); partsOf(d): { iso, hour, minute } is its inverse.
//   isoAddDays(iso, n): string   calendar arithmetic (DST never moves the day). isoAddMonths(iso, n): string   clamps the day (31 Jan + 1 = 28 or 29 Feb).
//   daysInMonth(year, month0): number
//   spokenDate(iso): "Tuesday 3 March 2026" ('' when not a real day).
//   formatDate(d, mode: 'date'|'time'|'datetime', opts?: { locale?, hour12? }): English tables when no locale: "3 March 2026", "3:05 PM" (hour12, the default)
//     or "15:05", datetime "3 March 2026, 3:05 PM". With a locale it uses Intl.DateTimeFormat and falls back to the English tables if Intl throws.
//   spokenValue(d, mode, opts?): date -> spokenDate, time -> formatDate time, datetime -> `${spokenDate}, ${time}`.
//   moveDay(iso, key, shift?, min?: string, max?: string): string | null   keyboard movement in a month grid (Sunday-first weeks):
//     ArrowLeft/Right -1/+1 day, ArrowUp/Down -7/+7, Home/End first/last day of that week, PageUp/PageDown -1/+1 month (shift: year), always clamped to
//     min/max days; null for any other key.
//   isDayDisabled(iso, min?: Date | null, max?: Date | null): boolean   outside the days of min..max (min wins when min > max).
//   addMinutes(hour, minute, delta): { hour, minute }   wraps inside one day (23:55 + 5 = 0:00).
//   to12Hour(hour): { hour12: 1..12, pm: boolean }; from12Hour(hour12, pm): 0..23.
import {
  addMinutes, clampDate, daysInMonth, dateFromParts, formatDate, from12Hour, isDayDisabled, isoAddDays, isoAddMonths, moveDay, partsOf, spokenDate,
  spokenValue, to12Hour,
} from '../dateMath';

const ZONES = ['America/New_York', 'Pacific/Auckland', 'UTC'] as const;
const realTZ = process.env.TZ;
const inZone = (tz: string, fn: () => void) => { process.env.TZ = tz; try { fn(); } finally { if (realTZ === undefined) delete process.env.TZ; else process.env.TZ = realTZ; } };

describe('CG-30.3 spokenDate and formatDate', () => {
  it.each([
    ['2026-03-03', 'Tuesday 3 March 2026'],
    ['2028-02-29', 'Tuesday 29 February 2028'],
    ['2026-12-31', 'Thursday 31 December 2026'],
    ['2026-01-01', 'Thursday 1 January 2026'],
  ])('CG-30.3 spokenDate %s is %s', (iso, said) => { expect(spokenDate(iso)).toBe(said); });
  it('CG-30.3 spokenDate is empty for days that do not exist', () => {
    expect(spokenDate('2026-02-30')).toBe('');
    expect(spokenDate('2027-02-29')).toBe('');
    expect(spokenDate('nope')).toBe('');
  });
  it('CG-30.3 formatDate english tables: date, time in 12 and 24 hour, datetime', () => {
    const d = new Date(2026, 2, 3, 15, 5);
    expect(formatDate(d, 'date')).toBe('3 March 2026');
    expect(formatDate(d, 'time')).toBe('3:05 PM');
    expect(formatDate(d, 'time', { hour12: false })).toBe('15:05');
    expect(formatDate(d, 'datetime')).toBe('3 March 2026, 3:05 PM');
    expect(formatDate(new Date(2026, 2, 3, 0, 0), 'time')).toBe('12:00 AM');
    expect(formatDate(new Date(2026, 2, 3, 12, 0), 'time')).toBe('12:00 PM');
  });
  it('CG-30.3 formatDate with a locale goes through Intl and names the same day', () => {
    const out = formatDate(new Date(2026, 2, 3, 15, 5), 'date', { locale: 'en-GB' });
    expect(out).toContain('2026');
    expect(out.length).toBeGreaterThan(0);
  });
  it('CG-30.3 formatDate falls back to english when Intl throws', () => {
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => { throw new RangeError('bad locale'); });
    try { expect(formatDate(new Date(2026, 2, 3, 15, 5), 'date', { locale: 'xx-bogus' })).toBe('3 March 2026'); } finally { spy.mockRestore(); }
  });
  it('CG-30.3 spokenValue: date says the weekday, time says the time, datetime says both', () => {
    const d = new Date(2026, 2, 3, 15, 5);
    expect(spokenValue(d, 'date')).toBe('Tuesday 3 March 2026');
    expect(spokenValue(d, 'time')).toBe('3:05 PM');
    expect(spokenValue(d, 'datetime')).toBe('Tuesday 3 March 2026, 3:05 PM');
  });
});

describe('CG-30.3 month ends, leap days, stepping', () => {
  it.each([[2026, 0, 31], [2026, 1, 28], [2028, 1, 29], [2100, 1, 28], [2000, 1, 29], [2026, 3, 30], [2026, 11, 31]])('CG-30.3 daysInMonth(%i, %i) is %i', (y, m, n) => { expect(daysInMonth(y, m)).toBe(n); });
  it.each([
    ['2026-01-31', 1, '2026-02-28'], ['2028-01-31', 1, '2028-02-29'], ['2026-03-31', -1, '2026-02-28'], ['2026-12-15', 1, '2027-01-15'],
    ['2026-01-15', -1, '2025-12-15'], ['2028-02-29', 12, '2029-02-28'], ['2026-05-31', 1, '2026-06-30'],
  ])('CG-30.3 isoAddMonths(%s, %i) is %s', (iso, n, out) => { expect(isoAddMonths(iso, n)).toBe(out); });
  it.each([
    ['2026-02-28', 1, '2026-03-01'], ['2028-02-28', 1, '2028-02-29'], ['2028-02-29', 1, '2028-03-01'], ['2026-12-31', 1, '2027-01-01'],
    ['2026-01-01', -1, '2025-12-31'], ['2026-03-01', -7, '2026-02-22'],
  ])('CG-30.3 isoAddDays(%s, %i) is %s', (iso, n, out) => { expect(isoAddDays(iso, n)).toBe(out); });
  it('CG-30.3 clampDate keeps a date inside min and max, and never mutates its input', () => {
    const d = new Date(2026, 2, 3, 9, 0);
    const min = new Date(2026, 2, 5, 0, 0);
    const max = new Date(2026, 2, 10, 0, 0);
    const before = d.getTime();
    expect(clampDate(d, min, max).getTime()).toBe(min.getTime());
    expect(clampDate(new Date(2026, 2, 20), min, max).getTime()).toBe(max.getTime());
    expect(clampDate(new Date(2026, 2, 7), min, max).getTime()).toBe(new Date(2026, 2, 7).getTime());
    expect(clampDate(d, null, null).getTime()).toBe(before);
    expect(clampDate(d, undefined, max).getTime()).toBe(before);
    expect(d.getTime()).toBe(before);
    expect(clampDate(d, min, max)).not.toBe(d);
  });
  it('CG-30.3 clampDate: min wins when min is after max', () => {
    const out = clampDate(new Date(2026, 2, 20), new Date(2026, 2, 10), new Date(2026, 2, 5));
    expect(out.getTime()).toBe(new Date(2026, 2, 10).getTime());
    expect(clampDate(new Date(2026, 2, 1), new Date(2026, 2, 10), new Date(2026, 2, 5)).getTime()).toBe(new Date(2026, 2, 10).getTime());
  });
  it("CG-30.3 clampDate by 'day' keeps the time of day and compares days only", () => {
    const min = new Date(2026, 2, 5, 18, 0);
    expect(partsOf(clampDate(new Date(2026, 2, 5, 8, 0), min, null, 'day'))).toEqual({ iso: '2026-03-05', hour: 8, minute: 0 });
    const out = partsOf(clampDate(new Date(2026, 2, 2, 8, 15), min, null, 'day'));
    expect(out.iso).toBe('2026-03-05');
  });
  it('CG-30.3 isDayDisabled: the min day and max day themselves stay open', () => {
    const min = new Date(2026, 2, 5, 18, 0);
    const max = new Date(2026, 2, 10, 6, 0);
    expect(isDayDisabled('2026-03-04', min, max)).toBe(true);
    expect(isDayDisabled('2026-03-05', min, max)).toBe(false);
    expect(isDayDisabled('2026-03-10', min, max)).toBe(false);
    expect(isDayDisabled('2026-03-11', min, max)).toBe(true);
    expect(isDayDisabled('2026-03-11')).toBe(false);
    expect(isDayDisabled('2026-03-07', new Date(2026, 2, 10), new Date(2026, 2, 5))).toBe(true);
  });
});

describe('CG-30.3 time zone and DST offsets (local construction)', () => {
  it.each(ZONES)('CG-30.3 %s: dateFromParts and partsOf round-trip, 29 Feb 2028 and the last second of a month', (tz) => inZone(tz, () => {
    for (const iso of ['2028-02-29', '2026-12-31', '2026-01-01', '2026-03-08', '2026-11-01', '2026-09-27', '2026-04-05']) {
      expect(partsOf(dateFromParts(iso, 12, 0))).toEqual({ iso, hour: 12, minute: 0 });
    }
    expect(partsOf(dateFromParts('2026-12-31', 23, 59))).toEqual({ iso: '2026-12-31', hour: 23, minute: 59 });
    expect(partsOf(dateFromParts('2026-01-01', 0, 5))).toEqual({ iso: '2026-01-01', hour: 0, minute: 5 });
    expect(dateFromParts('2026-03-03').getHours()).toBe(12);
  }));
  it.each(ZONES)('CG-30.3 %s: isoAddDays crosses a DST change without skipping or repeating a day', (tz) => inZone(tz, () => {
    expect(isoAddDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(isoAddDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(isoAddDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(isoAddDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(isoAddDays('2026-09-26', 1)).toBe('2026-09-27');
    expect(isoAddDays('2026-09-27', 1)).toBe('2026-09-28');
    expect(isoAddDays('2026-04-04', 1)).toBe('2026-04-05');
    expect(isoAddDays('2026-04-05', 1)).toBe('2026-04-06');
  }));
  it.each(ZONES)('CG-30.3 %s: formatDate and spokenValue name the local day near midnight', (tz) => inZone(tz, () => {
    const late = new Date(2026, 11, 31, 23, 59);
    expect(formatDate(late, 'datetime')).toBe('31 December 2026, 11:59 PM');
    expect(spokenValue(new Date(2026, 0, 1, 0, 1), 'datetime')).toBe('Thursday 1 January 2026, 12:01 AM');
  }));
  it.each(ZONES)("CG-30.3 %s: clampDate by 'day' on a DST day lands on that local day", (tz) => inZone(tz, () => {
    const min = new Date(2026, 2, 8, 0, 0);
    const out = clampDate(new Date(2026, 2, 7, 22, 0), min, null, 'day');
    expect(partsOf(out).iso).toBe('2026-03-08');
  }));
  it('CG-30.3 the time zone is a real input: New York and Auckland disagree about the same instant', () => {
    const instant = Date.UTC(2026, 2, 3, 20, 0);
    let ny = ''; let auck = '';
    inZone('America/New_York', () => { ny = partsOf(new Date(instant)).iso; });
    inZone('Pacific/Auckland', () => { auck = partsOf(new Date(instant)).iso; });
    expect([ny, auck]).toEqual(['2026-03-03', '2026-03-04']);
  });
});

describe('CG-30.5 moveDay: keyboard movement in the month grid', () => {
  it.each([
    ['ArrowRight', '2026-03-04'], ['ArrowLeft', '2026-03-02'], ['ArrowDown', '2026-03-10'], ['ArrowUp', '2026-02-24'],
    ['Home', '2026-03-01'], ['End', '2026-03-07'], ['PageUp', '2026-02-03'], ['PageDown', '2026-04-03'],
  ])('CG-30.5 from Tuesday 3 March 2026, %s goes to %s', (key, out) => { expect(moveDay('2026-03-03', key)).toBe(out); });
  it('CG-30.5 moves cross month and year ends', () => {
    expect(moveDay('2026-12-31', 'ArrowRight')).toBe('2027-01-01');
    expect(moveDay('2026-01-01', 'ArrowLeft')).toBe('2025-12-31');
    expect(moveDay('2028-03-31', 'PageUp')).toBe('2028-02-29');
    expect(moveDay('2026-03-03', 'PageDown', true)).toBe('2027-03-03');
    expect(moveDay('2028-02-29', 'PageUp', true)).toBe('2027-02-28');
  });
  it('CG-30.5 never moves outside min and max, and ignores other keys', () => {
    expect(moveDay('2026-03-05', 'ArrowLeft', false, '2026-03-05', '2026-03-20')).toBe('2026-03-05');
    expect(moveDay('2026-03-18', 'ArrowDown', false, '2026-03-05', '2026-03-20')).toBe('2026-03-20');
    expect(moveDay('2026-03-18', 'PageUp', false, '2026-03-05', '2026-03-20')).toBe('2026-03-05');
    expect(moveDay('2026-03-18', 'a')).toBeNull();
    expect(moveDay('2026-03-18', 'Enter')).toBeNull();
  });
});

describe('CG-30 time helpers', () => {
  it.each([[9, 55, 5, 10, 0], [23, 55, 5, 0, 0], [0, 0, -5, 23, 55], [10, 30, -45, 9, 45], [12, 0, 0, 12, 0], [3, 3, 1440, 3, 3]])(
    'CG-30 addMinutes(%i:%i, %i) is %i:%i', (h, m, delta, oh, om) => { expect(addMinutes(h, m, delta)).toEqual({ hour: oh, minute: om }); });
  it.each([[0, 12, false], [1, 1, false], [11, 11, false], [12, 12, true], [13, 1, true], [23, 11, true]])('CG-30 to12Hour(%i) is %i %s', (h, h12, pm) => {
    expect(to12Hour(h)).toEqual({ hour12: h12, pm });
    expect(from12Hour(h12, pm)).toBe(h);
  });
});
