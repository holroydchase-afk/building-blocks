# SPEC-FAKE-RUNNER: the latency-and-copy wrapper of a fake backend (`/app-kit`, CL-126..CL-140)

Source: seeded from Hearth's `FakeApi.run` (`app/src/api/fake/FakeBackend.ts`: `clone`, `run`, and the `getObject` variant). SPEC-FAKE-BACKEND (CL-42..CL-57) gives the store (`FakeStore.whenReady`); this piece wraps every call of an in-memory fake so it behaves like a network call: it waits, takes time and hands back copies.

Job: let any product route fake-backend calls through one tested wrapper instead of rewriting wait, delay and copy.
Done when: every CL criterion has a passing test, suite green 3x, strict lint and typecheck clean, Storybook still builds.
Stop rule: no product words. One file `src/app-kit/fakeRunner.ts`, exported from `src/app-kit/index.ts`. No new dependencies, no network, no logging.

API: `createFakeRunner(store: { whenReady(): Promise<void> }, opts?: { latencyMs?: number })` returns `{ run<T>(f: () => T | Promise<T>): Promise<T>, runRaw<T>(f: () => T | Promise<T>): Promise<T> }`. `run` copies the result; `runRaw` does not (for bytes the caller copies itself, such as `slice()`).

## Acceptance criteria

Order and timing
- CL-126 `run(f)` awaits `store.whenReady()` first: with a `whenReady` that resolves after a gate is opened, `f` has not been called before the gate opens and is called once after.
- CL-127 With `latencyMs` unset or 0, no timer is used (a fake-timer test sees zero pending timers) and the result arrives after a microtask turn; with `latencyMs: 50` it resolves at 50 ms on a fake clock and not at 49 ms.
- CL-128 `f` runs after the delay, not before: with `latencyMs: 50`, `f` has not been called at 49 ms.
- CL-129 Invalid `latencyMs` (negative, NaN, Infinity) throws a RangeError at creation (the one place anything throws).

Result and errors
- CL-130 A hook returning a promise is awaited: `run(async () => 7)` resolves 7.
- CL-131 A hook that throws, or returns a rejected promise, rejects `run` with the very same error object (identity, `toBe`), also when the error is not an Error (a string).
- CL-132 If `store.whenReady()` rejects, `run` rejects with that error and `f` is never called.
- CL-133 Two calls made at once both resolve, in call order when latency is equal, and one failing call does not affect the other.

Copy
- CL-134 `run` resolves a deep copy: mutating the returned object, array, Map or Set never changes what the next `run` of the same stored value returns.
- CL-135 The copy keeps `Uint8Array` (still a Uint8Array, same bytes, not the same buffer), `Date` (a Date with the same time), `undefined` values and `undefined` itself (`{ a: undefined }` keeps the key `a`), `null`, and `-0` and `NaN`.
- CL-136 A key named `__proto__` (made with `JSON.parse('{"__proto__":{"x":1}}')`) is copied as an own property, and `Object.prototype.x` stays undefined afterwards; `constructor` and `prototype` keys are copied as plain data.
- CL-137 Cyclic input (`a.self = a`) is copied with its cycle kept, or rejected with a plain `Error` whose message says "cyclic"; either way `run` settles within the test timeout and never hangs or overflows the stack. Decision: reject with the plain Error (the fake mimics a wire that cannot carry cycles).
- CL-138 A huge payload (a 5 MB `Uint8Array` and an array of 100,000 small objects) copies without a stack overflow and without sharing a buffer with the original; a function or symbol value in the input rejects with a plain Error naming the unsupported type rather than silently dropping it.
- CL-139 `runRaw` resolves the very object `f` returned (identity), with the same waiting, delay and error rules as `run`.

Everywhere
- CL-140 No product words in `src/` or `docs/app-kit` (same grep as CL-10); MIT SPDX header and copyright; the `/app-kit` entry exports `createFakeRunner` and its option and result types and nothing else new; `docs/app-kit/fakes.md` gains a short section with usage and the Rule that a fake is never shipped in a real build.

## Hearth adoption
Hearth's `FakeBackend` extends `FakeStore` and `FakeApi.run` is built on `createFakeRunner(this.be, { latencyMs })`, with `getObject` using `runRaw(() => be.getObject(url).slice())`; `ApiError` comes from the package, and Hearth's `ApiErrorCode` union stays as a narrower type over the package's string code; `rateLimited` and `fail` use `createRateLimiter`; invite codes use `randomCode`, `CODE_ALPHABET` and `normalizeCode`. This is a separate Hearth PR (app/**, merged on Chase's word). Acceptance: the existing contract tests, the FakeBackend tests and the e2e web smoke run unchanged and green 3x, with no behaviour change (same results, same error codes, same order of waits); one known difference is stated in the PR: the copy now keeps Uint8Array, Date and undefined where the JSON copy dropped them.

## Not in this PR
Hearth's own changes (above), any retry or failure-injection helper (`fail` stays on the rate limiter), and fake timers inside the library.
