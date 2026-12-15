# ScreenHeader

## What it is for
The large title at the top of a screen that folds into a compact bar when the screen scrolls.

```tsx
import { ScreenHeader } from '@holroyd/building-blocks/native';
```

## Props
- `title` (required), `subtitle`.
- `folded`: true shows the compact bar (headline style, at least 44 tall, solid page background).
- `testID`.

## Do and don't
**Do**
- Pass `folded` from the scroll position.

**Don't**
- Don't add a second heading on the same screen.

## Accessibility
The title is a level-1 header in both states. The subtitle hides when folded. Folding crossfades the title (its opacity never drops below 0.5), unless the phone's Reduce Motion is on; then the new state is there at once. Easy view uses the Easy sizes (17 or more). Text scales with the phone's text size; no fixed height.

Standards:
- WCAG 2.2: 1.3.1 Info and Relationships; 1.4.4 Resize Text; 2.3.3 Animation from Interactions
- Apple HIG: Navigation bars
- Material 3: Top app bar

Stories: `src/native/stories/ScreenHeader.stories.tsx` (Light, Dark, EasyView).
