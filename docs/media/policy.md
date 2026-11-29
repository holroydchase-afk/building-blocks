# policy

## What it is for
`MEDIA_POLICY` is the one object that says what happens to each group of fields in an image (strip, keep, or extract) and how images are compressed. It is typed, deeply frozen and has a `version`. There is no setter, no environment switch, no storage lookup and no network call, so nothing outside the code that shipped can turn location back on.

Default rules: location, camera (serial numbers fingerprint one device), orientation (baked into the pixels), software, makernote, xmp, faces and other are stripped; datetime is `extract` (read by `captureDate`, removed from the file); icc is kept. Compression: JPEG, long edge 2048, quality 0.82, thumbnail target 40 000 bytes, hard cap 48 000.

## Usage
```ts
import { MEDIA_POLICY, cleanImage, processImage } from '@holroyd/building-blocks/media';

MEDIA_POLICY.version; // 1
MEDIA_POLICY.fields.location; // 'strip'

// The default is used when you pass nothing. An app that ships its own frozen object at build time passes it in:
const mine = Object.freeze({ ...MEDIA_POLICY, fields: Object.freeze({ ...MEDIA_POLICY.fields, icc: 'strip' as const }) });
const bytes = cleanImage(input, mine);
```

## Privacy note
The policy decides what stays on the device: everything it does not keep is removed before bytes leave. Every function that takes a policy fails closed: unreadable input, a group that survived cleaning and an unsupported setting (compression off, a format other than JPEG) all throw a `MediaError` and nothing is returned. Writing to the frozen object throws in strict mode; a caller compiled in sloppy mode sees the write silently ignored, and the value does not change either way.

## Do and don't
- Do pass a policy only from code that shipped with the app (a test, or a frozen object built at build time).
- Do bump `version` and get a privacy review for any rule change: see policy-change.md.
- Don't read a policy from storage, a server, a flag or the environment. Don't build a setter around it.
- Don't set `compression.enabled` to false: it is refused with `UNSUPPORTED_POLICY`.

The pipeline checks the policy at runtime before reading any file (PS-R7): deeply frozen, a positive integer `version`, a known rule for every group, finite positive sizes and a quality up to 1. Location, camera, makernote and faces can never be `keep`; the cleaner and verifier refuse them too. There is no opt-in.
