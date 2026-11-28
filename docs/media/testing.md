# testing

## What it is for
Fixture builders for your own tests of a policy variant, exported from `@holroyd/building-blocks/media/testing`. JPEG: `jpeg`, `iosReencode`, `everything`, `segments`, `contains`, `SECRETS` (strings that must never survive cleaning) and the named blocks (`APP0_JFIF`, `APP1_FULL_EXIF`, `APP2_ICC` and so on). Video: `movie` (an iPhone-like or Android-like QuickTime or MP4 with real sample offsets), `box`, `concat`, `topLevel`, `VIDEO_SECRETS`, `SAMSUNG_TRAILER`. Every file is built byte by byte, deterministic, synthetic, and carries no real names or places. The core never imports them.

## Usage
```ts
import { cleanImage } from '@holroyd/building-blocks/media';
import { SECRETS, contains, everything } from '@holroyd/building-blocks/media/testing';

it('keeps no secret', () => {
  const out = cleanImage(everything());
  for (const s of SECRETS) expect(contains(out, s)).toBe(false);
});
```

## Do and don't
- Do search the raw bytes of every output for every `SECRETS` string.
- Do build a variant with `jpeg(...blocks)` for a case of your own.
- Don't use real files in tests: they carry real data and cannot say what they contain.
- Don't import this entry from app code; it is for tests.
