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
- Progress is announced without moving focus. The headline line of every card (the batch line and each job line) is joined into one sentence and announced when those words change, once per change, not once per card and not when the list redraws with the same words. On iPhone that is an explicit announcement, because VoiceOver ignores live regions. On Android the whole list is a polite live region. On the web the sentence is written into one shared, visually hidden status region (role status, polite); the list itself is not a live region there, so it is read once.
- When the last job is sent the list disappears; nothing is announced for that.
- Try again and Remove are labelled buttons at least `theme.minTarget` tall.

Standards:
- WCAG 2.2: 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Feedback
