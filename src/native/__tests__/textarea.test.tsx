// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-4.1..CG-4.4 Textarea (SPEC-COMPONENT-GAPS batch P2). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer =====
// Textarea(Field props & { rows? = 3, maxRows? = 8, maxLength?, showCount? = true, nearLimitText? = 'Almost at the limit',
//   limitText? = 'Limit reached' }): wraps Field (no new input styling), multiline. Input minHeight = rows * body lineHeight * fontScale
//   + 2 * SPACE.md (Field's own vertical padding); grows with onContentSizeChange up to maxRows lines (same formula), never more.
//   rows < 1 counts as 1; maxRows < rows counts as rows. With maxLength: the input gets maxLength, a plain Text "n of max" (not in
//   a live region) shows unless showCount is false, and ONE polite live region (always mounted, empty below 90 percent) holds
//   nearLimitText from ceil(0.9 * max) up to max - 1 (the same string for every n in the band, so it fires once) and limitText at max.
//   n is the length of `value` when controlled, else of what was typed.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { SPACE, Textarea, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, number | string | undefined>;
const input = () => screen.getByLabelText('Notes');

const withFontScale = (fontScale: number) => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
};
beforeEach(() => withFontScale(1));
afterEach(() => { jest.restoreAllMocks(); });
type N = { parent: N | null; props: Record<string, unknown>; findAll: (f: (n: N) => boolean) => N[]; type: unknown; children: unknown[] };
const textOf = (n: N) => n.findAll((x) => x.type === 'Text').map((t) => (t.children as unknown[]).join('')).join('');
const lines = () => screen.UNSAFE_root.findAll((n: N) => n.props.accessibilityLiveRegion === 'polite' && typeof n.type === 'string') as unknown as N[];
const grow = (h: number) => fireEvent(input(), 'contentSizeChange', { nativeEvent: { contentSize: { width: 300, height: h } } });
const lh = () => {
  const { buildTheme } = require('../theme') as typeof import('../theme');
  return buildTheme().type.body.lineHeight;
};

eachTheme('CG-4.1 Textarea renders Field: visible label, accessible name, error alert, multiline', () => <Textarea label="Notes" error="Too long" value="" onChangeText={() => {}} />, (tree) => {
  expect(tree.getByText('Notes')).toBeTruthy();
  const box = tree.getByLabelText('Notes');
  expect(box.props.multiline).toBe(true);
  expect(box.props['aria-invalid']).toBe(true);
  expect(tree.getByRole('alert')).toBeTruthy();
  expect(tree.getByText('Too long')).toBeTruthy();
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, 44);
});

