# Row

## What it is for
A layout view that lays children out in a row with a gap from the spacing tokens.

```tsx
import { Row } from '@holroyd/building-blocks/native';
```

## Props
- `gap`: a `SPACE` key (default `md`).
- `align`, `justify`, `wrap`, `children`, `testID`.

## Do and don't
**Do**
- Use it instead of hand-written margins.

**Don't**
- Don't give it a role or a label; it is layout only.

## Accessibility
`align` and `justify` take plain flex values (`alignItems` and `justifyContent`), such as `flex-start`, `center`, `flex-end`, `space-between`. In right-to-left languages only the direction flips ("flex-start" is the start side). No accessible role of its own. It uses `flexDirection: 'row'`, so it flips in right-to-left languages (only the direction). With `wrap`, children move to a new line instead of running past the edge of a narrow screen.

Standards:
- WCAG 2.2: 1.3.2 Meaningful Sequence; 1.4.10 Reflow
- Apple HIG: Layout

Stories: `src/native/stories/Row.stories.tsx` (Light, Dark, EasyView, LongWrapped320: a long wrapped Row at 320 pt width).
