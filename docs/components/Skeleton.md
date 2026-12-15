# Skeleton

## What it is for
A quiet placeholder shape shown where content will appear, so a screen does not jump when it loads. gluestack calls it `Skeleton`.

```tsx
import { Skeleton } from '@holroyd/building-blocks/native';
```

## Props
- `variant`: `text` (default), `rect` or `round`.
- `lines`: for `text`, how many lines (at least 1). The last of several lines is shorter.
- `width`, `height`: sizes. `round` is a disc from `width` or `height` (default `theme.minTarget`); `rect` defaults to the full width and twice `theme.minTarget` tall.
- `testID`.

## Do and don't
**Do**
- Say "Loading" some other way: show a `Spinner`, `Loading` or a live region on the screen. A skeleton alone tells a screen reader nothing.
- Match the shape of what will load (text lines, a round avatar, a picture box).

**Don't**
- Don't use it as the only loading signal.
- Don't keep it on screen after an error; show an error state.

## Accessibility
Hidden from the accessibility tree, no role and no words. It pulses slowly (one loop for the whole block); with Reduce Motion it stays still. Text lines are as tall as the body size times the phone's text scale, with the body's leading between them, so a placeholder takes the room the real text will.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 2.2.2 Pause, Stop, Hide
- Apple HIG: Loading

Stories: `src/native/stories/Skeleton.stories.tsx` (Light, Dark).
