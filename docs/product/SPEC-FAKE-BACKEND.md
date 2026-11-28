# SPEC-FAKE-BACKEND: the fake backend pieces (`/app-kit`, CL-42..CL-57)

Source: seeded from Hearth's `app/src/api/HearthApi.ts` (error class and helpers) and `app/src/api/fake/FakeBackend.ts` (state holder, save hook, listeners, clock, ready and flush gates, failure-window rate limit, invite code generation). The product's rules, rows and error codes stay in the product. chooseRuntime (PR #16) picks fake or real; these pieces are what the fake side is built from.

Job: let any product build an in-memory backend for demos, web smoke tests and screen tests from four small, tested pieces.
Done when: every CL criterion has a passing test, suite green 3x, strict lint and typecheck clean, Storybook still builds.
Stop rule: no product words, no product row types. One file per piece in `src/app-kit`, each exported from `src/app-kit/index.ts`. No new dependencies; nothing throws unless stated.

## Acceptance criteria

ApiError (`apiError.ts`)
- CL-42 `ApiError(code: string, message?, detail?)`: name `'ApiError'`, message defaults to the code, `detail` is a short word a screen may show (never from a server), both readonly.
- CL-43 `isApiError(e)` is true for an ApiError and for any object with name `'ApiError'` and a string code (works across module copies); false for everything else, including null.
- CL-44 `isRetryable(e, retryCodes = ['NETWORK','UNKNOWN','54000'])` is true for anything that is not an ApiError, or whose code is in `retryCodes`.

FakeStore (`fakeStore.ts`)
- CL-45 `FakeStore<S extends { lastTs: number }>(state, persist?)` keeps `state` (same object), `ready: Promise<void> | null = null` and `flush: (() => Promise<void>) | null = null`.
- CL-46 `subscribe(fn)` returns an unsubscribe; unsubscribing twice is fine. `changed()` calls `persist(state)` then every listener in order; a throwing persist or listener never stops the others or the caller.
- CL-47 `now()` returns an ISO time `max(Date.now(), lastTs + 1)` and stores it in `state.lastTs`: it never repeats or goes back.
- CL-48 `whenReady()` resolves at once when `ready` is null, waits for it otherwise, and never rejects.
- CL-49 The store holds no product methods; a subclass adds them.

Rate limit (`rateLimit.ts`)
- CL-50 `createRateLimiter({ windowMs, max, now = Date.now })` works on a caller-owned `Record<string, number[]>`: `limited(map, key)` prunes times older than the window for that key and is true when the count is `>= max`; `record(map, key)` adds one time.
- CL-51 Keys such as `__proto__` and `constructor` are safe and never reach the prototype; `limited` changes nothing but pruning of its own key.
- CL-52 Invalid options (`max < 1`, `windowMs <= 0`, NaN) throw a RangeError at creation (the one place anything throws).

Random code (`randomCode.ts`)
- CL-53 `randomCode(length, alphabet, bytes = randomBytes)` with `bytes` injected; unbiased (rejects bytes at or above `floor(256/alphabet.length)*alphabet.length` and draws more). Throws RangeError for length < 1 or > 128, an alphabet shorter than 2, longer than 256 or with duplicate characters.
- CL-54 `CODE_ALPHABET` is `'ABCDEFGHJKMNPQRSTVWXYZ23456789'`; `normalizeCode(input, alphabet = CODE_ALPHABET)` trims, uppercases and drops characters outside the alphabet.

Everywhere
- CL-55 No product words in `src/` or `docs/app-kit` (same grep as CL-10); MIT SPDX header and copyright on every file; no network, telemetry or logging.
- CL-56 `docs/app-kit/fakes.md`: what it is for, usage, Rules, Do and Don't (a fake is not a security boundary and is never shipped in a real build; the demo or fake switch is chooseRuntime).
- CL-57 The `/app-kit` entry exports `ApiError`, `isApiError`, `isRetryable`, `FakeStore`, `createRateLimiter`, `randomCode`, `CODE_ALPHABET`, `normalizeCode` and nothing else new.

## Not in this PR
Hearth's own FakeBackend (rules, rows) moves to extend `FakeStore` and import these in a Hearth PR (app/**, merged on Chase's word).
