// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// WEB-ENTRY-1..3: the web twins of the secure session store and the upload store have their own package entries, so an
// app's `.web` file can use their web-only parts (indexedDbKeyStore, the web store) with the right types. The root
// platform entry is typed as the phone build.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'package.json'), 'utf8')) as { exports: Record<string, { types: string; default: string }> };

describe('WEB-ENTRY web twins have their own entries', () => {
  it('WEB-ENTRY-1 ./platform/secure-session.web points at the web file', () => {
    expect(pkg.exports['./platform/secure-session.web']).toEqual({ types: './src/platform/secureSession.web.ts', default: './src/platform/secureSession.web.ts' });
  });
  it('WEB-ENTRY-2 ./platform/upload-store.web points at the web file', () => {
    expect(pkg.exports['./platform/upload-store.web']).toEqual({ types: './src/platform/uploadStore.web.ts', default: './src/platform/uploadStore.web.ts' });
  });
  it('WEB-ENTRY-3 the web files export the web-only parts', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const s = require('../secureSession.web') as Record<string, unknown>;
    expect(typeof s.indexedDbKeyStore).toBe('function');
    expect(typeof s.createSecureSessionStorage).toBe('function');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const u = require('../uploadStore.web') as Record<string, unknown>;
    expect(typeof u.createUploadStore).toBe('function');
    expect(typeof u.indexedDbUploadDb).toBe('function');
  });
});
