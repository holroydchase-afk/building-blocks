// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-ME (queue item 21, Dec 19, coverage floor): media/errors.ts was among the ten lowest-covered source files (branches
// 75%): a code outside the list, which only untyped JavaScript can pass, had never been tried.
import { guarded, MediaError } from '../errors';

describe('COV-ME-1 a code outside the list', () => {
  it('COV-ME-1 still gets a fixed message (the unreadable one), never text from the caller', () => {
    const Loose = MediaError as unknown as new (code: string) => MediaError;
    const e = new Loose('file:///private/name.jpg');
    expect(e.message).toBe(new MediaError('UNREADABLE').message);
    expect(e).toBeInstanceOf(MediaError);
    expect(e.name).toBe('MediaError');
  });
});

describe('COV-ME-2 guarded', () => {
  it('COV-ME-2 passes the value through, keeps a MediaError as it is, and turns anything else into UNREADABLE', async () => {
    await expect(guarded(async () => 5)).resolves.toBe(5);
    const own = new MediaError('META_LOCATION');
    await expect(guarded(async () => { throw own; })).rejects.toBe(own);
    const other = await guarded(async () => { throw new Error('file:///secret.heic failed'); }).catch((x: unknown) => x);
    expect(other).toBeInstanceOf(MediaError);
    expect((other as MediaError).code).toBe('UNREADABLE');
    expect((other as MediaError).message).not.toContain('secret');
  });
});
