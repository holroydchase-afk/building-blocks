# Mosaic

## What it is for
(Skeleton, to be written by the engineer.) A list of images as at most 4 rounded tiles: 1 alone in its own shape (4:5 to 3:2), 2 side by side, 3 = one wide and two squares, 4 or more = one wide and three squares, the last with a "+N" chip. The app draws the image, supplies the spoken words and handles the open.

## Props
`items`, `renderItem`, `labelFor`, `onOpen`, `testID?`. Shape maths: `mosaicShape`, `mosaicTiles`, `clampAspect`.

## Do and don't
**Do** give every item a unique `id`. **Don't** rely on a default wording; there is none.

## Accessibility
Each tile is a button named by `labelFor(index, total, extra)`, at least 48 pt. A tile whose `renderItem` throws is replaced by an empty tile.

Stories: `src/native/stories/Mosaic.stories.tsx` (Light, Dark, EasyView, with 1, 2, 3, 4 and 9 items).
