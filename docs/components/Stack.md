# Stack

## What it is for
A layout view that stacks children in a column with a gap from the spacing tokens.

```tsx
import { Stack } from '@holroyd/building-blocks/native';
```

## Props
- `gap`: a `SPACE` key (default `md`).
- `align`, `children`, `testID`.

## Do and don't
**Do**
- Nest it in a `Row`, or a `Row` in it.

**Don't**
- Don't give it a role or a label; it is layout only.

## Accessibility
`align` takes plain flex values (`alignItems`), such as `flex-start`, `center`, `flex-end`, `space-between`. In right-to-left languages only the direction flips ("flex-start" is the start side). No accessible role of its own. Children keep their reading order.

Standards:
- WCAG 2.2: 1.3.2 Meaningful Sequence
- Apple HIG: Layout

Stories: `src/native/stories/Stack.stories.tsx` (Light, Dark, EasyView).
