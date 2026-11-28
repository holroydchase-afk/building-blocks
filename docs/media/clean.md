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

## Do and don't
- Do run `verifyClean` on anything that will leave the device, even output you just cleaned.
- Do treat a throw as "do not send this".
- Don't write a fallback that sends the original bytes when cleaning throws.
- Don't pass a policy that keeps a group unless the owner and a privacy review agreed: see policy-change.md.
