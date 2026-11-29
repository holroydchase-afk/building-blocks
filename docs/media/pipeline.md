# pipeline

## What it is for
The on-device image and video pipeline. `processImage` decodes through an injected `Manipulator` (which applies the EXIF rotation), re-encodes a fresh JPEG at the policy's size and quality, then makes a thumbnail near 40 000 bytes (never over the 48 000 cap). Every output goes through `cleanImage` and `verifyClean`, so `exif_stripped: true` is a verified claim. `processPoster` does the same thumbnail steps for a video frame. `processVideo` cleans a video with `cleanVideo` after checking its length (`checkVideo`, at most 60 seconds). `buildMediaSpec` makes the spec, with an optional `sizeOf`. `fitLongEdge` and `hasExif` are small helpers.

## Usage
```ts
import { MEDIA_POLICY, buildMediaSpec, processImage } from '@holroyd/building-blocks/media';

const out = await processImage({ uri }, { manipulator, readBytes });
const spec = buildMediaSpec(out, { sizeOf: (n) => n + 28 }); // sizeOf is optional; the default is identity
// out.display.bytes and out.thumb.bytes are clean; nothing else leaves the device
```

## Do and don't
- Do inject `manipulator` and `readBytes`; the core has no Expo import.
- A `Manipulator` may add an optional `release(img)`; the pipeline calls it once on what `load` made, on success and on error, and ignores a failure in it.
- Do expect a `MediaError`: `UNSUPPORTED_POLICY` before any file is read, `UNREADABLE` for a bad decoder size or a thumbnail that cannot get under the cap, `VIDEO_TOO_LONG` for a missing, negative or long video.
- Don't use the output of a step that threw.
- Don't skip verification to save time: it is what makes the spec's claim true.
