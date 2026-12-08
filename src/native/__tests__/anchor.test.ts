// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-1.3 / CG-8 shared internals (SPEC-COMPONENT-GAPS batch P3): components/_internal/anchor.ts and listKeys.ts, pure functions.
// Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// anchor.ts:   positionLayer(anchor: Rect, layer: Size, screen: Size, opts?: { gap?, margin?, rtl? }) -> { left, top, placement: 'below' | 'above', maxHeight }
//              below the anchor by default (gap between them); flips above when the layer would leave the screen AND there is more room above;
//              the layer is clamped inside `margin` on the left and right; maxHeight is the room left on the chosen side (a tall layer scrolls);
//              the layer's start edge lines up with the anchor's start edge (left, or right in `rtl`).
//              focusNode(node, target) moves focus when the node can (web); never throws; target is 'trigger' | 'option' | 'search'.
//              ANCHORED_MIN_WIDTH: the window width from which a tablet gets the anchored layer instead of a sheet.
// listKeys.ts: moveActive(key, active, disabled[]) -> next index | null (ArrowDown/ArrowUp/Home/End skip disabled, no wrap, null for other keys);
//              typeAhead(buffer, labels[], disabled[], from) -> index | -1 (first enabled label starting with the buffer, searching after `from`, wrapping).
import * as anchor from '../components/_internal/anchor';
import * as keys from '../components/_internal/listKeys';

const SCREEN = { width: 400, height: 800 };
const pos = (a: Partial<{ x: number; y: number; width: number; height: number }>, layer = { width: 200, height: 200 }, o?: object) =>
  anchor.positionLayer({ x: 20, y: 100, width: 200, height: 50, ...a }, layer, SCREEN, o as never);

describe('CG-1.3 anchor internals: positionLayer', () => {
  it('CG-1.3 sits below the anchor, lined up with its left edge, with the gap between', () => {
    const p = pos({}, undefined, { gap: 4 });
    expect(p.placement).toBe('below');
    expect(p.left).toBe(20);
    expect(p.top).toBe(100 + 50 + 4);
  });
  it('CG-1.3 flips above when it would leave the screen and there is more room above', () => {
    const p = pos({ y: 700 }, { width: 200, height: 300 }, { gap: 4 });
    expect(p.placement).toBe('above');
    expect(p.top + 300).toBeLessThanOrEqual(700); // ends above the anchor
  });
  it('CG-1.3 stays below when it does not fit but there is even less room above', () => {
    const p = pos({ y: 10 }, { width: 200, height: 780 });
    expect(p.placement).toBe('below');
    expect(p.maxHeight).toBeLessThan(780);
  });
  it('CG-1.3 maxHeight is the room on the chosen side, so a tall layer scrolls instead of leaving the screen', () => {
    const p = pos({ y: 600 }, { width: 200, height: 900 }, { gap: 0, margin: 8 });
    expect(p.maxHeight).toBeGreaterThan(0);
    expect(p.top + Math.min(900, p.maxHeight)).toBeLessThanOrEqual(SCREEN.height);
    expect(p.top).toBeGreaterThanOrEqual(0);
  });
  it('CG-1.3 clamps inside the left and right margin', () => {
    const right = pos({ x: 350, width: 40 }, { width: 200, height: 100 }, { margin: 8 });
    expect(right.left + 200).toBeLessThanOrEqual(SCREEN.width - 8);
    const left = pos({ x: -50 }, { width: 200, height: 100 }, { margin: 8 });
    expect(left.left).toBeGreaterThanOrEqual(8);
  });
  it('CG-1.3 lines up with the anchor right edge in right-to-left', () => {
    const p = pos({ x: 100, width: 200 }, { width: 150, height: 100 }, { rtl: true, margin: 0 });
    expect(p.left + 150).toBe(300);
  });
  it('CG-1.3 exports ANCHORED_MIN_WIDTH as a number and focusNode never throws on a node that cannot focus', () => {
    expect(typeof anchor.ANCHORED_MIN_WIDTH).toBe('number');
    expect(() => anchor.focusNode(null, 'trigger')).not.toThrow();
    expect(() => anchor.focusNode({}, 'option')).not.toThrow();
    const focus = jest.fn();
    anchor.focusNode({ focus }, 'search');
    expect(focus).toHaveBeenCalledTimes(1);
  });
});

describe('CG-1.4 list keys', () => {
  const none = [false, false, false, false];
  it('CG-1.4 ArrowDown and ArrowUp move one, Home and End jump, nothing wraps', () => {
    expect(keys.moveActive('ArrowDown', 0, none)).toBe(1);
    expect(keys.moveActive('ArrowUp', 2, none)).toBe(1);
    expect(keys.moveActive('Home', 3, none)).toBe(0);
    expect(keys.moveActive('End', 0, none)).toBe(3);
    expect(keys.moveActive('ArrowDown', 3, none)).toBe(3);
    expect(keys.moveActive('ArrowUp', 0, none)).toBe(0);
  });
  it('CG-1.4 skips disabled rows and ignores other keys', () => {
    const dis = [false, true, true, false];
    expect(keys.moveActive('ArrowDown', 0, dis)).toBe(3);
    expect(keys.moveActive('ArrowUp', 3, dis)).toBe(0);
    expect(keys.moveActive('Home', 3, [true, false, false, false])).toBe(1);
    expect(keys.moveActive('End', 0, [false, false, false, true])).toBe(2);
    expect(keys.moveActive('a', 0, none)).toBeNull();
  });
  it('CG-1.4 type-ahead finds the next enabled label that starts with the typed letters, wrapping', () => {
    const labels = ['Apple', 'Banana', 'Blueberry', 'Cherry'];
    expect(keys.typeAhead('b', labels, none, 0)).toBe(1);
    expect(keys.typeAhead('b', labels, none, 1)).toBe(2);
    expect(keys.typeAhead('b', labels, none, 2)).toBe(1);
    expect(keys.typeAhead('bl', labels, none, 0)).toBe(2);
    expect(keys.typeAhead('B', labels, none, 0)).toBe(1);
    expect(keys.typeAhead('z', labels, none, 0)).toBe(-1);
    expect(keys.typeAhead('b', labels, [false, true, false, false], 0)).toBe(2);
  });
});
