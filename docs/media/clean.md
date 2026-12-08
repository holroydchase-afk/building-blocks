# clean

## What it is for
`cleanImage` copies a JPEG segment by segment and keeps only the structure (frame, tables, scans, plain JFIF) and any metadata segment whose every field group the policy keeps; by default that is only the ICC colour profile. Unknown segments are dropped and anything after the end marker (secondary images, vendor trailers) is cut off. `verifyClean` parses the result again and throws `META_<GROUP>` if a group the policy does not keep is still there. Pure TypeScript: it runs in Expo Go, on Android and on the web.

## Usage
```ts
import { cleanImage, verifyClean } from '@holroyd/building-blocks/media';

const clean = cleanImage(bytes); // MEDIA_POLICY by default
verifyClean(clean); // throws MediaError('META_LOCATION') and so on if anything private is left
```

## Privacy note
GPS, date, camera make, model and serial numbers, makernotes (including a content id), XMP, IPTC, comments and unknown application segments do not leave the function. Both functions fail closed: a truncated, empty, wrong-type file, a file with no image data (start and end markers only) or a corrupted length throws `MediaError('UNREADABLE')` and returns nothing. Hostile sizes (a 4 GB declared segment, 100 000 segments) are refused or cleaned in bounded time. Error messages never carry bytes or field values.

## What a kept segment must be
An ICC profile is kept only as one whole chunk: a header of at least 128 bytes whose size field equals its length and whose `acsp` signature sits at offset 36; anything else with the ICC label is dropped (PS-R1). JFIF is kept only in its canonical 14 bytes (PS-R2). DQT, DHT, DAC, DRI, SOFn and SOS are kept only if their length is exactly what their own fields declare; `verifyClean` checks this with a second, separate reader of the output, so one parsing mistake cannot get bytes through (PS-R3). An Exif block that chains through more than 64 IFDs, or has no field at all, counts as `other` and is dropped (PS-R11). The cleaner and verifier refuse a policy that keeps location, camera, makernote or faces with `UNSUPPORTED_POLICY` (PS-R7).

## Accepted risks
- PS-R10 (accepted, no code): the entropy-coded scan data, the bytes inside a valid ICC profile's tag table, a codec configuration box (`avcC`, `esds` and so on) and the reserved fields of fixed headers (`mvhd`, `tkhd`) are copied as they are. Each could in theory hold a few bytes that are not image data. Removing them means re-encoding, which this layer does not do; the pipeline re-encodes every image through the device encoder first, and a video is bounded by `MAX_VIDEO_BYTES`. Revisit if a real-world leak through one of them is shown.

## Do and don't
- Do run `verifyClean` on anything that will leave the device, even output you just cleaned.
- Do treat a throw as "do not send this".
- Don't write a fallback that sends the original bytes when cleaning throws.
- Don't pass a policy that keeps a group unless the owner and a privacy review agreed: see policy-change.md.
