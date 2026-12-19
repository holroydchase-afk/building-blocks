# RangeBar

## What it is for
A read-only picture of an estimate inside a low to high span: a track with a tick at each end, a dot at the best estimate and words for all three. It does not pick a value (use `Slider`) and it is not amount done from zero (use `Progress`).

```tsx
import { RangeBar } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): names the bar for a screen reader. It is not drawn.
- `low` and `high` (required): the two ends. They are put in order, so either may come first. Equal ends put the dot in the middle. A number that is not finite draws the track alone and speaks only the label.
- `value`: the best estimate. It is clamped to the span for the dot and left out (or NaN) when there is none: no dot is drawn and the bar says "no best estimate".
- `lowLabel`, `highLabel`: words under the ends. Default: the number.
- `valueText`: words drawn and spoken for the estimate. Default: the rounded number. The dot sits at the unrounded value.
- `testID`.

## Do and don't
**Do**
- Give the ends units ("40 kWh") through `lowLabel` and `highLabel`.
- Say what the estimate is in `valueText` when a bare number is not enough.

**Don't**
- Don't use it for something the person can change.
- Don't rely on the dot alone: the end ticks and the words carry the same facts.

## Accessibility
One element named "`label`, between low and high, best estimate n", with a read-only value (min, max, now) and no adjustable role, so a screen reader does not offer to change it. It has no pressable part and nothing moves. End words wrap at large text sizes and never overlap. The dot is a ring that is a larger shape than the ticks, so the estimate never rests on colour alone; the track and ticks are 3:1 on the page in every theme and mode and the words are 4.5:1.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 1.4.4 Resize Text; 1.4.11 Non-text Contrast
- Apple HIG: Gauges

Stories: `src/native/stories/RangeBar.stories.tsx` (Light, Dark).
