# prepare

## What it is for
`prepareItem` turns one queued item into cleaned bytes and a spec, ready to send: `{ spec, display, thumb }` (the platform `Prepared` shape). An image becomes a cleaned JPEG and a thumbnail. A video becomes its cleaned file as `display` and a poster as `thumb`: a frame about one second in, re-encoded and cleaned, or, when no frame can be made, the `placeholderPoster` you inject, also cleaned and verified. `placeholderPoster` is required: the library ships no bytes of its own. `sizeOf` maps plain byte counts to stored ones for the spec (default identity).

## Usage
```ts
import { prepareItem, type MediaQueueItem } from '@holroyd/building-blocks/media';

const item: MediaQueueItem = { uri, kind: 'video', durationMs: 12_000, width: 1280, height: 720 };
const { spec, display, thumb } = await prepareItem(item, {
  readBytes, manipulator, makePoster,
  placeholderPoster: async () => myPlainPosterJpeg,
  sizeOf: (n) => n + 28,
});
```

## Do and don't
- Do pass `placeholderPoster` (it must be a JPEG; a bad one throws `UNREADABLE` and no video bytes are returned).
- Do treat the spec as JSON-safe: it holds only kind, type, size, byte sizes, duration and `exif_stripped`.
- Don't put a caption, a name or an id in anything you pass on: the function never reads them and never echoes the uri.
- Don't log inside `makePoster` or `readBytes` with the uri; whatever they throw is replaced by `UNREADABLE`.
