# Loading

## What it is for
A spinner with words, so people know something is happening and what.

```tsx
import { Loading } from '@holroyd/building-blocks/native';
```

## Props
- `words` (required): what is loading ("Loading your list").

## Do and don't
**Do**
- Say what is loading in plain words.

**Don't**
- Don't show a spinner alone.
- Don't leave it on screen forever; follow it with a result or an error.

## Accessibility
The words are announced when Loading appears, and again when they change (not when it redraws with the same words). On iPhone that is an explicit announcement, because VoiceOver ignores live regions. On Android the spinner and its words sit in a polite live region, which TalkBack reads. On the web the words are written into one shared, visually hidden status region (role status, polite) a moment after it exists, so a browser screen reader reads them; Loading itself is not a live region there, so the words are read once. The words are drawn in the theme's muted colour, 4.5:1 or better on the page and on fills in every theme and mode.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum); 4.1.3 Status Messages
- Apple HIG: Progress indicators; Loading
- Material 3: Progress indicators

Stories: `src/native/stories/Loading.stories.tsx` (Light, Dark, EasyView).
