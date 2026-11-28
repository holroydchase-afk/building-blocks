// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Media policy: ONE typed, deeply frozen, code-level object. There is no remote switch, no setter and no environment
// or storage lookup, so a changed server or setting cannot turn location on. How a rule changes: docs/media/policy-change.md
// (a privacy review, the owner's word for any keep or extract, a `version` bump and tests in the same change).

/** What happens to one group of fields in the file. `extract` = read into a field of the caller's own, strip from the file. */
export type FieldRule = 'strip' | 'keep' | 'extract';

/** Field groups. Anything not named (IPTC, COM, unknown APPn) is `other`. */
export type FieldGroup =
  | 'location' | 'datetime' | 'camera' | 'orientation' | 'software'
  | 'makernote' | 'xmp' | 'icc' | 'faces' | 'other';

export interface MediaPolicy {
  /** Bump on every change. */
  readonly version: number;
  readonly fields: { readonly [G in FieldGroup]: FieldRule };
  readonly compression: {
    /** `false` ("clean the original") is not built; the pipeline refuses it (UNSUPPORTED_POLICY) rather than guess. */
    readonly enabled: boolean;
    /** JPEG only: the image encoders available in Expo Go cannot write HEIC. */
    readonly format: 'jpeg';
    /** Long edge in px, or `'original'` for full size. */
    readonly long_edge: number | 'original';
    /** 0..1 */
    readonly quality: number;
    readonly thumb_target_bytes: number;
    readonly thumb_max_bytes: number;
  };
}

export const MEDIA_POLICY: MediaPolicy = Object.freeze({
  version: 1,
  fields: Object.freeze({
    // Default strip. Changing it needs the owner's word and a privacy review (docs/media/policy-change.md).
    location: 'strip',
    datetime: 'extract', // the capture date is read by captureDate and never left in the file
    camera: 'strip', // serial numbers fingerprint one device
    orientation: 'strip', // baked into the pixels by the decoder
    software: 'strip',
    makernote: 'strip', // incl. Apple's Live content ID
    xmp: 'strip',
    icc: 'keep', // keep the image's own colour profile
    faces: 'strip',
    other: 'strip',
  } as const),
  compression: Object.freeze({
    enabled: true,
    format: 'jpeg',
    long_edge: 2048,
    quality: 0.82,
    thumb_target_bytes: 40_000,
    thumb_max_bytes: 48_000,
  } as const),
});
