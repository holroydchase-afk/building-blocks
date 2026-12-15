# BatchReview

## What it is for
The one review screen before a bulk pick sends: a summary, who it goes to (picked once for the whole batch, in words), an optional title, anything that was set aside with a button to bring it back, then Send and a way out. The app chooses the default destination, so nothing is sent to everyone silently.

```tsx
import { BatchReview } from '@holroyd/building-blocks/native';
```

## Props
- `summary` (required): the screen's header, such as "48 items from 3 days".
- `notes`: short lines under the summary, such as what was skipped.
- `empty`: nothing to send. Only the summary and a Go back button show.
- `destinations` (required): who it can go to, `{ id, name, detail }`; `null` while loading.
- `chosen` (required): the ids picked. With none chosen the choices start open.
- `onToggle` (required): `onToggle(id)` picks or unpicks a destination.
- `onSend` (required): called by Send. Send is off until every chosen id is a loaded destination.
- `onCancel` (required): called by the way out.
- `busy` (required): shows Send as busy while it sends.
- `sendLabel` (required): the Send button's name.
- `title`: the batch's optional title.
- `onTitle`: called as the title is typed; the title field shows only with it.
- `titleLabel`: the title field's label (default "Title (optional)").
- `titlePlaceholder`: the title field's placeholder.
- `aside`: `{ lines, items, showLabel, hideLabel }` for what was left out, each line with an optional action and each item with a Put back button.
- `status`: a polite progress line.
- `sendToLabel`: the words before the chosen names (default "Send to").
- `nobodyLine`: the line shown while nobody is chosen.
- `changeLabel`: the Change button's name (default "Change who these go to").
- `changeText`: the Change button's words (default "Change").
- `doneText`: the Change button's words while the choices are open (default "Done choosing").
- `cancelLabel`: the way out's name (default "Don't send these").
- `cancelText`: the way out's words (default "Don't send").
- `loadingWords`: shown while destinations load (default "Loading…").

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
