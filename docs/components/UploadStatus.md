# UploadStatus

## What it is for
The list of sends that have not finished, drawn over the `/upload` queue. A bulk batch is one line ("Sending 13 of 48 items…"), every other job is one card with its progress, a wait line while it retries, or what went wrong with Try again and Remove. Finished jobs are not shown, and with nothing unfinished it renders nothing.

```tsx
import { UploadStatus } from '@holroyd/building-blocks/native';
```

## Props
- `jobs` (required): the queue's jobs.
- `queue` (required): `batchProgress(batchId)`, `retry(id)`, `remove(id)`.
- `words`: the nouns and verbs for every default sentence (the same shape as the `/upload` layer's words, so you can pass them straight in).
- `titleFor(job)`: the name of one job in its card. Default: the item count with the noun.
- `waitLine(jobs)`: the line under a waiting batch or job. Return `null` for none.
- `failureLine(job)`: what went wrong. The default is neutral and never shows an error code.
- `goneLine`: shown when the saved copy is gone and cannot come back; only Remove is offered.
- `details(job)`: extra content under a failed job's line, for example a problem-details disclosure.
- `notice`: a line above the cards.
- `retryLabel`, `removeLabel`: the button names (defaults "Try again to send this", "Remove this from the list").
- `testID`.

## Do and don't
**Do**
- Write the wait line in plain words, and say once when closing the app would stop a send.
- Keep the failure line to what the person can do next.

**Don't**
- Don't show error codes or raw messages in `failureLine`.
- Don't offer Try again when the saved copy is gone.

## Accessibility
- The whole list is one polite live region, so on Android and the web progress is announced without stealing focus; iPhone VoiceOver does not read it out.
- Try again and Remove are labelled buttons at least `theme.minTarget` tall.

Standards:
- WCAG 2.2: 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Feedback
