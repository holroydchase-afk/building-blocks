# MediaCache

## What it is for
Viewing encrypted media: ask your `MediaSource` for a grant (URLs plus a key per item), fetch ciphertext, decrypt in memory, return a `data:` URI. With `disk`, ciphertext is also kept on the phone (keys in a keychain-backed store) so a seen item opens instantly and offline. A video is decrypted into a short-lived file for the player and deleted when the player closes.

## Usage
```ts
import { MediaCache } from '@holroyd/building-blocks/media-cache';
import { createFileFolder, createSecureSessionStorage } from '@holroyd/building-blocks/platform';

const cache = new MediaCache(
  { signView: (id) => api.signView(id), getObject: (url) => api.getObject(url) },
  {
    disk: {
      store: createFileFolder({ folder: 'media', accepts: /^[A-Za-z0-9-]+\.(thumb|display)$/ })!,
      keys: createSecureSessionStorage(),
      userId,
      keyPrefix: 'myapp.mediaKeys.v1',
    },
    videoFiles: createFileFolder({ folder: 'video', accepts: /^[A-Za-z0-9-]+\.mp4$/ }),
    notFound: () => new MyApiError('P0002'),
  },
);
const src = await cache.uri(parentId, mediaId, 'thumb');
await cache.prune(new Set(idsStillShown)); // after the list changes
await cache.clearDisk();                    // at sign-out
```

## Do and don't
**Do**
- Pass a keychain-backed `keys` store and a strict name rule on the folder.
- Call `clearDisk()` at sign-out and `releaseVideo(id)` when the player closes.
- Pass an `AbortSignal` to `videoUri` for a quiet, scroll-driven video.

**Don't**
- Never pass plain app storage as `keys`.
- Don't log URLs, keys or captions.

## Security note
Kept files are ciphertext only. The keys never go anywhere but `keys`. A decrypted video file is deleted on release, on abort (even mid-write) and at sign-out. On the web pass no `disk`: a shared computer keeps nothing.
