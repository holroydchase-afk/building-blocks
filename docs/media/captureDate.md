# captureDate

## What it is for
Reads when an image was taken, on the device. Order: the EXIF date (with its offset if present; without one it is the device's local time, or the zone you inject), then the asset's creation time, then null. A date more than a day ahead (a bad camera clock) is skipped, so an item never lands in a year that has not happened. `captureInfo` gives `{ takenAt, dayKey }`; `takenAtFromAsset` gives only the ISO instant. Nothing else from the EXIF leaves the function, and the policy strips the date from the file itself.

## Usage
```ts
import { captureInfo, takenAtFromAsset } from '@holroyd/building-blocks/media';

const info = captureInfo({ exif, creationTime }, { timeZone: 'America/New_York' });
// { takenAt: '2026-07-04T23:15:00.000Z', dayKey: '2026-07-04' } or null
const takenAt = takenAtFromAsset({ exif });
```

## Do and don't
- Do read the date before cleaning and keep only the ISO instant and the day key.
- Do inject `timeZone` in tests so results do not depend on the machine.
- Don't send the raw EXIF object anywhere.
- Don't trust a missing result as "now": null means no usable date.
