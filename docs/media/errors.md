# errors

## What it is for
`MediaError` is the one error the media layer throws. It carries a `code` and a fixed message looked up from that code. There is no way to give it another message, so no uri, caption, name or bytes can ride along, and an app can report it as it is. Whatever a dependency throws (a file reader, the image encoder) is replaced by `UNREADABLE`, because its own text can hold a uri.

Codes: `UNREADABLE` (the file cannot be parsed, has no image data, or a dependency failed: fails closed), `META_LOCATION`, `META_DATETIME`, `META_CAMERA`, `META_ORIENTATION`, `META_SOFTWARE`, `META_MAKERNOTE`, `META_XMP`, `META_FACES`, `META_OTHER` (a group the policy strips survived cleaning), `UNSUPPORTED_POLICY` (compression off or a format other than JPEG) and `VIDEO_TOO_LONG` (no known length, a negative one, or over 60 seconds).

## Usage
```ts
import { MediaError, prepareItem } from '@holroyd/building-blocks/media';

try {
  const out = await prepareItem(item, deps);
} catch (e) {
  if (e instanceof MediaError && e.code === 'VIDEO_TOO_LONG') showTooLong();
  else showCouldNotUse(); // never show or log item.uri or item.caption next to it
}
```

## Do and don't
- Do branch on `e.code`. Do keep the thrown value as it is: it is safe to report.
- Don't build the message yourself or add a uri, caption or file name to it.
- Don't catch and send on the bytes of a file that failed: nothing is returned when a step throws.
