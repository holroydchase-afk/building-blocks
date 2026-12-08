// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Media policy: ONE typed, deeply frozen, code-level object. There is no remote switch, no setter and no environment
// or storage lookup, so a changed server or setting cannot turn location on. How a rule changes: docs/media/policy-change.md
// (a privacy review, the owner's word for any keep or extract, a `version` bump and tests in the same change).
import { MediaError } from './errors';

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

const GROUPS: readonly FieldGroup[] = ['location', 'datetime', 'camera', 'orientation', 'software', 'makernote', 'xmp', 'icc', 'faces', 'other'];
/** Groups whose `keep` is never allowed: they identify a place, a device or a person. */
const NEVER_KEEP: readonly FieldGroup[] = ['location', 'camera', 'makernote', 'faces'];
const RULES: readonly string[] = ['strip', 'keep', 'extract'];
const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/**
 * Cleaning rules checked at runtime, since a type alone does not stop a cast, a spread or a JS caller: location, camera,
 * makernote and faces are never `keep`; every group has a known rule; a version, sizes and a quality that are real numbers.
 * Throws MediaError('UNSUPPORTED_POLICY'). The cleaner and verifier use this; it does not check freezing.
 */
export function assertCleaningRules(policy: MediaPolicy): void {
  const bad = (): never => { throw new MediaError('UNSUPPORTED_POLICY'); };
  const p = policy as unknown as Record<string, unknown> | null;
  if (!p || typeof p !== 'object') return bad();
  const fields = p['fields'] as Record<string, unknown> | undefined;
  if (!fields || typeof fields !== 'object') return bad();
  for (const g of GROUPS) {
    const rule = fields[g];
    if (typeof rule !== 'string' || !RULES.includes(rule)) return bad();
    if (rule === 'keep' && NEVER_KEEP.includes(g)) return bad();
  }
}

/** Everything the pipeline needs of a policy before it reads a file: deeply frozen, versioned, sane numbers, safe rules. */
export function assertPolicy(policy: MediaPolicy): void {
  const bad = (): never => { throw new MediaError('UNSUPPORTED_POLICY'); };
  const p = policy as unknown as Record<string, unknown> | null;
  if (!p || typeof p !== 'object' || !Object.isFrozen(p)) return bad();
  const version = p['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return bad();
  assertCleaningRules(policy);
  if (!Object.isFrozen(p['fields'])) return bad();
  const c = p['compression'] as Record<string, unknown> | undefined;
  if (!c || typeof c !== 'object' || !Object.isFrozen(c)) return bad();
  if (typeof c['enabled'] !== 'boolean' || c['format'] !== 'jpeg') return bad();
  if (c['long_edge'] !== 'original' && !positive(c['long_edge'])) return bad();
  const q = c['quality'];
  if (!positive(q) || q > 1) return bad();
  if (!positive(c['thumb_target_bytes']) || !positive(c['thumb_max_bytes'])) return bad();
}
