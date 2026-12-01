# Rating

## What it is for
A row of marks showing a value out of a few ("4 of 5"), either read-only (a review score) or tappable (asking for one). gluestack has no single equivalent; apps usually build it from icons.

```tsx
import { Rating } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): what is rated. Drawn, and the accessible name.
- `value`: 0 to `max`, rounded and clamped. NaN counts as 0.
- `onChange`: leave it out (or set `readOnly`) for a display-only rating.
- `max`: default 5.
- `readOnly`.
- `allowClear`: pressing the current value, or decrementing from 1, sets 0. Default: a rating cannot be cleared.
- `testID`.

## Do and don't
**Do**
- Keep the label short; the value is always drawn as words ("4 of 5") beside the marks.

**Don't**
- Don't use it for more than about ten marks; they wrap, but a Slider is a better fit.

## Accessibility
Read-only is one element, role `image`, named "label, 4 of 5". Interactive is an `adjustable` group (increment and decrement actions, value "4 of 5") whose marks are each a button named "3 of 5" and at least `theme.minTarget` square. Filled and empty differ by fill and by outline (the outline is always drawn at 3:1 on the page), never by color alone. Marks wrap on a narrow screen. On web each mark takes the focus ring and Enter or Space.

Stories: `src/native/stories/Rating.stories.tsx` (Light, Dark).
