# SPEC-UPLOAD-QUEUE: the `/upload` layer (group B)

Source: seeded once from the app's `src/upload/queue.ts` (550 lines: `UploadQueue`, `backoffMs`, `jobLabel`, `batchLabel`, `SEND_CONCURRENCY`) and its four test files (`queue`, `prepareFailure`, `speed`, `webQueue`: 43 cases). Moved IN FULL under MIT (Chase's standing rule: nothing thinner or fake). Every behaviour stays: the persisted state machine, resume after a kill, idempotent restart, backoff, bulk batches, two items in flight with in-order progress, prepare-ahead, the saved-copy guard, one reporter call per permanent failure. Product words become injected ports and options.

Job: send a set of prepared items to a server in steps that survive an app kill, never duplicate, never keep keys on disk, and never put anything but a code in a report. Imported from `@holroyd/building-blocks/upload` (core) and `@holroyd/building-blocks/upload/testing` (an in-memory server, clock and fixtures).
Done when: every CL-103.. criterion has a passing test, suite green 3x, strict lint and typecheck clean, Storybook still builds.
Stop rule: no product words, no product API types, no network of its own (all I/O goes through the injected port), no logging.

## What is reused, not rebuilt

| Need | Reused from | Notes |
|---|---|---|
| Key/value storage | `/platform` `KV`, `memoryKV` | The queue persists its jobs through the `KV` it is given. |
| Byte store for web items | `/platform` `UploadStore` (`uploadStore*`) | A 15-line `queueStoreFrom(store)` adapter (below) makes it the queue's `store` dep; no second store. |
| `Prepared`, `QueuedItem` | `/platform` `uploadStoreTypes` | The queue's item type is `Item extends QueuedItem` (only `uri` is required), `prepare` returns `Prepared`. Same types `/media` `prepareItem` already uses, so `deps.prepare = (i) => prepareItem(i, mediaDeps)` plugs in with no glue. |
| Encrypt | `/crypto` `encryptMediaAsync` | Default for the `encrypt` option, as today. |
| Random id | `/platform` `randomBytes` | Default `uuid` is a v4 built from it (the seed's own `crypto/random.uuid` is not in the library). |
| Error codes, code-only reports | `/app-kit` `buildErrorReport`, `createProblemLog`, `classifyError` | The app wires these inside its `onFailure`; the queue itself imports nothing from `/app-kit` (keeps the layers independent). |
| Specs (sizes, mime, exif flag) | `/media` `MediaSpec` | The queue treats `spec` as opaque; `/media` fills it. |

Checked and not duplicated: nothing in `src/app-kit` or `src/platform` already queues, retries or backs off (`withTimeout` is a single deadline, not a retry loop).

## Decisions

1. Name and entry. Layer `upload`; `package.json` `exports` gains `./upload` -> `src/upload/index.ts` and `./upload/testing` -> `src/upload/testing/index.ts`, each with `types` and `default`, one entry file each. The core imports only `/platform` (types, `randomBytes`) and `/crypto` (`encryptMediaAsync`); no React, no Expo, no `react-native`. `/upload` may be used with `/media` but does not import it.
2. The server becomes a port, `UploadApi` (no class, no product type). Six calls and one optional:
   - `createDraft(input: DraftInput): Promise<string>`: `DraftInput = { clientId: string; meta: Meta; batch?: { id: string; size: number } }`. Must be idempotent on `clientId` (returns the same draft). Was `createPost`.
   - `deleteDraft(id: string): Promise<void>` (idempotent). Was `deletePost`.
   - `sign(draftId: string, specs: unknown[]): Promise<UploadGrant>`. Was `signUpload`. `specs` are the `Prepared.spec` values, passed on unchanged.
   - `putObject(url: string, bytes: Uint8Array, headers: Record<string, string>): Promise<void>`.
   - `finalize(mediaIds: string[]): Promise<{ media_id: string; ok: boolean }[]>`. Was `finalizeMedia`.
   - `publish(draftId: string): Promise<void>` (idempotent). Was `publishPost`.
   - `UploadGrant = { expires_in: number; items: GrantItem[] }`, `GrantItem = { media_id; item_index; dek; display_put_url; thumb_put_url; required_headers }`. Snake_case stays so an app passes its server's answer straight through. The grant and its keys live in memory only.
3. `Meta` is a type parameter: `UploadQueue<Item extends QueuedItem = QueuedItem, Meta = unknown>`. The seed's flat fields (the app's own text, audience and date fields) become one opaque, JSON-safe `meta` the app defines and the queue never reads, logs or reports. The queue's own job fields: `id`, `userId`, `clientId`, `meta`, `items`, `state`, `resumeAt`, `draftId` (was `postId`), `signing`, `mediaIds`, `attempts`, `restarts`, `nextAttemptAt`, `progress`, `errorCode`, `createdAt`, `batchId`, `batchSize`, `itemGone` (was `photoGone`). Trimming the app's own text is the app's job before it builds `meta`.
4. Storage key and old data. `storageKey` is a required option (no default with a product word; the app passes its current key, so existing queues are read in place). `migrate?: (raw: unknown) => Job | null` runs over every stored entry on `open`; the app uses it to turn legacy jobs (the old flat fields, the old draft id and the old gone flag) into the new shape, and returning null drops the entry. Default: keep an entry that is an object with a string `id`, `userId` and `state` in the known list, drop the rest. A corrupt value opens as an empty queue, as today.
5. Errors become a classifier, not a class. `ApiError`, `isRetryable` and `toApiError` stay in the product. The queue takes `classify: (e: unknown) => { code: string; retryable: boolean }` (the same shape `createProblemLog` already takes) and `notReady?: (e: unknown) => boolean` (default: never), meaning "publish failed because media was not ready, start over" (the seed's `23514`). A retryable code waits and retries with backoff; any other code ends the job as `failed` and calls `onFailure` once. The seed's "AUTH is retried" is the app's classifier saying `retryable: true`. A library `defaultClassify` is exported: no `code` string on the error, or code `NETWORK`, `UNKNOWN` or `AUTH` is retryable; anything else is not. `errorCode` on the job is the classifier's `code` string (checked `[A-Za-z0-9_]{1,20}`, else `UNKNOWN`).
6. The queue's own two throws use a tiny `UploadError extends Error` with `code: 'BATCH_SIZE' | 'TOO_MANY_RESTARTS'`, fixed messages, no other field. A batch is 1 to `maxBatch` entries (option, default 100).
7. Reporting becomes one hook, replacing `recordProblem` and `reportClientError`: `onFailure?: (f: { code: string; step: Step; jobId: string; error: unknown }) => void`. `Step` is `'create' | 'prepare' | 'sign' | 'send' | 'finalize' | 'publish' | 'restart' | 'saved copy'` (was free text such as `create the entry`). Called once when a job fails for good and once when a saved copy is found gone. The queue passes no `meta`, no uri, no text of the person's and no bytes; `error` is the thrown value so the app can classify it, and the doc says the app must send only its type and code (as `buildErrorReport` does). A hook that throws or returns a rejected promise never changes the job (swallowed). Nothing in the layer calls `console.*`.
8. Words become options. `jobLabel(job, words?)` and `batchLabel(progress, words?)` stay exported (the sentence logic and the "never past the total" clamp are the valuable part), with `UploadWords = { noun: { one: string; many: string }; draft; sending; finalizing; sent; waiting; failed }` and a neutral English default (`item` / `items`, "Getting ready…", "Sending 2 of 5…", "Sent", "Waiting to send", "Didn't send"). The product passes its own nouns. Easy-view and type-size rules stay with the product's screens.
9. The saved-copy guard (was `store`) keeps its shape: `QueueStore = { has(uri); release(job); sweep(liveUris) }`, absent on phones. `queueStoreFrom(store: UploadStore): QueueStore` maps `release(job)` to `store.release(job.items.map(i => i.uri))`. The "this uri can never come back" test (the seed's `blob:` or `data:`) becomes option `isVolatile?: (uri) => boolean`, same default.
10. Everything else is injected as today: `now`, `setTimer`, `uuid`, `encrypt`, `onPublished`, `prepare`. New constants are exported, not hidden: `SEND_CONCURRENCY = 2`, `backoffMs` (2, 4, 8, 15, 30 s), `GRANT_MARGIN_MS`, `MAX_RESTARTS` (3). Making `sendConcurrency` and `maxRestarts` options (defaults unchanged) is allowed, not required.
11. `./upload/testing` is the in-memory server the seed's tests got from the product's fake backend, made generic:
    - `createFakeUploadApi(opts?)`: implements `UploadApi`; keeps drafts, media rows and published sets; honours idempotent `createDraft` by `clientId`; issues grants with `expires_in`, per-item keys and put URLs; `putObject` records `(url, byteLength)`; `finalize` reports `ok` only for objects that were put; `publish` refuses (throws a coded error) while media is missing. Inspect: `drafts()`, `published()`, `calls`, `puts`. Failure and loss injection: `hook(method, (real, n) => Promise)` (hang, throw, lose the answer after the effect), the same idea as the seed's `wrap()` proxy but a documented API.
    - `manualClock()` (the seed's, with `now`, `setTimer`, `pending`, `advance`), `tick`, `until`, `fakePrepared(n?)`, `makeQueue(overrides?)` (queue over a `memoryKV` with the fake, the clock and a fixed `userId`), `reopen(kv, ...)` (simulate an app kill: same KV, new queue).
    - No product names; item uris such as `file:///a.bin`.
12. Split, in order, at most two PRs, each merged on green before the next:
    - PR 1, core and testing: `queue.ts`, `types.ts` (ports, `Job`, `UploadGrant`), `words.ts`, `errors.ts` (`UploadError`, `defaultClassify`), `index.ts`, the two exports, `src/upload/testing/*`, ported tests `queue`, `prepareFailure`, `speed` (neutral fixtures), the fake's own tests, `tests/upload-contract.test.ts`. Red first (qa-tdd, `[qa:pre]`).
    - PR 2, saved-copy guard and docs: `queueStore.ts` (`queueStoreFrom`), `isVolatile`, ported `webQueue` tests, `docs/upload/*.md`, `NOTICE` and `HANDOFF.md` lines. If PR 1 reviews small, one PR is fine.
13. Left in the product (not ported): the wiring to its own API client (`createUploadApi(api)`: maps its create, delete, sign, finalize and publish calls to the port; `meta` = its audience, text and date fields), `planBatch` and the share screens, the product's words object, the classifier (its error class and retry rule), the `onFailure` that calls its problem log and its report call, the legacy-job `migrate`, its own `kind` field on items. Delivered as an INTAKE block to the app repo (never edited from here), plus the switch to `@holroyd/building-blocks/upload` and deleting its copy in its own PR.

## Acceptance criteria

IDs continue from CL-102 (SPEC-MEDIA-LAYER). Behaviour criteria are the seed's, restated in neutral words; each ported test keeps its original intent and gets the CL id in its title.

- CL-103 `package.json` `exports` has `./upload` and `./upload/testing`, each with types and one entry file; `./upload` imports only `/platform` and `/crypto` from the library and nothing from `react`, `react-native` or an `expo-*` package.
- CL-104 State machine: an enqueued job goes `draft`, `uploading`, `finalizing`, `published`; the draft is visible as published only after `publish`; `onPublished` is called once with a copy of the job.
- CL-105 Persistence: the job is written to the `KV` before the next call of every step (a test that hangs each port call in turn finds the saved state one step behind the hung call, never ahead).
- CL-106 Kill and resume: a queue killed at any step (`stop()` plus a new queue on the same KV) resumes from the last saved step; a 5-item job killed at every port call ends as one published draft with all five items and no duplicate; a lost `createDraft` answer is retried with the same `clientId` and yields one draft.
- CL-107 Restart: a grant that is lost or expired (after a kill, or past `expires_in` minus `GRANT_MARGIN_MS`), a `finalize` with any `ok: false`, or a `notReady` publish error deletes the unpublished draft and starts over under a fresh `clientId`, at most `MAX_RESTARTS` times, then fails with `TOO_MANY_RESTARTS`. Keys and put URLs are never written to the `KV` (grep of the saved JSON for the grant's `dek` and URLs).
- CL-108 Retry: a retryable error moves the job to `failed-retryable` at the step it left, waits `backoffMs(attempts)` (2, 4, 8, 15, 30 s, never more than 30 s), then resumes by its own timer; `kick()` runs it at once; `retry(id)` re-queues a failed job; `remove(id)` deletes the unpublished draft best-effort and drops the job, grant and prepared bytes. Mid-flight jobs are due at `open`.
- CL-109 Permanent failure: a non-retryable code ends the job as `failed` at its `resumeAt` step, never retried by the timer, with `errorCode` the classifier's code, and calls `onFailure` exactly once. A retryable failure does not call it.
- CL-110 Report privacy: `onFailure` receives `code`, `step`, `jobId` and `error` only; no argument contains `meta`, a uri, text of the person's or bytes (the test puts secret strings in `meta` and the uri and searches every argument and every saved report). A hook that throws or rejects never changes the job or the queue (the seed's "a report that cannot be sent" test).
- CL-111 Prepare failure: a prepare error is classified like any other (retryable waits, other ends `failed` with one report); a failed prepare is forgotten so a retry prepares again; `prepare` is called once per item per attempt.
- CL-112 Speed: each item's display and thumbnail are sent together; at most `SEND_CONCURRENCY` items are in flight; `progress.done` counts only items sent in order, so a resume never skips one; the next draft's items are prepared while the current one is sending.
- CL-113 Batches: `enqueueBatch` saves all jobs in one write before any call, creates each draft with the same `batch.id` and `batch.size`, refuses 0 or more than `maxBatch` entries with `UploadError('BATCH_SIZE')` (nothing written), `batchProgress` and `activeBatches` count items across jobs (a finalizing or published job counts all its items), and a batch killed mid-way finishes with no duplicate.
- CL-114 Shared device: `jobs()` and every run touch only the current `userId`'s jobs; another user's job is never sent, listed, retried or removed.
- CL-115 `meta` is opaque: the queue never reads, trims, logs or reports it; what `enqueue` was given is what `createDraft` receives (deep equal, JSON round-trip safe), also after a kill and reopen.
- CL-116 Saved-copy guard (PR 2): with a `store`, `open` first sweeps with the uris of unpublished jobs only, then fails any unpublished, non-failed job whose item is volatile or `has()` false, sets `itemGone`, deletes its draft (repeating `createDraft` by `clientId` when the draft id is unknown), reports once by code, and sends nothing for it; a job whose copy is there publishes, a real network failure with the copy present still retries, and with no `store` a `file://` job is unchanged. `release(job)` runs once when a job publishes and on `remove()` of an unpublished job, never for a job that is only retrying; a `release` or `sweep` that throws never breaks the queue.
- CL-117 `queueStoreFrom(store)` maps `release(job)` to the store's uri list, and `has` and `sweep` unchanged; the saved queue JSON holds the store's uris only (no `blob:` or `data:` uri, no bytes).
- CL-118 Words: `jobLabel` and `batchLabel` give the seed's sentences for the seed's states with the default neutral words (item nouns), the same sentences with injected nouns, and never "Sending 0 of n" or a count past the total.
- CL-119 Defaults: with no `encrypt` the bytes put are `encryptMediaAsync` of the plain bytes with the grant's key (decrypt round-trip); with no `uuid` ids are v4-shaped and distinct; with no `setTimer` and `now` the real ones are used; `defaultClassify` follows decision 5.
- CL-120 Migration: `migrate` is applied to each stored entry on `open`; a legacy-shaped entry becomes a job that resumes; null drops it; a throwing `migrate` drops that entry only; corrupt JSON or a non-array opens empty.
- CL-121 `./upload/testing` fake: idempotent `createDraft`, grants that expire, `finalize` ok only for put objects, `publish` refused while media is missing, hooks that can hang, throw or lose an answer after its effect; the clock fires timers only when advanced; `reopen` keeps the same KV.
- CL-122 No product words: the shared guard (same grep as CL-10, PL-12 and CL-97, extended to the words for a picture, a clip and a posting, and to the seed's wire names) finds nothing in `src/upload`, `docs/upload` or this spec; tests and fixtures too. The exact word list lives in `tests/upload-contract.test.ts` only, so this spec stays clean. No real names or places in the tests. Every file has the MIT SPDX header and copyright.
- CL-123 No network, no telemetry, no logging: the only I/O is the injected `UploadApi`, `KV`, `store` and `onFailure`; no `console.*`, `fetch`, `XMLHttpRequest` or `Date.now()` outside the default of `now`.
- CL-124 One docs page per module in `docs/upload/<name>.md` (`queue`, `ports`, `errors`, `words`, `queueStore`, `testing`): what it is for, usage, do and don't, a privacy note (where `meta` and keys live and what a report may hold), and the state diagram from the seed's header comment.
- CL-125 `NOTICE` and `HANDOFF.md` say the layer was seeded from the app's upload queue; the app's switch and deletion go in an INTAKE block (the product's name appears only there and in `NOTICE` and `HANDOFF.md`, which the guard does not scan).

## Test list (ported 43, plus new)

| File | Ported from | Criteria |
|---|---|---|
| `src/upload/__tests__/queue.test.ts` | `queue.test.ts` (22) | CL-104..CL-109, CL-113, CL-114, CL-118 |
| `src/upload/__tests__/prepareFailure.test.ts` | `prepareFailure.test.ts` (3) | CL-110, CL-111 |
| `src/upload/__tests__/speed.test.ts` | `speed.test.ts` (3) | CL-112 |
| `src/upload/__tests__/savedCopy.test.ts` | `webQueue.test.ts` (15) | CL-116, CL-117 |
| `src/upload/__tests__/meta.test.ts` (new) | none | CL-115, CL-119, CL-120 |
| `src/upload/testing/__tests__/fake.test.ts` (new) | none | CL-121 |
| `tests/upload-contract.test.ts` (new) | none | CL-103, CL-122, CL-123, CL-124, CL-125 (the guard also reads `docs/product/SPEC-UPLOAD-QUEUE.md`) |

Ported tests swap the product's fake backend for `createFakeUploadApi`, swap product words in fixtures (names, text, nouns) for neutral ones with secret strings kept for the privacy assertions, and use `meta` for the fields that used to be flat. Where the seed asserted on a product visibility rule ("visible to its audience"), the test asserts the fake's `published()` instead.

## Open questions, answered

1. Keep the `Job` fields flat or one `meta`? One opaque `meta`: the queue needs none of them, and "the library never reads product data" is easier to test (CL-115). The cost is a one-off `migrate` in the app. Recommend: as written.
2. Should the library ship an `UploadApi` for one real backend? No. A backend adapter is a product (or a later layer); the six-call port is the contract. The fake is the only implementation here.
3. Report hook or a built-in problem log? Hook. `/app-kit` already has the log and the report builder; wiring them is two lines in the app and keeps `/upload` independent.
4. Keep `jobLabel` and `batchLabel` in the library? Yes, with injected words: they hold the clamp and sentence logic and have tests; only the nouns and sentences are product.
5. Add a dependency? No. `/crypto` and `/platform` are in the package already; nothing new, nothing optional. Rung: plain TypeScript.
6. Rename the on-disk shape now or later? Now, behind `migrate`, while there is one app and 12 beta users at most; a second naming later costs more. Recommend: as written; the app's INTAKE carries the exact mapping.
7. Make `sendConcurrency` an option? Allowed, default 2 (the seed's measured choice, decision A2); not a criterion.
8. Does this need a decision from Chase? No. It follows his standing rule (everything generic moves whole, MIT) and the Nov 26 rule (nothing generic stays in the product).
