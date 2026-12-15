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
The spinner and its words sit in a view marked as a polite live region. That does not make a screen reader announce the words when the spinner appears: VoiceOver ignores live regions, and the web reads a live region only when its text changes. A screen reader reads the words when it reaches them. The words are drawn in the theme's muted colour, 4.5:1 or better on the page and on fills in every theme and mode.

Standards:
- WCAG 2.2: 1.4.3 Contrast (Minimum)
- Apple HIG: Progress indicators; Loading
- Material 3: Progress indicators

Stories: `src/native/stories/Loading.stories.tsx` (Light, Dark, EasyView).
