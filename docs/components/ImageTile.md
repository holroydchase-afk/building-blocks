# ImageTile

## What it is for
One rounded tile that holds an image the app draws: 16 pt corners, a soft shadow in light mode, clipped content and an optional solid dark "+N" chip. The building block of `Mosaic`.

## Props
`children`, `onPress?`, `label`, `extra?`, `compact?`, `testID?`.

## Do and don't
**Do** pass `label` as the spoken name. **Don't** put a dark wash over the content; the chip is solid. `compact` is only a hint for what the app draws inside; the tile itself looks the same. The tile fills the space its parent gives it (the parent sets the shape), and is never under 48 pt.

## Accessibility
Role `button` only with `onPress`, named by `label`, at least 48 pt. The chip scales up to `LABEL_SCALE_CAP` and is 7:1 against white.

Stories: `src/native/stories/ImageTile.stories.tsx` (Light, Dark, EasyView).
