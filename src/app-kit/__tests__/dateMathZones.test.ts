// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30.3 dateMath across time zones and daylight saving changes. Written first (red) by qa-tdd, 2026-12-01.
// Jest gives test code a COPY of process.env, so setting TZ inside a test changes nothing. Instead this file runs itself in a child
// process per zone (TZ set before node starts) and the child runs the real checks. Contract as in dateMath.test.ts.
import { spawnSync } from 'child_process';
import { clampDate, dateFromParts, formatDate, isoAddDays, partsOf, spokenValue } from '../dateMath';

const ZONES = ['America/New_York', 'Pacific/Auckland', 'UTC'] as const;
const CHILD = process.env.DATEMATH_ZONE_CHILD === '1';

if (!CHILD) {
  describe('CG-30.3 time zone driver: the same checks run in three zones', () => {
    it.each(ZONES)('CG-30.3 %s: every zone check passes in a child process with that TZ', (tz) => {
      const r = spawnSync(process.execPath, [require.resolve('jest/bin/jest'), '--ci', '--runInBand', __filename], {
        env: { ...process.env, TZ: tz, DATEMATH_ZONE_CHILD: '1' }, encoding: 'utf8', timeout: 120000,
      });
      expect(`${r.stdout}${r.stderr}`).toContain('Tests:');
      expect(`${r.stdout}${r.stderr}`).not.toMatch(/Tests:.*failed/);
      expect(r.status).toBe(0);
    }, 130000);
  });
} else {
  const tz = process.env.TZ as string;
  describe(`CG-30.3 time zone and DST offsets (local construction) in ${tz}`, () => {
    it('the child really runs in the zone it was given', () => {
      const day = new Date(Date.UTC(2026, 2, 3, 20, 0)).getDate();
      expect(day).toBe(tz === 'Pacific/Auckland' ? 4 : 3);
    });
    it('dateFromParts and partsOf round-trip, 29 Feb 2028 and the last minute of a year', () => {
      for (const iso of ['2028-02-29', '2026-12-31', '2026-01-01', '2026-03-08', '2026-11-01', '2026-09-27', '2026-04-05']) {
        expect(partsOf(dateFromParts(iso, 12, 0))).toEqual({ iso, hour: 12, minute: 0 });
      }
      expect(partsOf(dateFromParts('2026-12-31', 23, 59))).toEqual({ iso: '2026-12-31', hour: 23, minute: 59 });
      expect(partsOf(dateFromParts('2026-01-01', 0, 5))).toEqual({ iso: '2026-01-01', hour: 0, minute: 5 });
      expect(dateFromParts('2026-03-03').getHours()).toBe(12);
    });
    it('isoAddDays crosses every daylight saving change without skipping or repeating a day', () => {
      expect(isoAddDays('2026-03-07', 1)).toBe('2026-03-08');
      expect(isoAddDays('2026-03-08', 1)).toBe('2026-03-09');
      expect(isoAddDays('2026-10-31', 1)).toBe('2026-11-01');
      expect(isoAddDays('2026-11-01', 1)).toBe('2026-11-02');
      expect(isoAddDays('2026-09-26', 1)).toBe('2026-09-27');
      expect(isoAddDays('2026-09-27', 1)).toBe('2026-09-28');
      expect(isoAddDays('2026-04-04', 1)).toBe('2026-04-05');
      expect(isoAddDays('2026-04-05', 1)).toBe('2026-04-06');
    });
    it('formatDate and spokenValue name the local day near midnight', () => {
      expect(formatDate(new Date(2026, 11, 31, 23, 59), 'datetime')).toBe('31 December 2026, 11:59 PM');
      expect(spokenValue(new Date(2026, 0, 1, 0, 1), 'datetime')).toBe('Thursday 1 January 2026, 12:01 AM');
    });
    it("clampDate by 'day' on a daylight saving day lands on that local day", () => {
      const out = clampDate(new Date(2026, 2, 7, 22, 0), new Date(2026, 2, 8, 0, 0), null, 'day');
      expect(partsOf(out).iso).toBe('2026-03-08');
    });
    it('a time that does not exist (spring forward) still lands on the same local day', () => {
      expect(partsOf(dateFromParts('2026-03-08', 2, 30)).iso).toBe('2026-03-08');
      expect(partsOf(dateFromParts('2026-09-27', 2, 30)).iso).toBe('2026-09-27');
    });
  });
}
