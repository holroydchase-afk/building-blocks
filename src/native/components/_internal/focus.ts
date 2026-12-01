// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Focus plumbing shared by components that open over the screen or move focus between their own parts (Modal, Tabs).
// Not exported from the package. Everything here is a quiet no-op where it does not apply (phones have no document).
import { AccessibilityInfo, findNodeHandle } from 'react-native';

type Focusable = { focus?: () => void };
type Doc = { activeElement?: Focusable | null; body?: { style: { overflow: string } } };
const doc = (): Doc | undefined => (globalThis as { document?: Doc }).document;

/** Moves focus to a node: the DOM focus on the web, the screen reader's focus on a phone. Safe with null or anything else. */
export function focusInto(node: unknown): void {
  if (!node) return;
  const n = node as Focusable;
  if (doc()) { n.focus?.(); return; }
  let handle: number | null | undefined = null;
  try { handle = findNodeHandle(node as never); } catch { /* not a mounted node */ }
  if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  else n.focus?.();
}

/** Remembers what had focus (web only) and returns a function that gives it back. */
export function rememberOpener(): () => void {
  const opener = doc()?.activeElement ?? null;
  return () => { if (opener && typeof opener.focus === 'function') opener.focus(); };
}

/** Stops the page behind from scrolling (web only) and returns a function that puts the old value back. */
export function lockBodyScroll(): () => void {
  const body = doc()?.body;
  if (!body) return () => {};
  const before = body.style.overflow;
  body.style.overflow = 'hidden';
  return () => { body.style.overflow = before; };
}

/** The Tab key inside a trap of `count` controls where `active` has focus (-1 when focus is on the container itself):
 *  the index to move to when the key must wrap, or null to let the browser move focus as usual. */
export function nextTabIndex(count: number, active: number, shift: boolean): number | null {
  if (count <= 0) return null;
  if (active < 0) return shift ? count - 1 : 0;
  if (shift && active === 0) return count - 1;
  if (!shift && active === count - 1) return 0;
  return null;
}
