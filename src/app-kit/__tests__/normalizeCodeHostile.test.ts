// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { normalizeCode } from '../randomCode';

describe('CL-45 normalizeCode hostile input (QA-R1)', () => {
  it('does not turn non-ASCII letters into code letters (long s, sharp s)', () => {
    expect(normalizeCode('ſ')).toBe('');
    expect(normalizeCode('ß')).toBe('');
  });
});