describe('CG-4.1 without an error', () => {
  it('has no alert and aria-invalid false', () => {
    render(<P><Textarea label="Notes" value="" onChangeText={() => {}} /></P>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(input().props['aria-invalid']).toBe(false);
  });
  it('passes TextInput props through (placeholder, onChangeText)', () => {
    const onChangeText = jest.fn();
    render(<P><Textarea label="Notes" placeholder="Write here" onChangeText={onChangeText} /></P>);
    expect(input().props.placeholder).toBe('Write here');
    fireEvent.changeText(input(), 'hi');
    expect(onChangeText).toHaveBeenCalledWith('hi');
  });
});

describe('CG-4.2 height is rows lines at the type scale, grows to maxRows, never beyond', () => {
  it.each([[1], [3], [5]])('rows %s: minHeight is rows x body line height + the field padding', (rows) => {
    render(<P><Textarea label="Notes" rows={rows} value="" onChangeText={() => {}} /></P>);
    expect(flat(input().props.style).minHeight).toBe(rows * lh() + 2 * SPACE.md);
  });
  it('defaults to 3 rows', () => {
    render(<P><Textarea label="Notes" value="" onChangeText={() => {}} /></P>);
    expect(flat(input().props.style).minHeight).toBe(3 * lh() + 2 * SPACE.md);
  });
  it('rows below 1 count as 1', () => {
    render(<P><Textarea label="Notes" rows={0} value="" onChangeText={() => {}} /></P>);
    expect(flat(input().props.style).minHeight).toBe(1 * lh() + 2 * SPACE.md);
  });
  it('the box follows the phone text size (200 percent doubles the line part)', () => {
    withFontScale(2);
    render(<P><Textarea label="Notes" rows={3} value="" onChangeText={() => {}} /></P>);
    expect(flat(input().props.style).minHeight).toBe(3 * lh() * 2 + 2 * SPACE.md);
  });
  it('grows with its content between rows and maxRows', () => {
    render(<P><Textarea label="Notes" rows={3} maxRows={8} value="" onChangeText={() => {}} /></P>);
    grow(5 * lh());
    const s = flat(input().props.style);
    expect(Math.max(Number(s.height ?? 0), Number(s.minHeight ?? 0))).toBe(5 * lh() + 2 * SPACE.md);
  });
  it('never grows past maxRows lines, however long the content', () => {
    render(<P><Textarea label="Notes" rows={3} maxRows={8} value="" onChangeText={() => {}} /></P>);
    grow(100 * lh());
    const s = flat(input().props.style);
    expect(s.height).toBe(8 * lh() + 2 * SPACE.md);
  });
  it('shrinks back when the content shrinks, but not below rows', () => {
    render(<P><Textarea label="Notes" rows={3} maxRows={8} value="" onChangeText={() => {}} /></P>);
    grow(100 * lh()); grow(1 * lh());
    const s = flat(input().props.style);
    expect(Math.max(Number(s.height ?? 0), Number(s.minHeight ?? 0))).toBe(3 * lh() + 2 * SPACE.md);
  });
  it('maxRows below rows counts as rows', () => {
    render(<P><Textarea label="Notes" rows={4} maxRows={2} value="" onChangeText={() => {}} /></P>);
    grow(100 * lh());
    expect(flat(input().props.style).height).toBe(4 * lh() + 2 * SPACE.md);
  });
  it('still calls the caller\'s onContentSizeChange', () => {
    const onContentSizeChange = jest.fn();
    render(<P><Textarea label="Notes" onContentSizeChange={onContentSizeChange} value="" onChangeText={() => {}} /></P>);
    grow(40);
    expect(onContentSizeChange).toHaveBeenCalledTimes(1);
  });
});

describe('CG-4.3 maxLength: "n of max" text, live region at 90 percent and at max only', () => {
  const rv = (n: number, extra: Record<string, unknown> = {}) => (
    <P><Textarea label="Notes" maxLength={100} value={'a'.repeat(n)} onChangeText={() => {}} {...extra} /></P>
  );
  it('passes maxLength to the input', () => {
    render(rv(0));
    expect(input().props.maxLength).toBe(100);
  });
  it.each([[0], [1], [50], [89], [90], [99], [100]])('shows "%s of 100" as plain text', (n) => {
    render(rv(n));
    expect(screen.getByText(`${n} of 100`)).toBeTruthy();
  });
  it('the counter is not inside a live region (not announced on every keystroke)', () => {
    render(rv(95));
    let n = screen.getByText('95 of 100') as unknown as N | null;
    while (n) { expect(n.props.accessibilityLiveRegion ?? 'none').toBe('none'); n = n.parent; }
  });
  it('showCount false hides the counter but keeps maxLength and the announcements', () => {
    render(rv(90, { showCount: false }));
    expect(screen.queryByText('90 of 100')).toBeNull();
    expect(input().props.maxLength).toBe(100);
    expect(textOf(lines()[0] as N)).toBe('Almost at the limit');
  });
  it('no maxLength: no counter and no live region', () => {
    render(<P><Textarea label="Notes" value="hello" onChangeText={() => {}} /></P>);
    expect(screen.queryByText(/ of /)).toBeNull();
    expect(lines()).toHaveLength(0);
  });
  it.each([[0], [1], [50], [89]])('under 90 percent (%s of 100) the one polite region is mounted and empty', (n) => {
    render(rv(n));
    expect(lines()).toHaveLength(1);
    expect(textOf(lines()[0] as N)).toBe('');
  });
  it.each([[90], [95], [99]])('from 90 up to max - 1 (%s) the region holds the same near-limit words', (n) => {
    render(rv(n));
    expect(lines()).toHaveLength(1);
    expect(textOf(lines()[0] as N)).toBe('Almost at the limit');
  });
  it('at max the region holds the limit words', () => {
    render(rv(100));
    expect(textOf(lines()[0] as N)).toBe('Limit reached');
  });
  it('words are props', () => {
    render(rv(100, { limitText: 'Full' }));
    expect(textOf(lines()[0] as N)).toBe('Full');
  });
  it('rounds the 90 percent mark up: maxLength 15 warns at 14 (13.5), not at 13', () => {
    const { rerender } = render(<P><Textarea label="Notes" maxLength={15} value={'a'.repeat(13)} onChangeText={() => {}} /></P>);
    expect(textOf(lines()[0] as N)).toBe('');
    rerender(<P><Textarea label="Notes" maxLength={15} value={'a'.repeat(14)} onChangeText={() => {}} /></P>);
    expect(textOf(lines()[0] as N)).toBe('Almost at the limit');
  });
  it('maxLength 1: the first character is the limit', () => {
    render(<P><Textarea label="Notes" maxLength={1} value="a" onChangeText={() => {}} /></P>);
    expect(textOf(lines()[0] as N)).toBe('Limit reached');
    expect(screen.getByText('1 of 1')).toBeTruthy();
  });
  it('uncontrolled: typing updates the count and the region', () => {
    render(<P><Textarea label="Notes" maxLength={100} /></P>);
    expect(screen.getByText('0 of 100')).toBeTruthy();
    fireEvent.changeText(input(), 'a'.repeat(90));
    expect(screen.getByText('90 of 100')).toBeTruthy();
    expect(textOf(lines()[0] as N)).toBe('Almost at the limit');
  });
  it('an error alert and the count region are separate regions', () => {
    render(<P><Textarea label="Notes" maxLength={100} value={'a'.repeat(95)} error="Too long" onChangeText={() => {}} /></P>);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Almost at the limit')).toBeTruthy();
  });
});

describe('CG-4.4 Field look is unchanged (no new colours)', () => {
  it('keeps Field\'s own colours and a visible error ring', () => {
    const { buildTheme } = require('../theme') as typeof import('../theme');
    const c = buildTheme().c;
    render(<P><Textarea label="Notes" error="Bad" value="x" onChangeText={() => {}} /></P>);
    const s = flat(input().props.style);
    expect(s.color).toBe(c.ink);
    expect(s.backgroundColor).toBe(c.fill);
    expect(s.borderColor).toBe(c.dangerText);
    expect(s.borderWidth).toBe(2);
  });
  it('matches Field\'s style except height', () => {
    const { Field } = require('..') as typeof import('..');
    const { unmount } = render(<P><Field label="Notes" multiline value="x" onChangeText={() => {}} /></P>);
    const f = flat(input().props.style);
    unmount();
    render(<P><Textarea label="Notes" value="x" onChangeText={() => {}} /></P>);
    const t = flat(input().props.style);
    for (const k of ['color', 'backgroundColor', 'borderRadius', 'borderWidth', 'paddingHorizontal', 'paddingVertical', 'fontSize', 'lineHeight']) expect(t[k]).toBe(f[k]);
  });
});

// UX-R1 (P1, ux-reviewer 2026-12-01): iPhone's VoiceOver ignores accessibilityLiveRegion, so the near-limit and limit words
// would never be spoken there. On iOS only (Android and web read the live region) the words are also announced, once per change.
describe('UX-R1 iPhone announces the near-limit and limit words once', () => {
  const { AccessibilityInfo, Platform } = require('react-native') as typeof import('react-native');
  const t = (n: number) => <P><Textarea label="Notes" maxLength={100} value={'a'.repeat(n)} onChangeText={() => {}} /></P>;
  it('says nothing under 90 percent, the near words on entering the band (once), the limit words at max', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}).mockClear();
    const r = render(t(50));
    expect(say).not.toHaveBeenCalled();
    r.rerender(t(90)); r.rerender(t(95)); r.rerender(t(99));
    expect(say.mock.calls).toEqual([['Almost at the limit']]);
    r.rerender(t(100));
    expect(say.mock.calls).toEqual([['Almost at the limit'], ['Limit reached']]);
  });
  it.each([['android'], ['web']] as const)('does not double up on %s, where the live region is read', (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}).mockClear();
    render(t(95));
    expect(say).not.toHaveBeenCalled();
  });
});
