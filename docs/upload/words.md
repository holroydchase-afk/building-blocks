# words

## What it is for
`jobLabel(job, words?)` and `batchLabel(progress, words?)` give the sentences a screen shows. The valuable part is the clamp: never "Sending 0 of n", never a count past the total. The nouns and sentences are options; the default is neutral English.

Defaults: `item` / `items`, "Getting ready…", "Sending 2 of 5…" (alone: "Sending…"), "Almost done…", "Sent", "Waiting to send", "Didn't send". Across a batch: "Sending 12 of 48 items…", then "Sent 48 items" ("Sent 1 item").

## Usage
```ts
import { batchLabel, jobLabel } from '@holroyd/building-blocks/upload';

const words = { noun: { one: 'file', many: 'files' }, failed: 'Not sent' };
jobLabel(job, words);                         // "Sending 2 of 5…"
batchLabel(queue.batchProgress(batchId), words); // "Sending 12 of 48 files…"
```
`UploadWords` has `noun`, `draft`, `sending`, `finalizing`, `sent`, `waiting`, `failed`; pass any subset. `defaultWords` is exported.

## Do and don't
- Do pass your own nouns and translations; keep text size and tap-target rules with your screens.
- Don't build counts yourself: use the labels so the clamp holds.
