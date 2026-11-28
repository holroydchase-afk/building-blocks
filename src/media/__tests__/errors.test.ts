// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-83 (docs/product/SPEC-MEDIA-LAYER.md): MediaError carries only a code from the documented list, with a fixed message.
// Written first (red) by qa-tdd, 2026-11-28.
import fs from 'node:fs';
import path from 'node:path';
import { MediaError, type MediaErrorCode } from '../errors';

const CODES: MediaErrorCode[] = [
  'UNREADABLE', 'META_LOCATION', 'META_DATETIME', 'META_CAMERA', 'META_ORIENTATION', 'META_SOFTWARE',
  'META_MAKERNOTE', 'META_XMP', 'META_FACES', 'META_OTHER', 'UNSUPPORTED_POLICY', 'VIDEO_TOO_LONG',
];

describe('CL-83 MediaError', () => {
  it.each(CODES)('CL-83 %s is an Error with that code, the name MediaError and a fixed non-empty message', (code) => {
    const e = new MediaError(code);
    expect(e).toBeInstanceOf(Error);
    expect(e).toBeInstanceOf(MediaError);
    expect(e.code).toBe(code);
    expect(e.name).toBe('MediaError');
    expect(e.message.length).toBeGreaterThan(0);
    expect(new MediaError(code).message).toBe(e.message); // same every time
  });

  it('CL-83 the only own field you can enumerate is code (no uri, caption, name or bytes can ride along)', () => {
    expect(Object.keys(new MediaError('UNREADABLE'))).toEqual(['code']);
    expect(JSON.parse(JSON.stringify(new MediaError('META_LOCATION')))).toEqual({ code: 'META_LOCATION' });
  });

  it('CL-83 a second argument (a message someone passes) is ignored: messages are fixed strings', () => {
    const Loose = MediaError as unknown as new (code: string, message: string) => MediaError;
    const e = new Loose('UNREADABLE', 'file:///private/SECRETNAME.jpg');
    expect(e.message).not.toContain('SECRETNAME');
    expect(String(e)).not.toContain('SECRETNAME');
    expect(e.stack ?? '').not.toContain('SECRETNAME');
  });

  it('CL-83 no message names a file, a path, a uri or a byte value', () => {
    for (const code of CODES) expect({ code, m: new MediaError(code).message }).toEqual({ code, m: expect.not.stringMatching(/file:|https?:|\/|\\|0x[0-9a-f]{2}/i) });
  });

  it('CL-83 the codes are the documented twelve and nothing else is accepted by the type (docs/media/errors.md lists each)', () => {
    const md = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'docs', 'media', 'errors.md'), 'utf8');
    for (const code of CODES) expect({ code, documented: md.includes(code) }).toEqual({ code, documented: true });
    expect(CODES).toHaveLength(12);
  });
});
