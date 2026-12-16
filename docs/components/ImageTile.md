# ImageTile

## What it is for
One rounded tile that holds an image the app draws: 16 pt corners, a soft shadow in light mode, clipped content and an optional solid dark "+N" chip. The building block of `Mosaic`.

## Props
- `children`: what the app draws inside the tile (usually an image); clipped to the rounded corners.
- `onPress`: makes the whole tile one button.
- `label` (optional, but always pass it with `onPress`): the spoken name. The types do not enforce it: with `onPress` and no label (or a blank one) the button is named "Open" and a dev build warns once. With `onPress` it names the button; without it, it makes the tile one image stop. With neither, the tile is decorative.
- `extra`: a number above 0 draws a solid dark "+N" chip in the bottom corner.
- `compact`: a hint for what the app draws inside; the tile itself looks the same.
- `disabled` (with `onPress`): the tile says it is disabled to screen readers, ignores presses and shows no pressed dim. The image and chip are never faded, so the picture stays fully readable.
- `testID`.

## Do and don't
**Do** pass `label` as the spoken name, always with `onPress`; a tile with no label is decorative. **Don't** put a dark wash over the content; the chip is solid. `compact` is only a hint for what the app draws inside; the tile itself looks the same. The tile fills the space its parent gives it (the parent sets the shape), and is never under 44 pt (48 pt with Easy view on): that is a minimum inside the aspect box the parent sets (the parent can still be larger, never smaller than the content needs).

## Accessibility
Role `button` with `onPress`, named by `label`; pass `label` with every `onPress`, because without one the button is only named "Open" (English, and it does not say what opens) and a dev build warns once. Without `onPress`, a `label` makes it one image stop (role `image`, named by `label`; the chip text is not a separate stop); with neither it is a plain decorative view. At least 44 pt minimum (48 pt with Easy view on). The chip is one line, never wider than the tile, has a light hairline so it reads on dark images, and scales up to `LABEL_SCALE_CAP` and is 7:1 against white.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 1.4.3 Contrast (Minimum); 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Image views

Stories: `src/native/stories/ImageTile.stories.tsx` (Light, Dark, EasyView).
