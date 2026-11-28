# ListRow

## What it is for
A row for a list: a title, an optional subtitle, leading icon, value, badge and chevron. With `onPress` the whole row is one button; without it, plain text.

```tsx
import { ListRow } from '@holroyd/building-blocks/native';
```

## Props
- `title` (required), `subtitle`, `value`.
- `leading`: an `Icon` (`{ sf, md }`) or any node.
- `badge`: `BadgeProps` (`count`, `label`, `tone`).
- `chevron`, `onPress`, `selected`, `testID`.

## Do and don't
**Do**
- Group rows in a `GroupedSection` with `MenuLine` between them.
- Let long words wrap.

**Don't**
- Don't draw a separator in the row; that is `MenuLine`'s job.
- Don't use `selected` as the only sign of choice on its own; it also looks different.

## Accessibility
With `onPress` it is a button, at least 48 pt tall (60 in Easy view), named "title, subtitle, value, badge label" in that order, missing parts skipped. Without it, no button role and the badge keeps its own label. Text scales and stays 17 or more in Easy view; the row has no fixed height.

Stories: `src/native/stories/ListRow.stories.tsx` (Light, Dark, EasyView).
