# Mosaic

## What it is for
A list of images as at most 4 rounded tiles: 1 alone in its own shape (4:5 to 3:2), 2 side by side, 3 = one wide and two squares, 4 or more = one wide and three squares, the last with a "+N" chip. The app draws the image, supplies the spoken words and handles the open.

## Props
- `items` (required): the list, each `{ id, width?, height? }`; `width` and `height` set the first tile's shape.
- `renderItem` (required): `renderItem(item, { index, wide, compact })` draws one item (`compact` is true for every tile after the wide one).
- `labelFor` (required): `labelFor(index, total, extra)` gives the tile's spoken name; it must say the extra count when extra > 0 (a dev build warns once per mount when it does not).
- `onOpen` (required): `onOpen(index)` gets the index in the full list.
- `onError`: `onError(index, error)` is called once per tile that fails to draw; a throwing `onError` is ignored, and a failed tile tries again when the items array or its item id changes.
- `testID`: on the outer view.

Shape maths: `mosaicShape`, `mosaicTiles`, `clampAspect`. Right-to-left order follows the row direction.

## Do and don't
**Do** give every item a unique `id`; duplicate ids are keyed by order of occurrence. **Don't** rely on a default wording; there is none.

## Accessibility
Each tile is a button named by `labelFor(index, total, extra)`. Each tile is at least `theme.minTarget` (44 pt, or 48 pt in Easy view) inside the aspect box (the parent can still be larger, never smaller than the content needs). A tile whose `labelFor` returns an empty string or throws is inert (not a button, so an unnamed button never exists; a dev build warns once) and its "+N" chip text stays readable. `clampAspect` treats negative, zero, NaN and infinite sizes as missing (4:3). A tile whose `renderItem` throws is replaced by an empty tile.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content; 2.5.8 Target Size (Minimum); 4.1.2 Name, Role, Value
- Apple HIG: Collections

Stories: `src/native/stories/Mosaic.stories.tsx` (Light, Dark, EasyView with 1, 2, 3, 4 and 9 items; OddAspect, LongCount with +1234, RightToLeft).
