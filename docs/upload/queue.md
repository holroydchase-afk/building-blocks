# queue

## What it is for
`UploadQueue` sends prepared items to a server in steps that survive an app kill. Each job is saved before every call, so a restart resumes from the last saved step. It never makes a duplicate (the server calls are repeatable), never keeps a key on disk, and never puts anything but a code in a failure report.

```
  draft ──createDraft──▶ uploading ──sign/encrypt/put──▶ finalizing ──finalize+publish──▶ published
    ▲                        │                               │
    └──── restart ◀──────────┴── grant lost/expired, ────────┘   (old draft deleted, new clientId)
                                 media failed finalize
  any step ──network/5xx/rate limit──▶ failed-retryable ──backoff timer / kick()──▶ the step it left
  any step ──rule error (the classifier says not retryable)──▶ failed (one code-only onFailure call)
```

## Usage
```ts
import { UploadQueue } from '@holroyd/building-blocks/upload';
import { asyncStorageKV } from '@holroyd/building-blocks/platform';

const queue = await UploadQueue.open({
  api,                         // the six-call port, see ports.md
  kv: asyncStorageKV,          // where jobs are saved
  storageKey: 'my-app.uploads.v1',
  userId,
  prepare: (item) => prepareItem(item, deps),   // returns { spec, display, thumb }
  onFailure: (f) => report(f.code, f.step),     // code and step only
});
const job = await queue.enqueue({ meta: { label: 'first set' }, items: [{ uri }] });
queue.subscribe(() => render(queue.jobs()));
```
Also: `enqueueBatch(entries)` (one write, one batch id, 1 to `maxBatch` entries), `batchProgress(id)`, `activeBatches()`, `kick()` (run due jobs now), `retry(id)`, `remove(id)`, `idle()`, `stop()`.

Constants: `SEND_CONCURRENCY` (2 items in flight, each sending its display and thumbnail together), `backoffMs(attempt)` (2, 4, 8, 15, 30 s, never more), `GRANT_MARGIN_MS` (60 s: a grant counts as expired that early), `MAX_RESTARTS` (3), `MAX_JOBS` (10000 saved jobs kept on open, newest first) and `MAX_ITEMS_PER_JOB` (10000). `sendConcurrency`, `maxRestarts` and `maxBatch` are options.

## Rules the queue keeps
- A retryable error waits `backoffMs(attempts)` and resumes at the step it left; any other code ends the job as `failed` and calls `onFailure` once.
- A lost or expired grant, a `finalize` with any `ok: false`, or a publish error that `notReady` recognises deletes the unpublished draft and starts over under a fresh `clientId`, at most `maxRestarts` times, then fails with `TOO_MANY_RESTARTS`.
- Progress counts only items sent in order. The next job's items are prepared while the current one sends.
- Only the current `userId`'s jobs are listed, run, retried or removed.
- `migrate` runs over every stored entry on open (null drops it); without it, an entry with a string `id`, `userId` and a known `state` is kept. A corrupt value opens as an empty queue.
- With a `store` (see queueStore.md), open first sweeps unreferenced bytes, then fails any unpublished job whose saved copy is gone (`itemGone`), deleting its draft and reporting once.

- `enqueue` throws `UploadError('NO_ITEMS')` for a job with no items and `TOO_MANY_ITEMS` over `MAX_ITEMS_PER_JOB`; nothing is written or called.
- `remove(id)` also stops a job that is running: it never signs, sends or publishes after that, and deletes its own draft once the step in flight settles (repeating `createDraft` if the id is unknown). If the delete fails the draft stays unpublished.
- Once `publish` may have been sent, the job saves `publishing` and never finalizes again or starts over: it only retries `publish`, so a lost answer never makes a second published set. A "not ready" answer after that is not a restart; the job fails with its code and "Try again" retries publish.
- A job saved at `finalizing` without one media id per item starts over rather than publishing a short set.
- The server's grant is checked: one item per item sent, indexes 0 to n-1 once each, strings for ids, keys and urls, `expires_in` finite and above zero. A bad grant starts over (bounded by `maxRestarts`). Expiry is rechecked before every item, and a grant that runs out mid-send starts over.
- Opening hostile storage is safe: `__proto__` keys are dropped at parse, entries need an items array of objects with a string uri (at most `MAX_ITEMS_PER_JOB`; an unpublished job needs at least one), counters and progress become finite numbers, `migrate` can fix a job's shape but a job whose `userId` it changed from the stored string is dropped, and one bad job in the saved-copy check never stops the open.

## Accepted risks
- PS-U7: `onFailure` receives the raw thrown error (`Failure.error`) so the app can classify it. Apps must send only its type and code and never forward `.message`. Accepted, as written in the spec (decision 7).
- PS-U8: saved jobs of a signed-out user stay in storage (they are never listed or run for another user). No purge yet: scheduled.

## Do and don't
- Do pass your own `storageKey`; there is no default.
- Do make `meta` JSON-safe: the queue saves it and gives it back as it was.
- Don't read the job's `errorCode` as a message: it is a short code.
- Don't call the queue after `stop()`; open a new one.

## Privacy
`meta` and item uris live in the saved jobs. Grants (keys and signed URLs) live in memory only and are never saved. A failure report holds `code`, `step`, `jobId` and the thrown value, never `meta`, a uri, text or bytes. Nothing in the layer logs.
