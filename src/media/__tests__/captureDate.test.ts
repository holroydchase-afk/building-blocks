// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-92 (docs/product/SPEC-MEDIA-LAYER.md): the capture date is read on the phone; only an ISO instant and a day key leave
// the function. EXIF date with offset, without offset (injected zone), creation-time fallback, a date more than a day ahead
// skipped, invalid strings give null. Ported from the seed's captureDate and captureFuture tests, then extended with
// boundaries. The phone is in Eastern time (passed explicitly: Jest sandboxes process.env.TZ). Written first (red) by qa-tdd, 2026-11-28.
import { FUTURE_SLACK_MS, captureInfo, phoneTimeZone, takenAtFromAsset } from '../captureDate';

const GPS = { GPSLatitude: 0.5123, GPSLongitude: -0.4567, GPSLatitudeRef: 'N', GPSLongitudeRef: 'W' };
const MAKER = { Make: 'Apple', Model: 'iPhone 15', LensModel: 'iPhone 15 back camera' };
const NY = { timeZone: 'America/New_York' };

describe('CL-92 takenAtFromAsset: EXIF date, offset, fallback, none', () => {
  it('CL-92 DateTimeOriginal + OffsetTimeOriginal gives the exact instant (11:15 pm EDT = 03:15 UTC next day)', () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 23:15:00', OffsetTimeOriginal: '-04:00', ...GPS } }, NY)).toBe('2024-07-05T03:15:00.000Z');
  });

  it('CL-92 an image taken abroad keeps its own offset, whatever zone the phone is in now', () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 08:00:00', OffsetTimeOriginal: '+09:00' } }, NY)).toBe('2024-07-03T23:00:00.000Z');
  });

  it("CL-92 no offset: the date is read as the phone's local time (injected zone)", () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 23:15:00' } }, NY)).toBe('2024-07-05T03:15:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 23:15:00' } }, { timeZone: 'America/Los_Angeles' })).toBe('2024-07-05T06:15:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 23:15:00' } }, { timeZone: 'UTC' })).toBe('2024-07-04T23:15:00.000Z');
  });

  it('CL-92 the iOS shape: the date sits under {Exif}', () => {
    expect(takenAtFromAsset({ exif: { '{Exif}': { DateTimeOriginal: '2024:12:25 09:30:00', OffsetTimeOriginal: '-05:00' }, '{GPS}': { Latitude: 35.2 } } }, NY)).toBe('2024-12-25T14:30:00.000Z');
  });

  it('CL-92 no EXIF date: falls back to the creation time', () => {
    const t = Date.UTC(2023, 4, 1, 16, 0, 0);
    expect(takenAtFromAsset({ exif: { ...MAKER }, creationTime: t }, NY)).toBe('2023-05-01T16:00:00.000Z');
    expect(takenAtFromAsset({ exif: null, creationTime: t }, NY)).toBe('2023-05-01T16:00:00.000Z');
  });

  it('CL-92 the edit date (DateTime) is not the capture date: falls back to creation time', () => {
    const t = Date.UTC(2022, 0, 2, 12, 0, 0);
    expect(takenAtFromAsset({ exif: { DateTime: '2026:10:17 03:00:00' }, creationTime: t }, NY)).toBe('2022-01-02T12:00:00.000Z');
  });

  it('CL-92 a zeroed or malformed EXIF date is ignored (invalid strings give null)', () => {
    const t = Date.UTC(2021, 6, 1, 12, 0, 0);
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '0000:00:00 00:00:00' }, creationTime: t }, NY)).toBe('2021-07-01T12:00:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: 'yesterday' }, creationTime: t }, NY)).toBe('2021-07-01T12:00:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:13:40 25:61:00' } }, NY)).toBeNull();
  });

  it('CL-92 none: no EXIF date and no creation time gives null', () => {
    expect(takenAtFromAsset({}, NY)).toBeNull();
    expect(takenAtFromAsset({ exif: { ...GPS, ...MAKER }, creationTime: null }, NY)).toBeNull();
    expect(takenAtFromAsset({ exif: {}, creationTime: 0 }, NY)).toBeNull();
  });

  it('CL-92 privacy: only an ISO instant and a day key leave the function, never GPS or maker data', () => {
    const r = takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 23:15:00', OffsetTimeOriginal: '-04:00', ...GPS, ...MAKER } }, NY);
    expect(r).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    const info = captureInfo({ exif: { DateTimeOriginal: '2024:07:04 23:15:00', OffsetTimeOriginal: '-04:00', ...GPS, ...MAKER } }, NY)!;
    expect(Object.keys(info).sort()).toEqual(['dayKey', 'takenAt']);
    expect(JSON.stringify(info)).not.toMatch(/GPS|Apple|iPhone|0\.5123|Lens/);
  });
});

