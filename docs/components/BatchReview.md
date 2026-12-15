# BatchReview

## What it is for
The one review screen before a bulk pick sends: a summary, who it goes to (picked once for the whole batch, in words), an optional title, anything that was set aside with a button to bring it back, then Send and a way out. The app chooses the default destination, so nothing is sent to everyone silently.

```tsx
import { BatchReview } from '@holroyd/building-blocks/native';
```

## Props
- `summary` (required): the screen's header, such as "48 items from 3 days". `notes`: short lines under it.
- `empty`: nothing to send. Only the summary and a Go back button show.
- `destinations` (`null` while loading), `chosen`, `onToggle(id)`: who it goes to. With none chosen the choices start open.
- `onSend`, `onCancel`, `busy`, `sendLabel` (required). Send is off until every chosen id is a loaded destination.
- `title`, `onTitle`, `titleLabel`, `titlePlaceholder`: an optional title for the whole batch; the field shows only with `onTitle`.
- `aside`: `{ lines, items, showLabel, hideLabel }` for what was left out, each line with an optional action and each item with a Put back button.
- `status`: a polite progress line.
- Words: `sendToLabel`, `nobodyLine`, `changeLabel`, `changeText`, `doneText`, `cancelLabel`, `cancelText`, `loadingWords`.

## Do and don't
**Do**
- Name the destination in words before the Send button.
- Keep every action a labelled button.

**Don't**
- Don't default the destination to the widest audience.
- Don't add per-item steps; this screen is one decision for the batch.

## Accessibility
- The summary is a header. Send, Change, Put back and the way out are labelled buttons at least `theme.minTarget` tall.
- The status line is a polite live region. Destinations are checkboxes with their members in the detail line.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 2.5.8 Target Size (Minimum); 3.3.2 Labels or Instructions; 3.3.6 Error Prevention (All); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Buttons
- Material 3: Buttons; Checkbox

Stories: `src/native/stories/BatchReview.stories.tsx` (Light, Dark).
