# Banner

## What it is for
A full-width message that stays until the person closes it or the app removes it: a title, a sentence, four tones, one action and an optional Close. gluestack calls it `Alert`. For a short inline note use `Notice`; for a message that fades by itself use `Toast`.

```tsx
import { Banner } from '@holroyd/building-blocks/native';
```

## Props
- `text` (required): the message.
- `title`: a short heading above it.
- `tone`: `info` (default), `good`, `warning` or `danger`.
- `toneLabel`: replaces the tone's word ("Note", "Done", "Warning", "Problem").
- `action`: `{ label, onPress }`, one button.
- `onClose`: shows a Close button that calls it. The banner does not remove itself.
- `closeLabel`: the Close word (default "Close").

The action and Close are the same outlined button (no fill, a muted outline at 3:1 against the box), so both read as buttons in every theme and mode. It uses `Notice`'s box (soft fill, quiet edge, rounded corners) through a shared internal, so the two always look related.

## Do and don't
**Do**
- Write the problem and the next step in words.
- Keep one action.

**Don't**
- Don't rely on color: the tone word is always shown.
- Don't expect it to disappear on its own.

## Accessibility
One polite live region (`danger` is assertive) holds the tone word, title and text, so they are announced once. The tone word is drawn as well as spoken, so the tone is never colour alone. The action and Close are buttons outside it, labelled with their visible words, at least 44 pt. Text on every tone fill is 4.5:1 in every theme and mode.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 1.4.11 Non-text Contrast; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value; 4.1.3 Status Messages
- Apple HIG: Feedback

Stories: `src/native/stories/Banner.stories.tsx` (Light, Dark).