describe('CL-92 captureInfo: the day it was taken', () => {
  it("CL-92 the day is the image's own local day when its offset is known, else the phone's day", () => {
    expect(captureInfo({ exif: { DateTimeOriginal: '2024:07:04 23:15:00', OffsetTimeOriginal: '-04:00' } }, NY)).toEqual({ takenAt: '2024-07-05T03:15:00.000Z', dayKey: '2024-07-04' });
    expect(captureInfo({ exif: { DateTimeOriginal: '2024:07:04 08:00:00', OffsetTimeOriginal: '+09:00' } }, NY)).toEqual({ takenAt: '2024-07-03T23:00:00.000Z', dayKey: '2024-07-04' });
    expect(captureInfo({ exif: { DateTimeOriginal: '2024:07:04 23:15:00' } }, { timeZone: 'Asia/Tokyo' })!.dayKey).toBe('2024-07-04');
  });

  it("CL-92 the creation-time fallback gives the day in the phone's zone (the other side of the time zone)", () => {
    const t = Date.UTC(2024, 6, 5, 3, 15, 0); // 03:15 UTC
    expect(captureInfo({ creationTime: t }, NY)).toEqual({ takenAt: '2024-07-05T03:15:00.000Z', dayKey: '2024-07-04' });
    expect(captureInfo({ creationTime: t }, { timeZone: 'Asia/Tokyo' })).toEqual({ takenAt: '2024-07-05T03:15:00.000Z', dayKey: '2024-07-05' });
  });
});

