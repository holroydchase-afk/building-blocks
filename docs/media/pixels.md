# pixels

## What it is for
Plain arithmetic on a small grayscale picture, on the device: a 64-bit difference hash to find near-duplicates (`dHash64`, `hamming`, `nearDuplicateGroups`), a sharpness score (`sharpness`) and brightness (`meanLuma`, `isDark`). No trained model, no network, nothing stored or sent. `grayFromJpeg` decodes a small JPEG preview into grayscale in pure TypeScript with `jpeg-js` (the one place it is used); it refuses anything over 2 MP or 64 MB decoded, or not a JPEG, with `MediaError('UNREADABLE')`.

## Usage
```ts
import { dHash64, grayFromJpeg, nearDuplicateGroups, sharpness } from '@holroyd/building-blocks/media';

const items = previews.map((bytes) => {
  const g = grayFromJpeg(bytes);
  return { hash: dHash64(g), sharpness: sharpness(g) };
});
const groups = nearDuplicateGroups(items); // [{ keep, setAside: [...] }]
```

## Do and don't
- Do feed it the small preview from `makePreviewBytes` (160 px), not a full-size file.
- Do keep a dark image out of "blurry": use `isDark` first.
- Don't send or store the hashes or scores; they describe the content of the image.
- Don't catch a decode failure and retry with a bigger limit.
