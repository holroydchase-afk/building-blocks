# fakeRunner

## What it is for
Makes every call of an in-memory fake behave like a network call: it waits until the store has loaded, takes a little time, and hands back copies, so a screen cannot change stored data by editing what it was given.

## Usage
```ts
const store = new FakeStore(initialState);          // anything with whenReady() works
const { run, runRaw } = createFakeRunner(store, { latencyMs: 30 });

const list = () => run(() => store.state.items);     // a deep copy each time
const bytes = (id: string) => runRaw(() => blobs[id]!.slice()); // you copy it yourself
```

## What it does, in order
1. Awaits `store.whenReady()`. If that rejects, the call rejects with the same error and the hook never runs.
2. Waits `latencyMs` (a timer only when it is above 0; otherwise one microtask turn).
3. Calls the hook and awaits it if it returns a promise.
4. `run` resolves a deep copy of the result. `runRaw` resolves the very object, no copy.

A throwing hook or a rejected promise rejects with the very same value (an Error, a string, anything). `run` and `runRaw` never throw synchronously; the only throw is a `RangeError` from `createFakeRunner` for a `latencyMs` that is negative, NaN or Infinity.

## What the copy keeps and refuses
- Keeps: plain objects, arrays, `Map`, `Set`, `Date`, `Uint8Array` (new buffer, only its own bytes), `undefined` values and keys, `null`, `-0`, `NaN`. Keys such as `__proto__`, `constructor` and `prototype` are copied as plain data and never touch `Object.prototype`.
- Refuses with a plain `Error`: a cyclic value (message says "cyclic") and a function or symbol anywhere in the value (message names the type). A real wire cannot carry them, so the fake does not pretend it can. Use `runRaw` if you must pass one through.
- Deep chains and very large arrays copy without recursion, so they cannot overflow the stack.

## Do and don't
**Do** use `run` for data and `runRaw` for bytes you copy yourself. **Don't** ship a fake in a real build, and **don't** put a retry or failure injection here (the rate limiter in fakes.md covers `fail`).