describe('CL-92 boundaries', () => {
  it('CL-92 first and last second of a day, a leap day, and a year end', () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:01:01 00:00:00', OffsetTimeOriginal: '+00:00' } }, NY)).toBe('2024-01-01T00:00:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:12:31 23:59:59', OffsetTimeOriginal: '+00:00' } }, NY)).toBe('2024-12-31T23:59:59.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:02:29 12:00:00', OffsetTimeOriginal: '+00:00' } }, NY)).toBe('2024-02-29T12:00:00.000Z');
    expect(captureInfo({ exif: { DateTimeOriginal: '2024:12:31 23:59:59', OffsetTimeOriginal: '-05:00' } }, NY)).toEqual({ takenAt: '2025-01-01T04:59:59.000Z', dayKey: '2024-12-31' });
  });

  it('CL-92 impossible dates are not dates: 29 Feb in a common year, 31 April, hour 24, minute 60, month 0, day 0, year 1899', () => {
    for (const d of ['2023:02:29 10:00:00', '2024:04:31 10:00:00', '2024:05:05 24:00:00', '2024:05:05 10:60:00', '2024:00:05 10:00:00', '2024:05:00 10:00:00', '1899:12:31 10:00:00']) {
      expect({ d, r: takenAtFromAsset({ exif: { DateTimeOriginal: d } }, NY) }).toEqual({ d, r: null });
    }
  });

  it('CL-92 the ISO form with a T and trailing text is read; blank, non-string and wrongly-typed values are ignored', () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04T23:15:00', OffsetTimeOriginal: '-04:00' } }, NY)).toBe('2024-07-05T03:15:00.000Z');
    for (const v of ['', '   ', 20240704231500, null, undefined, {}, []]) expect({ v, r: takenAtFromAsset({ exif: { DateTimeOriginal: v } }, NY) }).toEqual({ v, r: null });
  });

  it('CL-92 offsets: +14:00 is the largest accepted; +14:01, +15:00 and nonsense fall back to the zone; no colon is read', () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 12:00:00', OffsetTimeOriginal: '+14:00' } }, NY)).toBe('2024-07-03T22:00:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 12:00:00', OffsetTimeOriginal: '+0530' } }, NY)).toBe('2024-07-04T06:30:00.000Z');
    for (const off of ['+14:01', '+15:00', 'EDT', '', '-99:99']) {
      expect({ off, r: takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 12:00:00', OffsetTimeOriginal: off } }, NY) }).toEqual({ off, r: '2024-07-04T16:00:00.000Z' });
    }
  });

  it('CL-92 creation times that are not usable (zero, negative, NaN, Infinity, a string) give null', () => {
    for (const ct of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '1700000000000', null, undefined]) {
      expect({ ct, r: takenAtFromAsset({ creationTime: ct as number | null | undefined }, NY) }).toEqual({ ct, r: null });
    }
    expect(takenAtFromAsset({ creationTime: 1 }, NY)).toBe('1970-01-01T00:00:00.001Z');
  });

  it('CL-92 a wall time that does not exist (the spring clock change) or happens twice (autumn) still gives a valid instant near it, never throws', () => {
    const skipped = takenAtFromAsset({ exif: { DateTimeOriginal: '2024:03:10 02:30:00' } }, NY)!;
    const twice = takenAtFromAsset({ exif: { DateTimeOriginal: '2024:11:03 01:30:00' } }, NY)!;
    expect(Date.parse(skipped)).toBeGreaterThanOrEqual(Date.UTC(2024, 2, 10, 6, 0));
    expect(Date.parse(skipped)).toBeLessThanOrEqual(Date.UTC(2024, 2, 10, 8, 0));
    expect(Date.parse(twice)).toBeGreaterThanOrEqual(Date.UTC(2024, 10, 3, 5, 0));
    expect(Date.parse(twice)).toBeLessThanOrEqual(Date.UTC(2024, 10, 3, 7, 0));
  });

  it('CL-92 an unknown zone name does not throw; the default zone is a real zone name', () => {
    expect(() => takenAtFromAsset({ exif: { DateTimeOriginal: '2024:07:04 12:00:00' } }, { timeZone: 'Mars/Olympus' })).not.toThrow();
    expect(typeof phoneTimeZone()).toBe('string');
    expect(phoneTimeZone().length).toBeGreaterThan(0);
  });
});

describe('CL-92 future dates are ignored on the phone', () => {
  const NOW = Date.UTC(2026, 9, 17, 16, 0, 0);
  beforeEach(() => { jest.useFakeTimers({ now: NOW }); });
  afterEach(() => { jest.useRealTimers(); });

  it('CL-92 an EXIF date a week ahead is ignored: falls back to the creation time', () => {
    const created = Date.UTC(2026, 9, 1, 15, 0, 0);
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2026:10:24 10:00:00', OffsetTimeOriginal: '-04:00' }, creationTime: created }, NY)).toBe('2026-10-01T15:00:00.000Z');
  });

  it('CL-92 a future EXIF date and a future creation time: no date at all', () => {
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2027:03:01 10:00:00' }, creationTime: Date.UTC(2027, 2, 1) }, NY)).toBeNull();
    expect(captureInfo({ exif: { DateTimeOriginal: '2027:03:01 10:00:00' } }, NY)).toBeNull();
  });

  it('CL-92 up to 1 day ahead is kept; 24 h and 1 minute is not (the slack is exported and is one day)', () => {
    expect(FUTURE_SLACK_MS).toBe(24 * 60 * 60 * 1000);
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2026:10:18 09:00:00', OffsetTimeOriginal: '+09:00' } }, NY)).toBe('2026-10-18T00:00:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2026:10:18 12:00:00', OffsetTimeOriginal: '-04:00' } }, NY)).toBe('2026-10-18T16:00:00.000Z');
    expect(takenAtFromAsset({ exif: { DateTimeOriginal: '2026:10:18 12:01:00', OffsetTimeOriginal: '-04:00' } }, NY)).toBeNull();
    expect(takenAtFromAsset({ creationTime: NOW + FUTURE_SLACK_MS }, NY)).not.toBeNull();
    expect(takenAtFromAsset({ creationTime: NOW + FUTURE_SLACK_MS + 1 }, NY)).toBeNull();
  });
});
