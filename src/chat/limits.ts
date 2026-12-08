// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Limits shared by the controller (what it stores and saves) and the registry (what it draws).

/** The largest component payload, serialised (UTF-8 bytes). Not configurable. */
export const MAX_PAYLOAD_BYTES = 8 * 1024;
/** The longest component kind name. */
export const MAX_KIND_LENGTH = 64;
/** The longest fallback text kept with a component part. */
export const MAX_FALLBACK_LENGTH = 500;

export function byteLength(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i += 1; } else n += 3;
  }
  return n;
}

/** True when a part with this kind and payload may be stored: a short kind and a payload that serialises to 8 KB or less. */
export function payloadAllowed(kind: unknown, payload: unknown): boolean {
  if (typeof kind !== 'string' || kind.length === 0 || kind.length > MAX_KIND_LENGTH) return false;
  try {
    const json = JSON.stringify(payload);
    return json !== undefined && byteLength(json) <= MAX_PAYLOAD_BYTES;
  } catch { return false; }
}
