// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A second, separate reader of a cleaned JPEG's image tables (PS-R3). The cleaner (clean.ts) copies tables it has
// checked; this walks the OUTPUT bytes again with its own loop and its own length arithmetic, shares nothing with the
// cleaner's parser, and fails closed with UNREADABLE if any kept table or header is not exactly as long as its own
// fields say. A mistake in one reader then has to be the same mistake in the other to get bytes through.
import { MediaError } from './errors';

const bad = (): never => { throw new MediaError('UNREADABLE'); };

/** Declared payload size of a table whose layout is fixed by its first bytes, or -1 if it cannot be sized. */
function declaredSize(marker: number, q: Uint8Array): number {
  if (marker === 0xdd) return 2;
  if (marker === 0xdb) {
    let total = 0;
    while (total < q.length) {
      const head = q[total]!;
      if (head >> 4 > 1 || (head & 15) > 3) return -1;
      total += (head >> 4) === 0 ? 65 : 129;
    }
    return total === 0 ? -1 : total;
  }
  if (marker === 0xc4) {
    let total = 0;
    while (total < q.length) {
      const head = q[total]!;
      if (head >> 4 > 1 || (head & 15) > 3 || total + 17 > q.length) return -1;
      let symbols = 0;
      for (const c of q.subarray(total + 1, total + 17)) symbols += c;
      total += 17 + symbols;
    }
    return total === 0 ? -1 : total;
  }
  if (marker === 0xcc) return q.length >= 2 && q.length % 2 === 0 ? q.length : -1;
  if (marker === 0xda) return q.length < 1 || q[0]! < 1 || q[0]! > 4 ? -1 : 1 + q[0]! * 2 + 3;
  // SOFn: precision(1) height(2) width(2) components(1), then 3 bytes a component.
  return q.length < 6 || q[5]! < 1 ? -1 : 6 + q[5]! * 3;
}

const TABLE_MARKERS = new Set([0xdb, 0xc4, 0xcc, 0xdd, 0xda, 0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

/** Throws UNREADABLE if any DQT, DHT, DAC, DRI, SOFn or SOS in `b` is longer or shorter than its own fields declare. */
export function assertTablesExact(b: Uint8Array): void {
  let at = 2;
  while (at + 1 < b.length) {
    if (b[at] !== 0xff) return bad();
    const m = b[at + 1]!;
    if (m === 0xff) { at += 1; continue; }
    if (m === 0xd9) return;
    if (at + 4 > b.length) return bad();
    const end = at + 2 + ((b[at + 2]! << 8) | b[at + 3]!);
    if (end > b.length || end < at + 4) return bad();
    if (TABLE_MARKERS.has(m) && declaredSize(m, b.subarray(at + 4, end)) !== end - at - 4) return bad();
    at = end;
    if (m !== 0xda) continue;
    // entropy-coded data: up to the next marker that is not a stuffed zero or a restart
    while (at + 1 < b.length && !(b[at] === 0xff && b[at + 1] !== 0 && b[at + 1] !== 0xff && !(b[at + 1]! >= 0xd0 && b[at + 1]! <= 0xd7))) at++;
  }
  return bad();
}
