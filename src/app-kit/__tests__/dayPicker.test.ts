// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-3 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/app-kit/dayPicker.ts: isoDay, isoOf, parseIso, dayLabel, shortDayLabel, monthTitle, quickDays, monthGrid,
//   shiftMonth, WEEKDAY_INITIALS, as in Hearth's share/dayPicker.ts. Fixed English tables, no Intl.
import {
  dayLabel, isoDay, isoOf, monthGrid, monthTitle, parseIso, quickDays, shiftMonth, shortDayLabel, WEEKDAY_INITIALS,
} from '../dayPicker';

describe('SH-3 day picker: days as YYYY-MM-DD', () => {
  it('SH-3 isoDay pads month and day (month0 is 0 for January)', () => {
    expect(isoDay(2026, 0, 5)).toBe('2026-01-05');
    expect(isoDay(2026, 11, 31)).toBe('2026-12-31');
  });
  it('SH-3 isoOf is the local calendar day of a Date, late at night too', () => {
    expect(isoOf(new Date(2026, 10, 28, 23, 59))).toBe('2026-11-28');
    expect(isoOf(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });
  it('SH-3 parseIso gives the parts of a real day, leap day included', () => {
    expect(parseIso('2026-11-28')).toEqual({ year: 2026, month0: 10, day: 28 });
    expect(parseIso('2028-02-29')).toEqual({ year: 2028, month0: 1, day: 29 });
  });
  it.each(['2026-02-30', '2026-02-29', '2100-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-01-00', '2026-1-5', '', 'nope', ' 2026-11-28', '2026-11-28T00:00'])(
    'SH-3 parseIso is null for %j',
    (s) => { expect(parseIso(s)).toBeNull(); },
  );
  it('SH-3 2000 was a leap year', () => { expect(parseIso('2000-02-29')).not.toBeNull(); });
});

describe('SH-3 day picker: words', () => {
  it('SH-3 dayLabel says weekday, short month and day', () => {
    expect(dayLabel('2026-11-28')).toBe('Saturday, Nov 28');
    expect(dayLabel('2027-01-02')).toBe('Saturday, Jan 2');
    expect(dayLabel('2028-02-29')).toBe('Tuesday, Feb 29');
  });
  it('SH-3 dayLabel is empty for a day that is not real', () => {
    expect(dayLabel('2026-02-30')).toBe('');
    expect(dayLabel('')).toBe('');
  });
  it('SH-3 shortDayLabel shortens the weekday; empty for an invalid day', () => {
    expect(shortDayLabel('2026-11-28')).toBe('Sat, Nov 28');
    expect(shortDayLabel('2026-12-02')).toBe('Wed, Dec 2');
    expect(shortDayLabel('2026-02-30')).toBe('');
  });
  it('SH-3 monthTitle and WEEKDAY_INITIALS', () => {
    expect(monthTitle(2026, 10)).toBe('November 2026');
    expect(monthTitle(2027, 0)).toBe('January 2027');
    expect(WEEKDAY_INITIALS).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
  });
});

describe('SH-3 day picker: quick days', () => {
  it('SH-3 a Thursday: today, tomorrow and the coming Saturday', () => {
    expect(quickDays(new Date(2026, 10, 26, 9))).toEqual([
      { label: 'Today', iso: '2026-11-26' }, { label: 'Tomorrow', iso: '2026-11-27' }, { label: 'Saturday', iso: '2026-11-28' },
    ]);
  });
  it('SH-3 on a Saturday the Saturday chip is a week out', () => {
    expect(quickDays(new Date(2026, 10, 28, 9)).map((q) => q.iso)).toEqual(['2026-11-28', '2026-11-29', '2026-12-05']);
  });
  it('SH-3 on a Sunday the Saturday chip is six days out', () => {
    expect(quickDays(new Date(2026, 10, 29, 9))[2]!.iso).toBe('2026-12-05');
  });
  it('SH-3 year wrap: Dec 31 is followed by Jan 1', () => {
    expect(quickDays(new Date(2026, 11, 31, 23, 30)).map((q) => q.iso)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });
  it('SH-3 leap day: Feb 28 2028 is followed by Feb 29', () => {
    expect(quickDays(new Date(2028, 1, 28)).map((q) => q.iso).slice(0, 2)).toEqual(['2028-02-28', '2028-02-29']);
  });
});

describe('SH-3 day picker: month grid and shifting', () => {
  it('SH-3 weeks of seven with null padding (Nov 2026 starts on a Sunday)', () => {
    const g = monthGrid(2026, 10);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(g[g.length - 1]).toEqual([29, 30, null, null, null, null, null]);
    expect(g).toHaveLength(5);
  });
  it('SH-3 leading nulls for a month that starts midweek (Jan 2026 starts on a Thursday)', () => {
    expect(monthGrid(2026, 0)[0]).toEqual([null, null, null, null, 1, 2, 3]);
  });
  it('SH-3 leap February has 29 days, others 28', () => {
    const days = (g: (number | null)[][]) => g.flat().filter((d): d is number => d !== null);
    expect(Math.max(...days(monthGrid(2028, 1)))).toBe(29);
    expect(Math.max(...days(monthGrid(2026, 1)))).toBe(28);
    expect(days(monthGrid(2026, 1))).toHaveLength(28);
  });
  it('SH-3 shiftMonth wraps the year both ways', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month0: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month0: 11 });
    expect(shiftMonth(2026, 5, 1)).toEqual({ year: 2026, month0: 6 });
    expect(shiftMonth(2026, 5, -1)).toEqual({ year: 2026, month0: 4 });
  });
});
