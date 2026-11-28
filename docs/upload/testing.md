# testing

## What it is for
`@holroyd/building-blocks/upload/testing` is an in-memory server and helpers, so queue tests run without a network. Not for production code.

- `createFakeUploadApi({ expiresIn? })` implements `UploadApi`. It keeps drafts, media rows and published sets; `createDraft` is idempotent on `clientId`; `sign` issues grants with per-item keys and put URLs; `putObject` records `(url, byteLength)`; `finalize` is `ok` only for items whose display and thumbnail were both put; `publish` throws a coded error (`NOT_READY`) while media is missing. Inspect with `drafts()`, `published()`, `calls` (counts per method) and `puts`.
- `api.hook(method, (real, n) => Promise)` replaces a call: hang it, throw, or run `real()` and then lose the answer. `n` counts calls from 1. `api.hook(method, undefined)` clears it.
- `manualClock()`: `now`, `setTimer` (fires only on `advance`), `pending()` (waits left), `advance(ms)`. `tick()` lets promises run; `until(cond, max?)` waits for a condition and throws `condition never became true`.
- `fakePrepared(n?)`: a deterministic prepared item.
- `makeQueue(overrides?)`: a queue over a memory KV with the fake, the clock and a fixed user id, returning `{ q, api, kv, clock, userId }`. `reopen(kv, { api, clock })` simulates an app kill: same KV, new queue.

## Usage
```ts
const h = await makeQueue();
h.api.hook('putObject', () => new Promise(() => {}));  // hang the first send
await h.q.enqueue({ meta: {}, items: [{ uri: 'file:///a.bin' }] });
await until(() => (h.api.calls.putObject ?? 0) > 0);
h.q.stop();                                             // the app is killed
h.api.hook('putObject', undefined);
const q2 = await reopen(h.kv, { api: h.api, clock: h.clock });
await q2.idle();                                        // resumed: one published draft
```

## Do and don't
- Do use `file:///a.bin`-style uris and made-up text in fixtures.
- Don't import the fixtures from app code.
