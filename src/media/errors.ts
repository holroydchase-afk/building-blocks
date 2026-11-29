// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one error the media layer throws: a code and a fixed message. Nothing a caller passes (a uri, a caption, a name,
// bytes) and nothing a dependency throws can ride along, so an app may report the error as it is.

export type MediaErrorCode =
  | 'UNREADABLE' | 'META_LOCATION' | 'META_DATETIME' | 'META_CAMERA' | 'META_ORIENTATION' | 'META_SOFTWARE'
  | 'META_MAKERNOTE' | 'META_XMP' | 'META_FACES' | 'META_OTHER' | 'UNSUPPORTED_POLICY' | 'VIDEO_TOO_LONG';

const MESSAGES: Record<MediaErrorCode, string> = {
  UNREADABLE: 'media could not be read',
  META_LOCATION: 'location data survived cleaning',
  META_DATETIME: 'date data survived cleaning',
  META_CAMERA: 'camera data survived cleaning',
  META_ORIENTATION: 'orientation data survived cleaning',
  META_SOFTWARE: 'software data survived cleaning',
  META_MAKERNOTE: 'maker data survived cleaning',
  META_XMP: 'extended data survived cleaning',
  META_FACES: 'face data survived cleaning',
  META_OTHER: 'other data survived cleaning',
  UNSUPPORTED_POLICY: 'media policy setting not supported',
  VIDEO_TOO_LONG: 'video is too long or has no known length',
};

export class MediaError extends Error {
  readonly code: MediaErrorCode;
  /** The message is looked up from the code; there is no way to give another one. */
  constructor(code: MediaErrorCode) {
    super(MESSAGES[code] ?? MESSAGES.UNREADABLE);
    Object.setPrototypeOf(this, new.target.prototype);
    this.code = code;
  }
}
// On the prototype, so `name` is not an own field and an error serialises as `{ code }` only.
Object.defineProperty(MediaError.prototype, 'name', { value: 'MediaError', writable: true, configurable: true });

/** Runs a step that calls a dependency (a file reader, the image encoder): a MediaError passes, anything else becomes UNREADABLE, since its text can hold a uri. */
export async function guarded<T>(step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (e) {
    throw e instanceof MediaError ? e : new MediaError('UNREADABLE');
  }
}
