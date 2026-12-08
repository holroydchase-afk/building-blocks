# pick

## What it is for
Two pickers over expo-image-picker, with a limit the caller chooses (no default).
- `pickSome({ limit, videos? })`: a few items, no EXIF. Returns `{ items: PickedItem[] }`, `{ denied: true }` when access is refused, or `{ items: [] }` on cancel. Each item is `{ uri, kind: 'image' | 'video', width, height, durationMs }`. Videos are offered only with `videos: true`.
- `pickMany({ limit, videos?, imagesOnly? })`: a batch with EXIF kept in memory so the capture date can be read. Returns `{ assets: PickedAsset[] }`, or `{ denied: true }`. An item with no usable EXIF date takes the media library's creation time, and the library says whether it is a screenshot (iOS subtype or an Android "Screenshots" album); only the number and a true/false are kept.
- `pickedDurationMs(d, os?)`: the picker gives milliseconds on phones and seconds on the web; the web says 0 when it cannot read the file. Unknown is `null`, which `checkVideo` refuses.

## Usage
```ts
import { pickMany } from '@holroyd/building-blocks/media/expo';

const r = await pickMany({ limit: 100, videos: false, imagesOnly: true });
if ('assets' in r) r.assets.forEach((a) => a.exif /* in memory only: keep the date, drop the rest */);
```

## Do and don't
- Do keep EXIF in memory only; the pipeline re-encodes and refuses any output that still has it.
- Do expect `{ denied: true }`: iOS "selected items" counts as allowed.
- Don't expect a second permission prompt: the library lookup reads only with access the picker already got, and any failure leaves the date null.
- With `videos` on (and not `imagesOnly`), iPhone re-encodes videos to 720p H.264; Android hands over the camera's file.
