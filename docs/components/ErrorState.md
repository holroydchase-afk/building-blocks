# ErrorState

## What it is for
Says a list or screen could not load, in plain words, with one "Try again" button. Nothing to dismiss: it goes away when a retry works. After a good retry the app should move focus to the content that loaded (or keep the message until it does), so a screen reader person is not left on a vanished button. Leave `title` out for the short version above a list that is still on the phone.

```tsx
import { ErrorState } from '@holroyd/building-blocks/native';
```

## Props
- `line` (required): what went wrong and what to do, in plain words.
- `onRetry` (required): called by the button.
- `title`: an optional heading above the line.
- `retryLabel`: the button's name and words (default "Try again").
- `testID`.
- `retrying`: the retry button is busy and presses are ignored. Only one alert node is exposed (the outer view).

## Do and don't
**Do**
- Say what the person can do next ("Check your connection").
- Pass your own words for other languages or a more specific verb ("Reload the list").

**Don't**
- Don't show technical codes or blame the person.
- Don't add a second button; one retry is enough.

## Accessibility
The block is an alert and a polite live region, so a screen reader announces it when it appears (iOS too). The words are one accessible group, as in `Notice`; the retry is its own reachable button beside them. The title is a header, the retry is a tinted `Button` (labelled, 44 pt; 48 pt with Easy view on). Text scales with the phone's text size and stays 17 or more in Easy view.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.4 Resize Text; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Feedback

Stories: `src/native/stories/ErrorState.stories.tsx` (Light, Dark, EasyView).
