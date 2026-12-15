# EmptyState

## What it is for
A list with nothing in it says what to do next, with at most one verb button.

```tsx
import { EmptyState } from '@holroyd/building-blocks/native';
```

## Props
- `title` (required): a short heading.
- `line` (required): a sentence about what to do (muted; plain ink in Easy view).
- `button`: `{ label, onPress, busy?, text? }`. `label` is the spoken name, `text` the shorter visible word when it differs, `busy` shows progress and does not fire. If `text` is given and the label does not contain it, the accessible name becomes `text` (WCAG 2.5.3 Label in Name).
- `testID`.

## Do and don't
**Do**
- Make the button a verb ("Add an item").
- Leave out `button` when there is nothing to do.

**Don't**
- Don't use it for errors; use `ErrorState`.
- Don't set a fixed height; long words and large text wrap.

## Accessibility
The title is a header and the button is a tinted `Button` (labelled, at least `theme.minTarget` tall and wide: 44 pt as standard, 48 pt in Easy view; busy is reported to screen readers). Text scales with the phone's text size and stays 17 or more in Easy view.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.4 Resize Text; 2.5.3 Label in Name; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Buttons
- Material 3: Buttons

Stories: `src/native/stories/EmptyState.stories.tsx` (Light, Dark, EasyView, Busy).
