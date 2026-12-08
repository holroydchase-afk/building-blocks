# arrivalLog

## What it is for
A phone-only log of when each notice arrived, plus a report of delays. Nothing leaves the phone and the report text carries no ids.

## Usage
```ts
const log = createArrivalLog({ kv, keyPrefix: 'app.arrivals.v1', max: 200 });
await log.record(userId, id, Date.now());
const r = timingReport(await log.load(userId), items, { title: 'Notice timing', goalSeconds: 60, minSamples: 10 });
r.text; // copyable report
await log.clear(userId); // on sign-out
```

## Do and don't
**Do** clear the log on sign-out of a shared phone. **Don't** paste ids into the report. The first arrival per id is kept, the last `max` entries stay, and nothing throws. Delays are whole seconds, never negative; p50 and p90 use nearest rank; the goal line is yes, no or not enough samples (need N).
