// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// AX-6 (SPEC-SYSTEM-ACCESSIBILITY-2): the accessibility map no longer says Gap for the items this spec closes, and holds the
// "phone setting to kit behavior" table and the Android notes. Written first (red) by qa-tdd, 2026-12-03.
import { readRoot } from './parityHelpers';

const MAP = readRoot('docs', 'design', 'ACCESSIBILITY-MAP.md');
const rows = MAP.split('\n').filter((l) => l.startsWith('|'));
const gapRows = rows.filter((r) => /\|\s*Gap\b/.test(r));

describe('AX-6 the map doc', () => {
  it('AX-6 no row about text size, contrast, Bold Text, Reduce Transparency, toast timing or Reduce Motion still says Gap', () => {
    const closed = /Enlarge text|Contrast 4\.5|Bold Text|Reduce Transparency|time-boxed|Reduce Motion/i;
    expect(gapRows.filter((r) => closed.test(r))).toEqual([]);
  });
  it('AX-6 the Findings section no longer says labels stop at 150 percent or LABEL_SCALE_CAP is 1.5', () => {
    expect(MAP).not.toMatch(/LABEL_SCALE_CAP`? is 1\.5|stop scaling at 150 percent/);
  });
  it('AX-6 has a "phone setting to kit behavior" table naming all seven settings', () => {
    expect(MAP).toMatch(/phone setting to kit behavior/i);
    for (const s of ['Reduce Motion', 'Increase Contrast', 'Bold Text', 'Reduce Transparency', 'text size', 'screen reader', 'Smart Invert']) expect(MAP).toMatch(new RegExp(s, 'i'));
    expect(MAP).toMatch(/grayscale/i);
  });
  it('AX-6 has Android notes: TalkBack, font scale, high text contrast and animator duration scale', () => {
    expect(MAP).toMatch(/Android/);
    for (const s of ['TalkBack', 'font scale', 'high text contrast', 'animator duration scale']) expect(MAP).toMatch(new RegExp(s, 'i'));
  });
  it('AX-6 STANDARDS.md section 8 no longer says "Gap to check" for text scaling and states the cap is 2', () => {
    const std = readRoot('docs', 'design', 'STANDARDS.md');
    const row = std.split('\n').find((l) => /Text scales/.test(l)) ?? '';
    expect(row).not.toMatch(/Gap to check/);
    expect(row).toMatch(/\b2\b|200 percent/);
  });
});
