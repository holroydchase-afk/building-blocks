// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-5 StatusAction: the fill and ink of each tone. Not exported from the package.
import { contrast, type Colors } from '../../tokens';

/** The ink with the most contrast on `fill`, from the page ink, the page colour and the accent's own ink. */
function inkOn(c: Colors, fill: string): string {
  return [c.ink, c.bg, c.accentInk].reduce((best, x) => (contrast(x, fill) > contrast(best, fill) ? x : best));
}

/**
 * start is the good (safe) colour, neutral the accent, and stop the page ink: a calm, solid dark (or light, in dark mode) round button, never red,
 * because stopping is a normal thing to do. An unknown tone is neutral. Words and an icon, not colour, say which is which.
 */
export function statusLook(tone: string, c: Colors): { fill: string; ink: string } {
  if (tone === 'start') return { fill: c.safe, ink: inkOn(c, c.safe) };
  if (tone === 'stop') return { fill: c.ink, ink: inkOn(c, c.ink) };
  return { fill: c.accent, ink: c.accentInk };
}
