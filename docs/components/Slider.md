# Slider

## What it is for
Pick a number in a range by dragging, tapping the track, swiping up or down with a screen reader, or the keyboard. gluestack calls it `Slider`. For a read-only amount use `Progress`.

```tsx
import { Slider } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): drawn above the slider and spoken as its name.
- `value`, `onChange`, `min`, `max` (required): a controlled number. `onChange` fires only when the snapped value changes.
- `step`: default 1. Values snap to the nearest step counted from `min`.
- `valueText`: `(n) => string`, the value in words ("40 percent"). Drawn at the right and spoken. Default: the number.
- `disabled`: stays readable (ink text, 3:1 marks) and inert.
- `testID`: parts are `${testID}-track`, `-fill` and `-thumb`.

## Do and don't
**Do**
- Write `valueText` with the unit ("40 percent", "3 of 10 pages").
- Pick a `step` that makes sense for the thing, so a tap lands on a useful value.

**Don't**
- Don't use it where exact entry matters (an amount of money); pair it with a field.
- Don't rely on the thumb position alone: the number is always drawn as text.

## Accessibility
One element with role `adjustable` (web: `slider`), name = `label`, `accessibilityValue` `{ min, max, now, text }` and `increment` / `decrement` actions (swipe up or down on VoiceOver and TalkBack) that move by `step` and clamp. The touch area is the full width and at least `theme.minTarget` tall. On the web the slider is focusable: Arrow keys move by `step` (Right and Up add; Left and Down subtract, mirrored in right-to-left), PageUp and PageDown by ten steps, Home and End to the ends. The gesture uses core `PanResponder` (no gesture-handler) and right-to-left layouts flip the direction. Track, fill and thumb are 3:1 against the page in every theme and mode.

Standards:
- WCAG 2.2: 1.4.11 Non-text Contrast; 2.1.1 Keyboard; 2.5.7 Dragging Movements; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Sliders
- Material 3: Sliders

Stories: `src/native/stories/Slider.stories.tsx` (Light, Dark).
