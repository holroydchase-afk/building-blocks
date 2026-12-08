# media/expo

## What it is for
The Expo adapters for the media layer, one entry: `@holroyd/building-blocks/media/expo`. They plug Expo's native pieces into the pure core (`./media`), which never loads them.
- `expoManipulator`: the `Manipulator` over expo-image-manipulator. `load` decodes with the EXIF rotation applied; `render` writes a fresh JPEG and lets go of the native ref it made for the output, on success and when saving fails; `release` lets go of the ref `load` made (the pipeline calls it on success and on error).
- `makePoster(videoUri, atMs)`: one frame of a video as a local JPEG, via expo-video and expo-image-manipulator. The frame, the image ref and the player are released in `finally` blocks. It returns `null` when no frame comes back and on the web (expo-video cannot make thumbnails there yet). It never logs, so a uri cannot reach a console.
- `pickSome` and `pickMany`: see [pick.md](./pick.md).

## Usage
```ts
import { prepareItem } from '@holroyd/building-blocks/media';
import { expoManipulator, makePoster, pickSome } from '@holroyd/building-blocks/media/expo';

const picked = await pickSome({ limit: 10, videos: true });
if ('items' in picked) {
  for (const item of picked.items) {
    const out = await prepareItem(item, { manipulator: expoManipulator, makePoster, readBytes, placeholderPoster });
  }
}
```

## Setup
Four optional peer packages, all `~58.0.0` (Expo SDK 58): `expo-image-manipulator`, `expo-image-picker`, `expo-media-library`, `expo-video`. Install the ones you import. The media library is imported from `expo-media-library/legacy` (checked against 58.0.14: SDK 57 moved `getAlbumAsync`, `getPermissionsAsync` and `getAssetInfoAsync` there, and the package root no longer has them at runtime).

## Do and don't
- Do pass your own `limit`; the library has no default and no cap.
- Do treat `makePoster` returning `null` as "use the placeholder".
- Don't import this entry from the core or from a web-only bundle without the four peers.
- Don't add logging here: the adapters see file uris.
