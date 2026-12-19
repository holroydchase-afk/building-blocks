// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-PR (queue item 21, Dec 19, coverage floor): native/preset.ts was among the ten lowest-covered source files
// (statements 64%): only a good preset had been passed through the theme. resolvePreset takes a preset as given when it is
// complete and sane, and otherwise gives the standard one, never throwing.
import { resolvePreset, STANDARD_PRESET } from '../preset';
import { BASE_TARGET } from '../tokens';

const good = { name: 'roomy', type: 'easy', minTarget: 48, roomy: true };

describe('COV-PR-1 resolvePreset', () => {
  it('COV-PR-1 the standard preset is the standard type set, the base target and compact, and cannot be changed', () => {
    expect(STANDARD_PRESET).toEqual({ name: 'standard', type: 'standard', minTarget: BASE_TARGET, roomy: false });
    expect(Object.isFrozen(STANDARD_PRESET)).toBe(true);
  });

  it('COV-PR-1 a complete preset comes back with only its four fields', () => {
    expect(resolvePreset({ ...good, extra: 'dropped' })).toEqual(good);
    expect(resolvePreset({ name: 's', type: 'standard', minTarget: 1, roomy: false })).toEqual({ name: 's', type: 'standard', minTarget: 1, roomy: false });
  });

  it('COV-PR-1 roomy is true only when it is exactly true', () => {
    expect(resolvePreset({ ...good, roomy: 'yes' }).roomy).toBe(false);
    expect(resolvePreset({ ...good, roomy: 1 }).roomy).toBe(false);
    expect(resolvePreset({ name: 'n', type: 'easy', minTarget: 48 }).roomy).toBe(false);
  });

  it.each([
    ['undefined', undefined], ['null', null], ['a string', 'easy'], ['a number', 48], ['false', false],
  ])('COV-PR-2 %s gives the standard preset', (_n, p) => {
    expect(resolvePreset(p)).toBe(STANDARD_PRESET);
  });

  it.each([
    ['an unknown type', { ...good, type: 'huge' }],
    ['no type', { name: 'n', minTarget: 48 }],
    ['a target as a string', { ...good, minTarget: '48' }],
    ['a NaN target', { ...good, minTarget: Number.NaN }],
    ['an infinite target', { ...good, minTarget: Number.POSITIVE_INFINITY }],
    ['a zero target', { ...good, minTarget: 0 }],
    ['a negative target', { ...good, minTarget: -44 }],
    ['an empty name', { ...good, name: '' }],
    ['a name that is not a string', { ...good, name: 7 }],
  ])('COV-PR-3 %s gives the standard preset', (_n, p) => {
    expect(resolvePreset(p)).toBe(STANDARD_PRESET);
  });
});
