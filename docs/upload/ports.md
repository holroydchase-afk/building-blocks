# ports (types)

## What it is for
The shapes an app fills in. The server is a port, `UploadApi`, with six calls; there is no class and no product type. Every call may be repeated safely, which is what lets the queue resume after a kill.

| Call | Meaning |
|---|---|
| `createDraft({ clientId, meta, batch? })` | Returns the draft id. Idempotent on `clientId`. `batch` is `{ id, size }` for a batch. |
| `deleteDraft(id)` | Deletes an unpublished draft. Idempotent. |
| `sign(draftId, specs)` | Returns an `UploadGrant`. `specs` are the `Prepared.spec` values, in item order, unchanged. |
| `putObject(url, bytes, headers)` | Puts sealed bytes at a signed URL. |
| `finalize(mediaIds)` | Returns `{ media_id, ok }[]`; `ok: false` makes the queue start over. |
| `publish(draftId)` | Makes the draft visible. Idempotent. |

`UploadGrant = { expires_in: number; items: GrantItem[] }`, and a `GrantItem` is `{ media_id, item_index, dek, display_put_url, thumb_put_url, required_headers }`. The names stay as written so an app can pass its server's answer straight through. The grant and its keys are kept in memory only.

Other shapes: `Job<Item, Meta>` (the saved job), `EnqueueInput`, `QueueDeps`, `QueueStore`, `Failure`, `Step`, `JobState`. `Item` extends `QueuedItem` (only `uri` is needed); `Prepared` is `{ spec, display, thumb }`, the same types the media layer's `prepareItem` uses.

## Usage
```ts
const api: UploadApi<MyMeta> = {
  createDraft: (i) => server.create(i.clientId, i.meta, i.batch),
  deleteDraft: (id) => server.remove(id),
  sign: (id, specs) => server.sign(id, specs),
  putObject: (url, bytes, headers) => server.put(url, bytes, headers),
  finalize: (ids) => server.finalize(ids),
  publish: (id) => server.publish(id),
};
```

## Do and don't
- Do make `createDraft` return the same draft for the same `clientId`.
- Do throw an error with a `code` string from a call; the classifier reads it.
- Don't put keys or signed URLs in anything you save or report.
- Don't ship a backend adapter from this layer: the six calls are the contract.
