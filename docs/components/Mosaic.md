# Mosaic

## What it is for
A list of images as at most 4 rounded tiles: 1 alone in its own shape (4:5 to 3:2), 2 side by side, 3 = one wide and two squares, 4 or more = one wide and three squares, the last with a "+N" chip. The app draws the image, supplies the spoken words and handles the open.

## Props
`items`, `renderItem`, `labelFor`, `onOpen`, `testID?`. Shape maths: `mosaicShape`, `mosaicTiles`, `clampAspect`.

`renderItem(item, { index, wide, compact })` draws one item (`compact` is true for every tile after the wide one). `labelFor(index, total, extra)` gives the spoken name; `onOpen(index)` gets the index in the full list. Right-to-left order follows the row direction.

## Do and don't
**Do** give every item a unique `id`. **Don't** rely on a default wording; there is none.

## Accessibility
Each tile is a button named by `labelFor(index, total, extra)`, at least 48 pt. A tile whose `labelFor` returns an empty string or throws is not a button, so an unnamed button never exists. `clampAspect` treats negative, zero, NaN and infinite sizes as missing (4:3). A tile whose `renderItem` throws is replaced by an empty tile.

Stories: `src/native/stories/Mosaic.stories.tsx` (Light, Dark, EasyView, with 1, 2, 3, 4 and 9 items).
