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
No accessible role of its own. It uses `flexDirection: 'row'`, so it flips in right-to-left languages.

Stories: `src/native/stories/Row.stories.tsx` (Light, Dark, EasyView).
