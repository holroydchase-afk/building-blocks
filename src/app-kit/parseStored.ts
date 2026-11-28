// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
/** A type guard, or anything with a zod-style `safeParse` (no zod dependency here). */
export type Schema<T> = ((v: unknown) => v is T) | { safeParse(v: unknown): { success: true; data: T } | { success: false } };

/** Reads stored JSON safely. Returns `fallback` for a missing or empty value, bad JSON, a value the schema
 *  rejects, or a schema that throws. Never throws. */
export function parseStored<T>(raw: string | null | undefined, schema: Schema<T>, fallback: T): T {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof schema === 'function') return schema(value) ? value : fallback;
    const r = schema.safeParse(value);
    return r.success ? r.data : fallback;
  } catch {
    return fallback;
  }
}
