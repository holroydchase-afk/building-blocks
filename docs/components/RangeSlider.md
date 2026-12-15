# RangeSlider

## What it is for
Pick a low and a high number in one range, such as a pay range or a size window, by dragging, tapping the track, swiping up or down with a screen reader, or the keyboard. For one number use `Slider`; for a read-only range use `RangeBar`.

```tsx
import { RangeSlider } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): drawn above the slider. The handles are spoken as `<label>, lowest` and `<label>, highest`.
- `low`, `high`, `onChange(low, high)`, `min`, `max` (required): a controlled pair. `onChange` fires only when a value really changes.
- `step`: default 1. Values snap to the grid counted from `min`.
- `minGap`: the least distance between the handles. Default: one `step`.
- `format`: `(n) => string`, a value in words ("$40K"). Drawn as `"<low> to <high>"` and spoken per handle. Default: the number.
- `disabled`: stays readable (ink text, 3:1 marks) and inert. `max <= min` also disables both handles.
- `testID`: the touch area is `${testID}`; parts are `-track`, `-fill`, `-low`, `-high`, `-low-thumb` and `-high-thumb`.

## Do and don't
**Do**
- Write `format` with the unit ("$40K", "12 px").
- Set `minGap` when a range narrower than some size makes no sense.

**Don't**
- Don't use it where exact entry matters; pair it with fields.
- Don't rely on the handle positions alone: both numbers are always drawn as text.

## Accessibility
Each handle is its own element with role `adjustable` (web: `slider`), `accessibilityValue` `{ min, max, now, text }` and `increment` / `decrement` actions that move by `step`. The low handle never passes `high - minGap`, and the high handle never goes below `low + minGap`. Each handle is at least `theme.minTarget` tall and wide. On the web the handles are focusable: Arrow keys move by `step` (mirrored in right-to-left), PageUp and PageDown by ten steps, Home and End to that handle's limit. A drag or tap moves the nearer handle. Invalid props are safe: `low > high` is swapped and values clamp into range. The gesture uses core `PanResponder`. Track, fill and handles are 3:1 against the page in every theme and mode.

Standards:
- WCAG 2.2: 1.4.11 Non-text Contrast; 2.1.1 Keyboard; 2.5.7 Dragging Movements; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Sliders
- Material 3: Sliders

Stories: `src/native/stories/RangeSlider.stories.tsx` (Light, Dark).
