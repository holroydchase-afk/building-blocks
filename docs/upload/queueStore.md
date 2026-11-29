# queueStore

## What it is for
On the web a picked file has no path that survives a restart, so its bytes are kept in a store and the item's uri points there. The queue's `store` option (`QueueStore`) is the guard for that: `has(uri)`, `release(job)`, `sweep(liveUris)`. It is absent on phones, where `file://` uris last.

`queueStoreFrom(store)` turns the platform's `UploadStore` into one: `release(job)` frees the job's item uris, `has` and `sweep` pass straight through.

## Usage
```ts
import { createUploadStore } from '@holroyd/building-blocks/platform';
import { UploadQueue, queueStoreFrom } from '@holroyd/building-blocks/upload';

const bytes = createUploadStore({ /* see the platform's uploadStore page */ });
const queue = await UploadQueue.open({ /* ... */, store: bytes ? queueStoreFrom(bytes) : undefined });
```

## What the queue does with it
- On open: sweeps with the uris of unpublished jobs only, then ends as `failed` (with `itemGone`) any unpublished job that is not already failed and whose item is volatile or missing. It deletes that job's draft (repeating `createDraft` by `clientId` when the draft id is unknown), reports once by code (`step: 'saved copy'`), and sends nothing for it.
- `release(job)` runs once when a job publishes and when an unpublished job is removed, never for a job that is only retrying.
- A `release` or `sweep` that throws never breaks the queue.
- `isVolatile(uri)` says which uris can never come back; the default is `blob:` and `data:`.

## Do and don't
- Do keep the same `scheme` for stored uris across versions, or the sweep sees them as unreferenced.
- Don't keep bytes of a published job: release them.

## Privacy
The saved queue holds the store's uris only: never bytes and never a `blob:` or `data:` uri of a live copy.
