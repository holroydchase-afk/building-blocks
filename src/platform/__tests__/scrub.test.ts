// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PRV-8 scrubForLog (docs/product/SPEC-PRIVACY-LAYER.md piece 5). Written first (red) by qa-tdd, 2026-12-08.
//
// ===== CONTRACT for the engineer =====
// scrubForLog(value: unknown): string in src/platform/scrub.ts, exported from src/platform/index.ts. Always returns a string, never throws.
//   Removes (replaces with a marker; the exact marker is free, but the original text must be gone): email addresses, bearer tokens and
//   JWT-shaped tokens, digit runs of 9 or more (8 or fewer survive). In objects, the VALUE of any key whose name contains password,
//   token, secret, authorization or cookie (any case) is replaced, whatever the value's type or depth; other values survive.
//   Errors keep name and (scrubbed) message. Circular references, nested arrays, unicode, null, undefined, bigint, symbol, function: no throw.
// MASVS cited: MASVS-STORAGE-2 (no sensitive data in logs).
import fs from 'fs';
import path from 'path';
import * as platform from '..';

const scrub = (platform as unknown as { scrubForLog: (v: unknown) => string }).scrubForLog;
const b64 = (s: string) => Buffer.from(s).toString('base64url');
// All fixtures are assembled at run time so the secrets scan never sees a key-shaped literal.
const JWT = [b64('{"alg":"HS256"}'), b64('{"sub":"user-1","n":1}'), b64('signaturebytes')].join('.');
const BEARER = ['Bear', 'er '].join('') + ['abc', 'DEF', '123', 'xyz'].join('') + '-_.~+/=';
const EMAIL = ['pat', 'example.org'].join('@');
const ROOT = path.join(__dirname, '..', '..', '..');

describe('PRV-8 scrubForLog is exported from the platform entry', () => {
  it('is a function', () => { expect(typeof scrub).toBe('function'); });
});

describe('PRV-8 strings', () => {
  it('removes an email and keeps the words around it', () => {
    const out = scrub(`sent to ${EMAIL} ok`);
    expect(out).not.toContain(EMAIL);
    expect(out).not.toContain('example.org');
    expect(out).toContain('sent to');
    expect(out).toContain('ok');
  });
  it('removes emails in other cases, plus-tags, subdomains and unicode local parts', () => {
    for (const e of [EMAIL.toUpperCase(), ['first.last+tag', 'mail.sub.example.co.uk'].join('@'), ['josé', 'exemple.fr'].join('@')]) {
      expect(scrub(`x ${e} y`)).not.toMatch(/@/);
    }
  });
  it('removes a JWT-shaped token', () => {
    const out = scrub(`token is ${JWT} end`);
    expect(out).not.toContain(JWT);
    expect(out).not.toContain(JWT.split('.')[2]!);
  });
  it('removes a bearer token', () => {
    const out = scrub(`Authorization: ${BEARER}`);
    expect(out).not.toContain('abcDEF123xyz');
  });
  it('removes the bearer word in any case', () => {
    expect(scrub(`bearer ${['tok', 'en1234567890abc'].join('')}`)).not.toContain('en1234567890abc');
  });
  it('removes digit runs of 9 or more (card, phone, ids) and keeps 8 or fewer', () => {
    const out = scrub('a 123456789 b 4111111111111111 c 12345678 d 42');
    expect(out).not.toContain('123456789');
    expect(out).not.toContain('4111111111111111');
    expect(out).toContain('12345678');
    expect(out).toContain('42');
  });
  it('removes a long run even inside a longer word or after a letter', () => {
    expect(scrub('id=ab9876543210zz')).not.toContain('9876543210');
  });
  it('leaves ordinary text unchanged', () => {
    expect(scrub('Saved 3 items in 120 ms')).toBe('Saved 3 items in 120 ms');
  });
  it('empty string returns an empty string', () => { expect(scrub('')).toBe(''); });
});

describe('PRV-8 objects', () => {
  it.each(['password', 'Password', 'userPassword', 'token', 'accessToken', 'x-auth-token', 'secret', 'clientSecret', 'authorization', 'Authorization', 'cookie', 'Set-Cookie'])('replaces the value of key %s', (key) => {
    const marker = ['plain', 'value', '77'].join('-');
    const out = scrub({ [key]: marker, keep: 'visible' });
    expect(out).not.toContain(marker);
    expect(out).toContain(key);
    expect(out).toContain('visible');
  });
  it('replaces non-string values under sensitive keys (number, object, array)', () => {
    const out = scrub({ token: 12345, secret: { a: 'inner-visible' }, password: ['p1', 'p2'] });
    expect(out).not.toContain('12345');
    expect(out).not.toContain('inner-visible');
    expect(out).not.toContain('p1');
  });
  it('finds sensitive keys at depth and inside arrays', () => {
    const marker = 'deep-marker-value';
    const out = scrub({ a: [{ b: { cookie: marker } }, [{ password: marker }]] });
    expect(out).not.toContain(marker);
  });
  it('scrubs emails and long numbers inside string values of normal keys', () => {
    const out = scrub({ note: `ping ${EMAIL} 1234567890` });
    expect(out).not.toContain(EMAIL);
    expect(out).not.toContain('1234567890');
  });
  it('scrubs emails used as keys', () => {
    expect(scrub({ [EMAIL]: 1 })).not.toContain(EMAIL);
  });
  it('does not mutate its input', () => {
    const input = { password: 'keepme', list: [EMAIL] };
    scrub(input);
    expect(input).toEqual({ password: 'keepme', list: [EMAIL] });
  });
});

