# MenuLine

## What it is for
The thin line between two `MenuRow`s, inset to start where the words start (after the icon and its gap), like the phone's own Settings lists. Never full width. The inset grows with the phone's text size, like the icon.

```tsx
import { MenuLine, MenuRow } from '@holroyd/building-blocks/native';
```

## Props
- None: `MenuLine` takes no props. The inset follows the phone's text size and the colour is the theme's line colour.

## Do and don't
**Do** put one between rows, inside a `GroupedSection` only.
**Don't** use it as a general divider; its inset assumes a `MenuRow` above and below.

## Accessibility
Decorative: it has no role or label and takes no focus. Its colour is the theme's line colour in every theme and mode.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content
- Apple HIG: Lists and tables
- Material 3: Divider

Stories: `src/native/stories/MenuRow.stories.tsx` (shown between rows).
