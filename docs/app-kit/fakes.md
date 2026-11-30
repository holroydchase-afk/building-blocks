# Fakes

## What it is for
Small pieces for an in-memory fake backend: a typed error, a store with listeners and a clock that never repeats, a sliding-window rate limiter and an unbiased short-code maker. A fake lets screens, tests and demos run with no server.

## Usage
```ts
import { ApiError, CODE_ALPHABET, FakeStore, createRateLimiter, isRetryable, normalizeCode, randomCode } from '@holroyd/building-blocks/app-kit';

interface State { lastTs: number; invites: Record<string, string>; tries: Record<string, number[]> }

class FakeApi extends FakeStore<State> {
  private limiter = createRateLimiter({ windowMs: 60_000, max: 5 });

  join(code: string): string {
    if (this.limiter.limited(this.state.tries, 'join')) throw new ApiError('RATE_LIMITED');
    this.limiter.record(this.state.tries, 'join');
    const name = this.state.invites[normalizeCode(code)];
    if (!name) throw new ApiError('NOT_FOUND');
    return name;
  }

  invite(name: string): string {
    const code = randomCode(8, CODE_ALPHABET);
    this.state.invites[code] = name;
    this.changed();
    return code;
  }
}

const api = new FakeApi({ lastTs: 0, invites: {}, tries: {} }, (s) => save(s));
api.subscribe(() => rerender());
try { api.join('abcd2345'); } catch (e) { if (isRetryable(e)) showTryAgain(); }
```
`ApiError(code, message?, detail?)` defaults the message to the code. `isApiError` also accepts a copy from another module instance. `isRetryable(e, codes?)` is true for non-ApiErrors and for the codes `NETWORK`, `UNKNOWN` and `54000` (passing `codes` replaces that list).

## Fake runner
`createFakeRunner(store, { latencyMs })` returns `run` and `runRaw`. Wrap every call of a fake in `run(() => ...)` so it waits for `store.whenReady()`, takes `latencyMs`, and resolves a deep copy; use `runRaw` for bytes you copy yourself. A cyclic value, a function or a symbol rejects with a plain `Error`; a bad `latencyMs` throws a `RangeError` at creation. Full page: [fakeRunner.md](fakeRunner.md).
```ts
const { run, runRaw } = createFakeRunner(store, { latencyMs: 30 });
const list = () => run(() => store.state.items);
```
Rule: a fake, and so its runner, is never shipped in a real build.

## Rules
- A fake is not a security boundary. It only makes screens work; never trust it to protect anything.
- A fake is never shipped in a real build. Choose between the demo/fake and the real backend with `chooseRuntime`.
- Call `changed()` after every write to the state, so saving and screens follow.
- Branch on `error.code`, never on a message or an HTTP status.
- `detail` is a short word the screen may show; never fill it from a server reply.
- The rate limiter keeps its times in a map you own, so they save and reload with the state. A damaged map counts as no usage.
- `randomCode` throws a `RangeError` for a bad length (1 to 128) or alphabet (2 to 256 distinct characters), and a plain `Error` if the byte source gives nothing usable.
- `FakeStore.now()` never repeats and never goes back, even if the clock does or the saved `lastTs` is damaged.

## Do and Don't
- Do keep product methods in a subclass; the store holds none.
- Do pass your own `bytes` source to `randomCode` in tests so codes are repeatable.
- Do use `normalizeCode` on anything a person types before looking a code up.
- Don't use `Math.random` or `Date.now()` directly for codes and timestamps in a fake.
- Don't build a code alphabet with look-alike characters such as 0 and O.
- Don't import the fake from code that runs in a real build.