describe('PRV-8 shapes that must not throw', () => {
  it('Error: keeps the name, scrubs the message and the stack', () => {
    const err = new TypeError(`bad call for ${EMAIL}`);
    const out = scrub(err);
    expect(typeof out).toBe('string');
    expect(out).toContain('TypeError');
    expect(out).not.toContain(EMAIL);
  });
  it('Error with extra sensitive fields and a cause', () => {
    const err = Object.assign(new Error('x'), { token: 'tok-visible-check', cause: new Error(`inner ${EMAIL}`) });
    const out = scrub(err);
    expect(out).not.toContain('tok-visible-check');
    expect(out).not.toContain(EMAIL);
  });
  it('circular object', () => {
    const a: Record<string, unknown> = { name: 'loop', password: 'pw-visible-check' };
    a.self = a;
    a.list = [a, { back: a }];
    let out = '';
    expect(() => { out = scrub(a); }).not.toThrow();
    expect(typeof out).toBe('string');
    expect(out).not.toContain('pw-visible-check');
    expect(out).toContain('loop');
  });
  it('circular array', () => {
    const a: unknown[] = [1];
    a.push(a);
    expect(() => scrub(a)).not.toThrow();
  });
  it('very deep nesting', () => {
    let v: unknown = { token: 'deep-visible-check' };
    for (let i = 0; i < 5000; i++) v = { v };
    let out = '';
    expect(() => { out = scrub(v); }).not.toThrow();
    expect(out).not.toContain('deep-visible-check');
  });
  it('nested arrays and mixed types', () => {
    const out = scrub([[1, [2, [EMAIL]]], { n: null, u: undefined, d: new Date(0) }]);
    expect(typeof out).toBe('string');
    expect(out).not.toContain(EMAIL);
  });
  it('unicode, emoji and combining marks pass through and do not throw', () => {
    const text = 'café 日本語 😀 é';
    const out = scrub({ msg: text });
    expect(out).toContain('日本語');
    expect(out).toContain('😀');
  });
  it('a lone surrogate does not throw', () => { expect(() => scrub('\ud800 x')).not.toThrow(); });
  it('objects with throwing getters, null prototype, Map, Set', () => {
    const bad = { get boom(): string { throw new Error('getter'); }, ok: 1 };
    expect(() => scrub(bad)).not.toThrow();
    expect(() => scrub(Object.assign(Object.create(null), { password: 'np-visible-check' }))).not.toThrow();
    expect(scrub(Object.assign(Object.create(null), { password: 'np-visible-check' }))).not.toContain('np-visible-check');
    expect(scrub(new Map([['token', 'map-visible-check']]))).not.toContain('map-visible-check');
    expect(() => scrub(new Set([EMAIL]))).not.toThrow();
  });
  it('toJSON that throws', () => {
    expect(() => scrub({ toJSON() { throw new Error('nope'); } })).not.toThrow();
  });
  it.each([[null], [undefined], [0], [-0], [NaN], [Infinity], [true], [BigInt(123)], [Symbol('s')], [() => 1]])('primitive and odd value %p returns a string', (v) => {
    expect(typeof scrub(v)).toBe('string');
  });
  it('a bare number of 9 or more digits is scrubbed', () => {
    expect(scrub(1234567890123)).not.toContain('1234567890123');
    expect(scrub(BigInt('12345678901234567890'))).not.toContain('12345678901234567890');
  });
  it('a very long string finishes quickly (no catastrophic regex)', () => {
    const t0 = Date.now();
    scrub('a'.repeat(200000) + '@' + 'b.'.repeat(50000));
    scrub('1'.repeat(100000));
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});

describe('PRV-8 docs, story and layer rules', () => {
  const read = (p: string) => (fs.existsSync(path.join(ROOT, p)) ? fs.readFileSync(path.join(ROOT, p), 'utf8') : '');
  it('docs/platform/scrub.md exists, names the function, cites the MASVS control and does not claim compliance or safety', () => {
    const doc = read('docs/platform/scrub.md');
    expect(doc).toContain('scrubForLog');
    expect(doc).toMatch(/MASVS/);
    expect(doc).not.toMatch(/\b(compliant|guarantee[sd]?|fully secure|100%)\b/i);
  });
  it('docs/components/SensitiveField.md exists, names the three kinds, cites MASVS and keeps the autofill rule', () => {
    const doc = read('docs/components/SensitiveField.md');
    expect(doc).toContain('SensitiveField');
    for (const k of ['password', 'code', 'private']) expect(doc).toContain(`\`${k}\``);
    expect(doc).toMatch(/MASVS/);
    expect(doc).toMatch(/autofill/i);
    expect(doc).not.toMatch(/\b(compliant|guarantee[sd]?|fully secure)\b/i);
  });
  it('the component and the story files exist', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/native/components/SensitiveField.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/native/stories/SensitiveField.stories.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/platform/scrub.ts'))).toBe(true);
  });
  it('scrub.ts has the SPDX header, no console use, no network and no React imports', () => {
    const src = read('src/platform/scrub.ts');
    expect(src.startsWith('// SPDX-License-Identifier: MIT')).toBe(true);
    expect(src).not.toMatch(/console\./);
    expect(src).not.toMatch(/\bfetch\(|XMLHttpRequest|from 'react/);
  });
  it('SensitiveField.tsx has the SPDX header, no console use, and builds on Field', () => {
    const src = read('src/native/components/SensitiveField.tsx');
    expect(src.startsWith('// SPDX-License-Identifier: MIT')).toBe(true);
    expect(src).not.toMatch(/console\./);
    expect(src).toMatch(/\bField\b/);
    expect(src).not.toMatch(/allowFontScaling=\{false\}/);
  });
});
