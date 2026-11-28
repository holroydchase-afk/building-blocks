// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-8 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// One public entry (src/app-kit/index.ts), a docs page per helper, an MIT SPDX header, and no product words.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as kit from '../index';

const ROOT = join(__dirname, '..', '..', '..');
const NAMES = ['emailSuggest', 'greeting', 'dayPicker', 'dataPrefs', 'lastPicks', 'arrivalLog'] as const;

describe('SH-8 one entry, docs, licence, no product words', () => {
  it.each([
    'suggestEmail', 'DEFAULT_EMAIL_DOMAINS', 'greeting',
    'isoDay', 'isoOf', 'parseIso', 'dayLabel', 'shortDayLabel', 'monthTitle', 'quickDays', 'monthGrid', 'shiftMonth', 'WEEKDAY_INITIALS',
    'createDataPrefs', 'autoplayOn', 'createLastPicks', 'createArrivalLog', 'timingReport',
  ])('SH-8 index exports %s', (name) => {
    expect((kit as Record<string, unknown>)[name]).toBeDefined();
  });
  it.each(NAMES)('SH-8 docs/app-kit/%s.md exists', (n) => {
    expect(existsSync(join(ROOT, 'docs', 'app-kit', `${n}.md`))).toBe(true);
  });
  it.each(NAMES)('SH-8 src/app-kit/%s.ts has the MIT SPDX header', (n) => {
    expect(readFileSync(join(ROOT, 'src', 'app-kit', `${n}.ts`), 'utf8').split('\n')[0]).toBe('// SPDX-License-Identifier: MIT');
  });
  it.each(NAMES)('SH-8 src/app-kit/%s.ts has no product words (hearth, family, photo, grandparent)', (n) => {
    const src = readFileSync(join(ROOT, 'src', 'app-kit', `${n}.ts`), 'utf8');
    expect(src).not.toMatch(/hearth|family|photo|grandparent/i);
  });
});
