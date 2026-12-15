# FactorMeter

## What it is for
A labelled list of scored bars on one shared scale: each row has a label, a bar, its number and an optional note. It compares several things at a glance. It is read-only. For a single bar of progress use `Progress`; for an estimate inside a span use `RangeBar`.

```tsx
import { FactorMeter } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): names the list and is drawn above it.
- `factors` (required): `{ key, label, score, max?, note? }[]`, drawn in order. `key` must be unique.
- `max`: the top of the shared scale. Default 100. A value that is not above 0 falls back to 100.
- A factor's `max` overrides the list `max` for that row.
- A factor's `score` is clamped to 0 to its max. Missing or NaN draws an empty bar and the words "No score".
- A factor's `note`: a muted line under the bar that wraps. An empty note draws nothing.
- `testID`.

## Do and don't
**Do**
- Keep every row on the same scale so equal scores look equal.
- Use a note to say why, not to repeat the number.

**Don't**
- Don't draw a total or an average from these; the meter does not add them up.
- Don't use it for something the person can press or change.

## Accessibility
A list named by `label`; each row is a list item holding one progress bar named "`label`, 72 of 100" (with the note after a full stop, or "no score"). The number is always drawn as text beside the bar, so colour is never the only signal. The number shown and spoken is the clamped score rounded; the bar is drawn from the unrounded score, so 72.5 shows 73 on a bar 72.5 percent wide. Labels wrap at large text sizes and nothing has a fixed height. Nothing animates. The track is 3:1 on the page in every theme and mode, the bar 3:1 on the track, and the words 4.5:1.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 1.4.11 Non-text Contrast; 4.1.2 Name, Role, Value
- Apple HIG: Progress indicators
- Material 3: Progress indicators

Stories: `src/native/stories/FactorMeter.stories.tsx` (Light, Dark).
