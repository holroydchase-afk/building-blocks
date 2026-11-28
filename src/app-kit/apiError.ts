// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one error type a fake or real backend throws, so screens branch on a code and never on a message.

/** A backend failure with a stable code. `detail` is a short word the screen may show; never set it from a server reply. */
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
    public readonly detail?: string,
  ) {
    super(message ?? code);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'ApiError';
  }
}

/** True for an ApiError, including a copy made by another module instance (name 'ApiError' and a string code). Never throws. */
export function isApiError(e: unknown): e is ApiError {
  try {
    if (e instanceof ApiError) return true;
    if (typeof e !== 'object' || e === null) return false;
    const o = e as { name?: unknown; code?: unknown };
    return o.name === 'ApiError' && typeof o.code === 'string';
  } catch {
    return false;
  }
}

/** True when trying again may work: anything that is not an ApiError, or one whose code is in `retryCodes` (which replaces the default list). Never throws. */
export function isRetryable(e: unknown, retryCodes: readonly string[] = ['NETWORK', 'UNKNOWN', '54000']): boolean {
  if (!isApiError(e)) return true;
  try {
    return retryCodes.includes(e.code);
  } catch {
    return true;
  }
}
