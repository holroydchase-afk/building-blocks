// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Shared by Select, Menu and Popover: where to put a layer next to its anchor, when a layer is anchored at all, and
// how to move focus. Not exported from the package.
import { useWindowDimensions } from 'react-native';
import { useTheme } from '../../theme';
import { SPACE } from '../../tokens';

export interface Rect { x: number; y: number; width: number; height: number }
export interface Size { width: number; height: number }
export type Placement = 'below' | 'above';
export type FocusTarget = 'trigger' | 'option' | 'search' | 'panel';

/** From this window width a tablet gets the anchored layer; narrower phones get a bottom sheet. */
export const ANCHORED_MIN_WIDTH = 768;

export interface LayerOptions {
  /** Space between the anchor and the layer. */
  gap?: number;
  /** Space kept between the layer and the screen's left, right, top and bottom edges. */
  margin?: number;
  /** Right-to-left: the layer's right edge lines up with the anchor's right edge. */
  rtl?: boolean;
  /** Which side to try first (default below). It still flips when that side has no room and the other has more. */
  prefer?: Placement;
}
export interface LayerPosition { left: number; top: number; placement: Placement; maxHeight: number }

/** Puts a layer of `layer` size next to `anchor` on a `screen`: below it, or above when it would leave the screen and there
 *  is more room above. The layer's start edge lines up with the anchor's; it is kept inside the left and right margin.
 *  `maxHeight` is the room on the chosen side, so a tall layer scrolls instead of leaving the screen. Pure. */
export function positionLayer(anchor: Rect, layer: Size, screen: Size, o: LayerOptions = {}): LayerPosition {
  const gap = o.gap ?? SPACE.xs;
  const margin = o.margin ?? SPACE.sm;
  const roomBelow = Math.max(0, screen.height - (anchor.y + anchor.height) - gap - margin);
  const roomAbove = Math.max(0, anchor.y - gap - margin);
  const fits = (room: number, other: number) => layer.height <= room || room >= other;
  const placement: Placement = o.prefer === 'above'
    ? (fits(roomAbove, roomBelow) ? 'above' : 'below')
    : (fits(roomBelow, roomAbove) ? 'below' : 'above');
  const maxHeight = placement === 'below' ? roomBelow : roomAbove;
  const top = placement === 'below' ? anchor.y + anchor.height + gap : anchor.y - gap - Math.min(layer.height, maxHeight);
  const start = o.rtl ? anchor.x + anchor.width - layer.width : anchor.x;
  const left = Math.max(margin, Math.min(start, screen.width - margin - layer.width));
  return { left, top, placement, maxHeight };
}

/** Moves focus to a node when it can take it (the web); never throws. `target` names where focus is going. */
export function focusNode(node: unknown, _target: FocusTarget): void {
  try { (node as { focus?: () => void } | null)?.focus?.(); } catch { /* a node that cannot focus is fine */ }
}

/** Asks a mounted node where it is in the window. Resolves nothing when the node cannot say. */
export function measureAnchor(node: unknown, done: (rect: Rect) => void): void {
  try {
    (node as { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null)
      ?.measureInWindow?.((x, y, width, height) => done({ x, y, width, height }));
  } catch { /* the layer stays where its fallback puts it */ }
}

/** True on the web and in a tablet-wide window: use the anchored layer. False on a phone: use a bottom sheet. */
export function useAnchored(): boolean {
  const { os } = useTheme();
  const { width } = useWindowDimensions();
  return os === 'web' || width >= ANCHORED_MIN_WIDTH;
}
