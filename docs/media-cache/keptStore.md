# keptStore

## What it is for
The `KeptStore` interface for ciphertext files kept on the phone (a `createFileFolder` result fits), and `memoryKeptStore()` for tests, with `dump()` to show what was kept.

## Usage
```ts
import { memoryKeptStore } from '@holroyd/building-blocks/media-cache';

const store = memoryKeptStore();
```

## Do and don't
**Do**
- Name files `<media_id>.<thumb|display>` and let the folder's rule refuse anything else.

**Don't**
- Don't keep plaintext here.
