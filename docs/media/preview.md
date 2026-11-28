# preview

## What it is for
`makePreviewBytes` renders a 160 px JPEG of a picked image (long edge `PREVIEW_LONG_EDGE`, never enlarged) through the injected manipulator and reads it back. The bytes feed `grayFromJpeg` for near-duplicate and sharpness arithmetic. Made and read on the device; never sent or kept. A failing manipulator or reader rejects with `MediaError('UNREADABLE')` and nothing of the uri.

## Usage
```ts
import { grayFromJpeg, makePreviewBytes } from '@holroyd/building-blocks/media';

const preview = makePreviewBytes(manipulator, readBytes);
const bytes = await preview(uri);
const gray = bytes ? grayFromJpeg(bytes) : null;
```

## Do and don't
- Do build the function once and reuse it for every item.
- Do drop the preview after the arithmetic.
- Don't upload a preview: it is not cleaned, only meant for local maths.
- Don't log the uri when it fails; the error already carries none.
