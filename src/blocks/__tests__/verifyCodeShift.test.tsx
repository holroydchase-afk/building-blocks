// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-23 (B1, docs/product/SPEC-SITE-REUSABLES.md PR 6): the VerifyCode resend countdown must not move the words around
// it. Written first (red) by qa-tdd, 2026-12-04. Never edited to get green.
//
// Jest draws no pixels, so this is a STRUCTURAL PROXY for "0 px shift" (the real x and width are left to a browser check):
// - at 30, 10 and 9 s left, the seconds are the only text of their own Text node, whose style has fontVariant
//   'tabular-nums' (every digit the same width, so no jitter from proportional digits);
// - that digit node, or a View between it and the resend button, reserves a fixed width (style width or minWidth, a
//   number > 0) that is identical at 30, 10 and 9 s (so 10 -> 9, two digits to one, does not pull the words after it in);
// - the words before and after the number are the same strings, in Text nodes with the same flattened style, at
//   30, 10 and 9 s;
// - at 0 s (cooldown over) the button still reads "Resend code" (BLK-22) and its first words keep the layout style (colour aside) they
//   had at 30 s. Whether "Resend code" itself stays put at 0 s is not provable here: see QA-R5 in the run log.
// The existing BLK-22 text queries (getByText('Resend code in 30 s') and friends) keep working when the number sits in a
// nested node, because the text query joins every child's text.
import { act, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { mount } from './helpers';

let t = 0;
const advanceTo = (secondsLeft: number) => act(() => { const to = (30 - secondsLeft) * 1000; jest.advanceTimersByTime(to - t); t = to; });
beforeEach(() => { t = 0; jest.useFakeTimers(); jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

type N = { type: unknown; props: Record<string, any>; parent: N | null; children: (N | string)[] }; // eslint-disable-line @typescript-eslint/no-explicit-any
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;
/** The style keys that move or size text; colour (enabled vs disabled) and opacity do not shift anything. */
const layoutOf = (s: unknown) => Object.fromEntries(Object.entries(flat(s)).filter(([k]) => !/color|opacity/i.test(k)));
const resend = () => screen.getByRole('button', { name: /^resend code/i }) as unknown as N;
const isText = (n: N) => n.type === 'Text';
const own = (n: N) => n.children.filter((c): c is string => typeof c === 'string').join('');
const textNodes = (root: N): N[] => {
  const out: N[] = [];
  const walk = (n: N) => { if (typeof n.type === 'string' && isText(n)) out.push(n); n.children.forEach((c) => { if (typeof c !== 'string') walk(c); }); };
  walk(root);
  return out;
};

/** What the resend button shows at this moment, split around the number. */
function snapshot(left: number) {
  const button = resend();
  const nodes = textNodes(button).filter((n) => own(n).length > 0);
  const digit = nodes.find((n) => own(n) === String(left));
  const i = digit ? nodes.indexOf(digit) : -1;
  let slot: number | undefined;
  for (let n: N | null = digit ?? null; n && n !== button; n = n.parent) {
    const s = flat(n.props.style);
    const w = typeof s.width === 'number' ? s.width : typeof s.minWidth === 'number' ? s.minWidth : undefined;
    if (w !== undefined && w > 0) { slot = w; break; }
  }
  const words = (list: N[]) => list.map((n) => ({ text: own(n), style: JSON.stringify(layoutOf(n.props.style)) }));
  return {
    digitOwnNode: digit !== undefined,
    tabular: digit ? ((flat(digit.props.style).fontVariant as string[] | undefined) ?? []).includes('tabular-nums') : false,
    slot,
    before: i === -1 ? null : words(nodes.slice(0, i)),
    after: i === -1 ? null : words(nodes.slice(i + 1)),
  };
}

describe('SITE-23 (B1) the resend countdown keeps the words around it still', () => {
  it('SITE-23 at 30 s left the seconds sit alone in a tabular-nums Text inside a fixed-width slot', () => {
    mount('VerifyCode', { onSubmit: () => {}, onResend: () => {}, resendSeconds: 30, now: () => t });
    const s = snapshot(30);
    expect({ digitOwnNode: s.digitOwnNode, tabular: s.tabular, slotReserved: (s.slot ?? 0) > 0 }).toEqual({ digitOwnNode: true, tabular: true, slotReserved: true });
  });

  it('SITE-23 at 30, 10 and 9 s: same slot width, same words before and after, same styles (10 -> 9 shifts nothing)', () => {
    mount('VerifyCode', { onSubmit: () => {}, onResend: () => {}, resendSeconds: 30, now: () => t });
    const shots = [30, 10, 9].map((left) => { advanceTo(left); return { left, ...snapshot(left) }; });
    for (const s of shots) {
      expect({ left: s.left, digitOwnNode: s.digitOwnNode, tabular: s.tabular, slotReserved: (s.slot ?? 0) > 0 }).toEqual({ left: s.left, digitOwnNode: true, tabular: true, slotReserved: true });
    }
    const [a, b, c] = shots;
    expect([b!.slot, c!.slot]).toEqual([a!.slot, a!.slot]);
    expect([b!.before, c!.before]).toEqual([a!.before, a!.before]);
    expect([b!.after, c!.after]).toEqual([a!.after, a!.after]);
    // The words themselves are unchanged: "Resend code in" before, "s" after (spacing may live in the slot).
    expect((a!.before ?? []).map((w) => w.text).join('').trim()).toBe('Resend code in');
    expect((a!.after ?? []).map((w) => w.text).join('').trim()).toBe('s');
  });

  it('SITE-23 at 0 s the button reads "Resend code" and its first words keep their layout style from 30 s', () => {
    mount('VerifyCode', { onSubmit: () => {}, onResend: () => {}, resendSeconds: 30, now: () => t });
    const first = () => textNodes(resend()).find((n) => own(n).length > 0)!;
    const at30 = JSON.stringify(layoutOf(first().props.style));
    advanceTo(0);
    expect(screen.getByText('Resend code')).toBeTruthy();
    expect(own(first()).startsWith('Resend code')).toBe(true);
    expect(JSON.stringify(layoutOf(first().props.style))).toBe(at30);
  });
});
