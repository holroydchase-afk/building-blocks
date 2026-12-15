# Rating

## What it is for
A row of marks showing a value out of a few ("4 of 5"), either read-only (a review score) or tappable (asking for one). gluestack has no single equivalent; apps usually build it from icons.

```tsx
import { Rating } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): what is rated. Drawn, and the accessible name.
- `value` (required): 0 to `max`, rounded and clamped. NaN counts as 0.
- `onChange`: leave it out (or set `readOnly`) for a display-only rating.
- `max`: default 5.
- `readOnly`.
- `allowClear`: pressing the current value, or decrementing from 1, sets 0. Default: a rating cannot be cleared.
- `testID`.

## Do and don't
**Do**
- Keep the label short; the value is always drawn as words ("4 of 5") beside the marks.

**Don't**
- Don't use it for more than about ten marks; more than six split into even rows (10 marks are two rows of five, never a lone mark), but a Slider is a better fit.

## Accessibility
Read-only is one element, role `image`, named "label, 4 of 5". On iOS and Android, interactive is an `adjustable` group named by the label (increment and decrement actions, value "4 of 5") whose marks are each a button named "3 of 5" and at least `theme.minTarget` square. On the web, interactive is a radio group named by the label whose marks are each a radio named "3 of 5", checked when it is the current value. Only the checked mark (or the first, when the value is 0) is in the tab order. Arrow Right and Arrow Up pick the next mark, Arrow Left and Arrow Down the previous one (down to 0 only with `allowClear`), Home and End the first and last mark, with no wrap, and focus moves to the mark picked. Space picks the focused mark, Enter presses it, and a focused mark shows the focus ring. Filled and empty differ by fill and by outline (the outline is always drawn at 3:1 on the page), never by color alone. Marks sit in at most six per row and split into even rows past that, so a 320 pt phone never orphans a mark.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 1.4.1 Use of Color; 1.4.11 Non-text Contrast; 2.1.1 Keyboard; 2.5.8 Target Size (Minimum)
- Apple HIG: Rating indicators

Stories: `src/native/stories/Rating.stories.tsx` (Light, Dark).
