// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-2 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/app-kit/greeting.ts: greeting(now: Date, name: string | null, words?: { morning?: string; afternoon?: string; evening?: string }): string
//   Default English "Good morning|afternoon|evening", then ", name" when the trimmed name is non-empty.
//   (The spec says words are "{ morning, afternoon, evening, template }-style"; only the three parts are pinned here.)
import { greeting } from '../greeting';

const at = (h: number, m = 0) => new Date(2026, 10, 28, h, m);

describe('SH-2 greeting', () => {
  it.each([
    [0, 0, 'Good morning'], [5, 30, 'Good morning'], [11, 59, 'Good morning'],
    [12, 0, 'Good afternoon'], [16, 59, 'Good afternoon'],
    [17, 0, 'Good evening'], [23, 59, 'Good evening'],
  ])('SH-2 %i:%i says %s, then the name', (h, m, words) => {
    expect(greeting(at(h, m), 'Gammy')).toBe(`${words}, Gammy`);
    expect(greeting(at(h, m), null)).toBe(words);
  });
  it('SH-2 a blank or missing name gives the greeting alone; the name is trimmed', () => {
    expect(greeting(at(9), '  ')).toBe('Good morning');
    expect(greeting(at(9), '')).toBe('Good morning');
    expect(greeting(at(13), '  Pawpaw ')).toBe('Good afternoon, Pawpaw');
  });
  it('SH-2 words override the default text (other languages or tones)', () => {
    const w = { morning: 'Buenos días', afternoon: 'Buenas tardes', evening: 'Buenas noches' };
    expect(greeting(at(9), 'Ana', w)).toBe('Buenos días, Ana');
    expect(greeting(at(13), null, w)).toBe('Buenas tardes');
    expect(greeting(at(20), 'Ana', w)).toBe('Buenas noches, Ana');
  });
  it('SH-2 a partial words object keeps the English for the parts not given', () => {
    expect(greeting(at(9), null, { morning: 'Rise and shine' })).toBe('Rise and shine');
    expect(greeting(at(20), null, { morning: 'Rise and shine' })).toBe('Good evening');
  });
});
