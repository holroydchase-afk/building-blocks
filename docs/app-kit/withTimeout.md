# withTimeout

## What it is for
Stop waiting on a slow call. It rejects with `TimeoutError` (`code: 'timeout'`) after `ms`; otherwise it settles like the work.

## Usage
```ts
try { await withTimeout(fetchThing(), 8000, { message: 'Still waiting' }); }
catch (e) { if (e instanceof TimeoutError) showRetry(); else throw e; }
```
Tests pass `timer: { set, clear }` to control time. The timer is always cleared, and a late result is ignored. This does not cancel the work itself.

## Do and don't
**Do** keep `ms` under 2,147,483,647. **Don't** pass a negative or non-finite `ms`: it rejects with `RangeError`.
