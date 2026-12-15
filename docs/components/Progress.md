# Progress

## What it is for
A bar showing how far along something is, or a moving bar when the amount is not known. gluestack calls it `Progress`. For a bare spinner use `Spinner`; `Loading` needs words.

```tsx
import { Progress } from '@holroyd/building-blocks/native';
```

## Props
- `label` (required): what a screen reader says the bar is for. It is not drawn.
- `value`: 0 to 1, clamped. Leave it out (or pass NaN) when the amount is not known.
- `valueText`: words drawn under the bar and spoken as its value ("3 of 5"). Without it a known amount draws its percent.
- `tone`: `accent` (default), `good` or `danger`.
- `testID`.

## Do and don't
**Do**
- Give a `valueText` that says something useful ("3 of 5 files").
- Keep the state somewhere else too if it matters; the bar is a summary.

**Don't**
- Don't rely on the color of the bar; the words under it carry the number.

## Accessibility
Role `progressbar`, name = `label`, value min 0, max 100 and `now` (left out when not known), plus the `valueText`. The bar against its track is 3:1 in every theme and mode. The not-known bar slides back and forth; with Reduce Motion it stays still and the label still names it.

Standards:
- WCAG 2.2: 1.4.11 Non-text Contrast; 4.1.2 Name, Role, Value
- Apple HIG: Progress indicators
- Material 3: Progress indicators

Stories: `src/native/stories/Progress.stories.tsx` (Light, Dark).
