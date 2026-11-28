// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-1..SH-8 post-build red tests (BUG-1, BUG-2) by qa-tdd, 2026-11-28: boundaries, privacy, throwing stores.
import { timingReport } from '../arrivalLog';

const iso = (ms: number): string => new Date(ms).toISOString();

describe('SH-7 timingReport bugs', () => {
  const opts = { title: 'T' };
  it('BUG-1 SH-7 a non-finite arrival time is not counted (no NaN in the report)', () => {
    const r = timingReport(
      [{ id: 'a', arrived_at: Number.NaN }, { id: 'b', arrived_at: Number.POSITIVE_INFINITY }, { id: 'c', arrived_at: 4000 }],
      ['a', 'b', 'c'].map((id) => ({ id, published_at: iso(0) })), opts);
    expect(r.text).not.toMatch(/NaN|Infinity/);
    expect(r.count).toBe(1);
    expect(r.p50s).toBe(4);
  });
  it('BUG-2 SH-7 minSamples 0 with no samples never reports yes', () => {
    const r = timingReport([], [], { ...opts, minSamples: 0 });
    expect(r.count).toBe(0);
    expect(r.text).not.toMatch(/goal: yes/);
  });
});
