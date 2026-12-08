# errors

## What it is for
`UploadError` is the queue's own error: a `code` and a fixed message looked up from it, with no way to add a uri, text or bytes. Codes: `BATCH_SIZE` (a batch of none or more than `maxBatch` entries; nothing is written) `TOO_MANY_RESTARTS` (the job started over `maxRestarts` times), `NO_ITEMS` (`enqueue` with no items) and `TOO_MANY_ITEMS` (over `MAX_ITEMS_PER_JOB`).

`defaultClassify(e)` sorts any thrown value into `{ code, retryable }`. A value with no `code` string, or with the code `NETWORK`, `UNKNOWN` or `AUTH`, is retryable; any other code is a rule error and ends the job. Pass your own `classify` to change that (for example, to make `AUTH` end the job). The queue checks the code you return: 1 to 20 letters, digits or underscores, else `UNKNOWN`, so a message or a uri can never become a code.

`notReady(e)` is a separate option: true when a publish failed because media was not ready. The queue then starts over instead of failing.

## Usage
```ts
import { UploadError, defaultClassify } from '@holroyd/building-blocks/upload';

try { await queue.enqueueBatch(entries); }
catch (e) { if (e instanceof UploadError && e.code === 'BATCH_SIZE') showTooMany(); }

const classify = (e: unknown) => (isMyRuleError(e) ? { code: 'RULE', retryable: false } : defaultClassify(e));
```

## Do and don't
- Do branch on `code`.
- Do send only the error's type and `code` to a report.
- Don't build a message from an item or its `meta`.
