// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-42..CL-44 apiError (written first, red, by qa-tdd 2026-11-28). Contract, src/app-kit/apiError.ts:
//   CL-42 class ApiError(code, message = code, detail?) with name 'ApiError', code and detail readonly.
//   CL-43 isApiError(e): an ApiError, or any object with name 'ApiError' and a string code (works across module copies). Never throws.
//   CL-44 isRetryable(e, retryCodes = ['NETWORK','UNKNOWN','54000']): true for a non-ApiError or a code in retryCodes. Never throws.
import { ApiError, isApiError, isRetryable } from '../apiError';

describe('CL-42 ApiError', () => {
  it('CL-42.1 is an Error with name, code, message and detail', () => {
    const e = new ApiError('NOT_FOUND', 'nope', 'Gran');
    expect(e).toBeInstanceOf(Error);
    expect(e).toBeInstanceOf(ApiError);
    expect(e.name).toBe('ApiError');
    expect(e.code).toBe('NOT_FOUND');
    expect(e.message).toBe('nope');
    expect(e.detail).toBe('Gran');
    expect(typeof e.stack).toBe('string');
  });

  it('CL-42.2 message defaults to the code and detail to undefined', () => {
    const e = new ApiError('22023');
    expect(e.message).toBe('22023');
    expect(e.detail).toBeUndefined();
  });

  it('CL-42.3 an empty message string is kept, not replaced by the code', () => {
    expect(new ApiError('X', '').message).toBe('');
  });

  it('CL-42.4 an explicit undefined message still defaults to the code, and detail can be given without a message', () => {
    const e = new ApiError('X', undefined, 'd');
    expect(e.message).toBe('X');
    expect(e.detail).toBe('d');
  });

  it('CL-42.5 code and detail are own values on the instance', () => {
    const e = new ApiError('A', 'm', 'd');
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['code', 'detail']));
    expect(Object.getOwnPropertyDescriptor(e, 'code')?.value).toBe('A');
  });

  it('CL-42.6 a subclass keeps the name ApiError unless it sets its own, and is still recognised', () => {
    class Sub extends ApiError {}
    const e = new Sub('S');
    expect(e).toBeInstanceOf(ApiError);
    expect(isApiError(e)).toBe(true);
  });

  it('CL-42.7 odd codes are stored as given (empty, very long, prototype names)', () => {
    for (const c of ['', 'x'.repeat(100_000), '__proto__', 'constructor']) expect(new ApiError(c).code).toBe(c);
  });
});

describe('CL-43 isApiError', () => {
  it('CL-43.1 true for an instance, false for a plain Error', () => {
    expect(isApiError(new ApiError('A'))).toBe(true);
    expect(isApiError(new Error('A'))).toBe(false);
  });

  it('CL-43.2 accepts a copy from another module instance (name ApiError and string code)', () => {
    const copy = Object.assign(new Error('x'), { name: 'ApiError', code: 'NETWORK' });
    expect(isApiError(copy)).toBe(true);
    expect(isApiError({ name: 'ApiError', code: 'X' })).toBe(true);
  });

  it('CL-43.3 rejects look-alikes: wrong name, missing or non-string code', () => {
    expect(isApiError({ name: 'ApiError' })).toBe(false);
    expect(isApiError({ name: 'ApiError', code: 54000 })).toBe(false);
    expect(isApiError({ name: 'ApiError', code: null })).toBe(false);
    expect(isApiError({ name: 'Other', code: 'X' })).toBe(false);
    expect(isApiError({ code: 'X' })).toBe(false);
    expect(isApiError({ name: 'apierror', code: 'X' })).toBe(false);
  });

  it('CL-43.4 hostile inputs never throw and are false', () => {
    const hostile = new Proxy({}, { get() { throw new Error('boom'); }, has() { throw new Error('boom'); } });
    const getter = { get name(): string { throw new Error('boom'); }, code: 'X' };
    for (const v of [undefined, null, 0, NaN, '', 'ApiError', true, Symbol('s'), () => 1, [], hostile, getter, Object.create(null)]) {
      expect(() => isApiError(v)).not.toThrow();
      expect(isApiError(v)).toBe(false);
    }
  });

  it('CL-43.5 a string or function that merely carries the fields is not an ApiError', () => {
    const fn = Object.assign(() => 1, { code: 'X' });
    expect(isApiError('ApiError')).toBe(false);
    expect(isApiError(fn)).toBe(false);
  });

  it('CL-43.6 a frozen look-alike with the two fields is accepted', () => {
    expect(isApiError(Object.freeze({ name: 'ApiError', code: 'X' }))).toBe(true);
  });
});

describe('CL-44 isRetryable', () => {
  it('CL-44.1 defaults: NETWORK, UNKNOWN and 54000 retry; other codes do not', () => {
    for (const c of ['NETWORK', 'UNKNOWN', '54000']) expect(isRetryable(new ApiError(c))).toBe(true);
    for (const c of ['NOT_FOUND', '22023', 'network', '', '54001']) expect(isRetryable(new ApiError(c))).toBe(false);
  });

  it('CL-44.2 anything that is not an ApiError is retryable (a thrown string, undefined, a TypeError)', () => {
    for (const v of [undefined, null, 'x', 42, new TypeError('fetch failed'), {}, { code: 'X' }]) expect(isRetryable(v)).toBe(true);
  });

  it('CL-44.3 a duck-typed ApiError from another module copy follows the code rule', () => {
    expect(isRetryable({ name: 'ApiError', code: 'NOT_FOUND' })).toBe(false);
    expect(isRetryable({ name: 'ApiError', code: 'NETWORK' })).toBe(true);
  });

  it('CL-44.4 retryCodes replaces the default list rather than adding to it', () => {
    expect(isRetryable(new ApiError('BUSY'), ['BUSY'])).toBe(true);
    expect(isRetryable(new ApiError('NETWORK'), ['BUSY'])).toBe(false);
  });

  it('CL-44.5 an empty retryCodes list retries only non-ApiErrors', () => {
    expect(isRetryable(new ApiError('NETWORK'), [])).toBe(false);
    expect(isRetryable(new Error('x'), [])).toBe(true);
  });

  it('CL-44.6 hostile error objects never throw; a proxy that is not an ApiError is retryable', () => {
    const hostile = new Proxy({}, { get() { throw new Error('boom'); } });
    const getter = { name: 'ApiError', get code(): string { throw new Error('boom'); } };
    expect(() => isRetryable(hostile)).not.toThrow();
    expect(isRetryable(hostile)).toBe(true);
    for (const v of [getter, Object.create(null)]) expect(() => isRetryable(v)).not.toThrow();
  });

  it('CL-44.7 prototype-looking codes are matched as plain strings, not as list properties', () => {
    for (const c of ['length', 'constructor', '__proto__', '0']) expect(isRetryable(new ApiError(c))).toBe(false);
    expect(isRetryable(new ApiError('__proto__'), ['__proto__'])).toBe(true);
  });

  it('CL-44.8 does not change the retryCodes array it is given', () => {
    const codes = ['A'];
    isRetryable(new ApiError('A'), codes);
    expect(codes).toEqual(['A']);
  });
});
