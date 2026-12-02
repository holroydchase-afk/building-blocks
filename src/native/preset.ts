// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A theme preset: the few numbers and choices a whole mode of the kit changes (type set, smallest tap target, roominess).
// Components read only theme.type, theme.minTarget and theme.roomy, never a preset's name.
import { BASE_TARGET } from './tokens';

export interface ThemePreset {
  name: string;
  /** Which named type set the theme uses. */
  type: 'standard' | 'easy';
  /** The smallest tap target in points. */
  minTarget: number;
  /** Roomier layout: bigger discs, longer labels, no muted secondary lines. */
  roomy: boolean;
}

/** The default: the standard type set, a 44 pt target, compact layout. */
export const STANDARD_PRESET: ThemePreset = Object.freeze({ name: 'standard', type: 'standard', minTarget: BASE_TARGET, roomy: false });

/** The preset as given if it is complete and sane, else STANDARD_PRESET (never throws). */
export function resolvePreset(p: unknown): ThemePreset {
  if (!p || typeof p !== 'object') return STANDARD_PRESET;
  const { name, type, minTarget, roomy } = p as Partial<ThemePreset>;
  if (type !== 'standard' && type !== 'easy') return STANDARD_PRESET;
  if (typeof minTarget !== 'number' || !Number.isFinite(minTarget) || minTarget < 1) return STANDARD_PRESET;
  if (typeof name !== 'string' || name === '') return STANDARD_PRESET;
  return { name, type, minTarget, roomy: roomy === true };
}
