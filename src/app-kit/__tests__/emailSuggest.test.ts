// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-1 (docs/product/SPEC-SMALL-HELPERS.md). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/app-kit/emailSuggest.ts: suggestEmail(typed: string, domains = DEFAULT_EMAIL_DOMAINS): string | null;
//   DEFAULT_EMAIL_DOMAINS: readonly string[] (the 17 domains). Behaviour ported from Hearth's ui/emailSuggest.ts.
import { DEFAULT_EMAIL_DOMAINS, suggestEmail } from '../emailSuggest';

describe('SH-1 suggestEmail', () => {
  it('SH-1 exports the full default list of 17 domains', () => {
    expect(DEFAULT_EMAIL_DOMAINS).toHaveLength(17);
    expect(DEFAULT_EMAIL_DOMAINS).toEqual(expect.arrayContaining([
      'gmail.com', 'yahoo.com', 'aol.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'me.com', 'live.com', 'msn.com',
      'frontier.com', 'frontiernet.net', 'att.net', 'comcast.net', 'sbcglobal.net', 'bellsouth.net', 'suddenlink.net', 'windstream.net',
    ]));
  });
  it('SH-1 fixes a one-letter slip and keeps the part before the @', () => {
    expect(suggestEmail('june@gmial.com')).toBe('june@gmail.com');
    expect(suggestEmail('june@yahho.com')).toBe('june@yahoo.com');
  });
  it('SH-1 a transposition counts as one edit', () => {
    expect(suggestEmail('june@gmial.com')).toBe('june@gmail.com');
    expect(suggestEmail('a@hotmial.com')).toBe('a@hotmail.com');
  });
  it('SH-1 lowercases and trims what was typed', () => {
    expect(suggestEmail('  June@GMIAL.com  ')).toBe('june@gmail.com');
  });
  it('SH-1 never suggests for a known domain (even in capitals)', () => {
    expect(suggestEmail('june@gmail.com')).toBeNull();
    expect(suggestEmail('june@GMAIL.COM')).toBeNull();
    expect(suggestEmail('june@att.net')).toBeNull();
  });
  it('SH-1 no suggestion without an @, or with nothing before it', () => {
    expect(suggestEmail('junegmail.com')).toBeNull();
    expect(suggestEmail('@gmial.com')).toBeNull();
    expect(suggestEmail('')).toBeNull();
  });
  it('SH-1 a domain under 4 characters gets no suggestion', () => {
    expect(suggestEmail('june@gm')).toBeNull();
    expect(suggestEmail('june@')).toBeNull();
  });
  it('SH-1 more than 2 edits away gets no suggestion', () => {
    expect(suggestEmail('june@example.org')).toBeNull();
    expect(suggestEmail('june@gxxxl.com')).toBeNull();
  });
  it('SH-1 uses the last @ when several are typed', () => {
    expect(suggestEmail('a@b@gmial.com')).toBe('a@b@gmail.com');
  });
  it('SH-1 the domain list is an option: a custom list replaces the default', () => {
    expect(suggestEmail('june@exampel.org', ['example.org'])).toBe('june@example.org');
    expect(suggestEmail('june@gmial.com', ['example.org'])).toBeNull();
    expect(suggestEmail('june@example.org', ['example.org'])).toBeNull();
    expect(suggestEmail('june@gmial.com', [])).toBeNull();
  });
});
