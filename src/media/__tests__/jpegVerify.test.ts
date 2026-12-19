// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-JV (queue item 21, Dec 19, coverage floor): media/jpegVerify.ts, the second reader of a cleaned JPEG's tables, was
// among the ten lowest-covered source files (branches 78%) and had no test of its own (only the pipeline ran it). These
// build JPEGs byte by byte and pin that every kept table must be exactly as long as its own fields say.
import { assertTablesExact } from '../jpegVerify';
import { MediaError } from '../errors';

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
/** A marker segment: FF m, 2-byte length (payload + 2), payload. */
const seg = (m: number, payload: number[], lengthDelta = 0) => {
  const len = payload.length + 2 + lengthDelta;
  return [0xff, m, (len >> 8) & 0xff, len & 0xff, ...payload];
};
const dqt8 = () => [0x00, ...Array<number>(64).fill(1)]; // 8-bit table 0: 65 bytes
const dqt16 = () => [0x11, ...Array<number>(128).fill(1)]; // 16-bit table 1: 129 bytes
const dht = (cls = 0x00) => [cls, 2, ...Array<number>(15).fill(0), 0x01, 0x02]; // 16 counts summing to 2, then 2 symbols
const sof = (components = 1) => [8, 0, 16, 0, 16, components, ...Array<number>(components * 3).fill(0x11)];
const sos = (components = 1) => [components, ...Array<number>(components * 2).fill(0), 0, 63, 0];
const scan = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]; // entropy data with a stuffed zero and a restart marker
const jpeg = (...parts: number[][]) => Uint8Array.from([...SOI, ...parts.flat()]);
const good = () => [seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]), seg(0xdb, dqt8()), seg(0xc4, dht()), seg(0xc0, sof()), seg(0xdd, [0, 4]), seg(0xda, sos()), scan, EOI];

const rejects = (b: Uint8Array) => {
  let err: unknown;
  try { assertTablesExact(b); } catch (e) { err = e; }
  expect(err).toBeInstanceOf(MediaError);
  expect((err as MediaError).code).toBe('UNREADABLE');
};

describe('COV-JV-1 well-formed files pass', () => {
  it('COV-JV-1 a baseline file with APP0, DQT, DHT, SOF0, DRI, SOS, scan data and EOI passes', () => {
    expect(() => assertTablesExact(jpeg(...good()))).not.toThrow();
  });
  it('COV-JV-1 two tables in one DQT (8 and 16 bit), a two-table DHT, an even DAC, three components and fill bytes pass', () => {
    const b = jpeg([0xff], seg(0xdb, [...dqt8(), ...dqt16()]), seg(0xc4, [...dht(0x00), ...dht(0x11)]), seg(0xcc, [0x00, 0x10]),
      seg(0xc2, sof(3)), seg(0xda, sos(3)), scan, EOI);
    expect(() => assertTablesExact(b)).not.toThrow();
  });
});

describe('COV-JV-2 a table whose length disagrees with its fields fails closed', () => {
  it.each([
    ['DQT one byte long', seg(0xdb, [...dqt8(), 0])],
    ['DQT with a bad precision', seg(0xdb, [0x20, ...Array<number>(64).fill(1)])],
    ['DQT with a bad table id', seg(0xdb, [0x04, ...Array<number>(64).fill(1)])],
    ['an empty DQT', seg(0xdb, [])],
    ['DHT shorter than its count list', seg(0xc4, [0x00, 1, 2, 3])],
    ['DHT with a bad class', seg(0xc4, dht(0x20))],
    ['DHT one symbol short', seg(0xc4, dht().slice(0, -1))],
    ['an empty DHT', seg(0xc4, [])],
    ['an odd DAC', seg(0xcc, [0x00, 0x10, 0x01])],
    ['a DAC under two bytes', seg(0xcc, [0x00])],
    ['DRI of three bytes', seg(0xdd, [0, 4, 0])],
    ['SOF with no components', seg(0xc0, sof(0))],
    ['SOF shorter than its header', seg(0xc0, [8, 0, 16, 0])],
    ['SOF one component byte short', seg(0xc0, sof(1).slice(0, -1))],
  ])('COV-JV-2 %s', (_name, table) => {
    rejects(jpeg(table, seg(0xda, sos()), scan, EOI));
  });

  it.each([
    ['SOS with no components', seg(0xda, [0])],
    ['SOS with five components', seg(0xda, sos(5))],
    ['an empty SOS', seg(0xda, [])],
    ['SOS one byte long', seg(0xda, [...sos(1), 0])],
  ])('COV-JV-2 %s', (_name, s) => {
    rejects(jpeg(seg(0xdb, dqt8()), s, scan, EOI));
  });
});

describe('COV-JV-3 broken structure fails closed', () => {
  it('COV-JV-3 bytes where a marker should be', () => rejects(jpeg([0x00, 0x01, 0x02, 0x03, 0x04], EOI)));
  it('COV-JV-3 a segment header cut off by the end of the file', () => rejects(jpeg(seg(0xdb, dqt8()), [0xff, 0xdb, 0x00])));
  it('COV-JV-3 a declared length that runs past the end', () => rejects(jpeg(seg(0xdb, dqt8(), 10), EOI)));
  it('COV-JV-3 a declared length under two', () => rejects(jpeg([0xff, 0xe1, 0x00, 0x01, 0x00, 0x00], EOI)));
  it('COV-JV-3 no end-of-image marker', () => rejects(jpeg(seg(0xdb, dqt8()), seg(0xda, sos()), scan)));
  it('COV-JV-3 an empty file after the start marker', () => rejects(jpeg()));
});

describe('COV-JV-4 segments it does not size are only bounds-checked', () => {
  it('COV-JV-4 an APP segment of any length passes when its bounds hold', () => {
    expect(() => assertTablesExact(jpeg(seg(0xe1, Array<number>(300).fill(7)), EOI))).not.toThrow();
  });
});
