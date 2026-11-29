# cleanVideo

## What it is for
`cleanVideo` cleans a QuickTime or MP4 file without re-encoding it. It keeps what playback needs (the file type, the movie header, the picture and sound tracks down to their sample tables) and turns every other box (user data, metadata, XMP, location, unknown boxes, timed-metadata and timecode tracks) into a `free` box of the same size with its contents zeroed, so no sample offset moves. Dates in the headers, the vendor code and the compressor name are zeroed, and bytes after the last box are zeroed. `verifyVideoClean` walks the result and throws if anything else is left. `videoMimeType` names the type from the brand.

## Usage
```ts
import { cleanVideo, verifyVideoClean, videoMimeType } from '@holroyd/building-blocks/media';

const clean = cleanVideo(bytes); // a copy; the input is never changed
verifyVideoClean(clean);
const mime = videoMimeType(clean); // 'video/quicktime' or 'video/mp4'
```

## Privacy note
Location (the iPhone key, the Android user data, a vendor trailer, a timed-metadata track), creation dates and software names do not survive, and the samples are byte for byte unchanged. Both functions fail closed: a file that cannot be parsed, has no single movie box, or has a cut-short movie or sample box throws `MediaError('UNREADABLE')` and returns nothing; a leftover group throws `META_LOCATION`, `META_DATETIME`, `META_SOFTWARE` or `META_OTHER`. Nothing about the file is put in an error.

## Do and don't
- Do call `verifyVideoClean` before anything leaves the device.
- Do check the length first (`checkVideo`); cleaning a large file reads all of it.
- Don't re-encode to "clean": it is not needed and loses quality.
- Don't send the input when cleaning throws.

## Security review changes (PS-R4 to PS-R9)
`wide` is kept only as its empty 8-byte header and `skip` only if zero; anything else becomes a zeroed `free` box. `ftyp` keeps a list of known brands (an unknown major brand becomes `isom`, unknown compatible brands are zeroed). `hdlr` keeps only its handler type (the name and reserved bytes are zeroed). Sample entries keep only known child boxes of the right shape; every other child becomes `free`. Every kept fixed-shape box (`mvhd`, `tkhd`, `mdhd`, the sample tables and so on) must be exactly as long as its own counts say, or the file is refused (`UNREADABLE`). `iods`, `tref`, `sdtp` and the sample group, subsample and auxiliary-info boxes are freed. A fragmented movie (`moof`, `mvex`, `sidx` and the like) is refused, because its samples sit outside the tables. Zeroing samples fails if the bytes to zero add up to more than the file (overlapping chunks). `processVideo` refuses a file over `MAX_VIDEO_BYTES` (256 MiB) before cleaning and cleans the buffer it read in place, so there is no second copy.
