// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Cycle building-blocks v1, review round 1 (docs/cycles/building-blocks/v1/ux-review-dev.md). Written first, red, by qa-tdd, 2026-12-01.
// Every test title carries its finding ID. UX-R5 (letters as icons) is a capture artifact and is deliberately not tested here:
// .storybook/expo-symbols-web.tsx draws the letter, the components pass real icons.
import { render, screen } from '@testing-library/react-native';
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { StyleSheet, Switch as RNSwitch } from 'react-native';
import { Banner, Button, Choice, contrast, Modal, Notice, Rating, Switch, ThemeProvider } from '..';
import { buildTheme } from '../theme';
import { COMBOS, eachTheme } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
type N = { parent: N | null; props: Record<string, unknown>; type: unknown };
const noop = () => {};
const opaque = (v: unknown): v is string => typeof v === 'string' && v.startsWith('#');
/** The nearest ancestor that is the message box: a bordered, filled view. */
const boxOf = (n: N): Record<string, unknown> => {
  for (let p = n.parent; p; p = p.parent) { const s = flat(p.props.style); if (opaque(s.backgroundColor) && Number(s.borderWidth) >= 1 && typeof p.type === 'string') return s; }
  throw new Error('no message box above the button');
};
/** A button reads as a button when its fill or its outline is at least 3:1 against the box it sits in. */
const visibleShape = (btn: N, fill: string): { ok: boolean; why: string } => {
  const s = flat(btn.props.style);
  const bg = opaque(s.backgroundColor) ? contrast(s.backgroundColor, fill) : 0;
  const edge = opaque(s.borderColor) && Number(s.borderWidth) >= 1 ? contrast(s.borderColor, fill) : 0;
  return { ok: bg >= 3 || edge >= 3, why: `fill ${bg.toFixed(2)}:1, outline ${edge.toFixed(2)}:1 against the box` };
};

// ---------- UX-R6 ----------
eachTheme('UX-R6 Banner: action and Close each have a fill or outline at 3:1 against the banner, light and dark alike',
  () => <Banner testID="b" title="Storage" text="You are almost out of room." action={{ label: 'Manage storage', onPress: noop }} onClose={noop} />,
  (tree) => {
    const fill = String(flat(tree.getByTestId('b').props.style).backgroundColor);
    const bad = ['Manage storage', 'Close'].map((label) => [label, visibleShape(tree.getByLabelText(label) as unknown as N, fill)] as const)
      .filter(([, r]) => !r.ok).map(([label, r]) => `${label}: ${r.why}`);
    expect(bad).toEqual([]);
  });

eachTheme('UX-R6 Notice: the OK button has a fill or outline at 3:1 against the notice, light and dark alike',
  () => <Notice text="Saved." onClose={noop} />,
  (tree) => {
    const btn = tree.getByLabelText('OK, hide this message') as unknown as N;
    const fill = String(boxOf(btn).backgroundColor);
    const r = visibleShape(btn, fill);
    expect({ ok: r.ok, why: r.why }).toEqual({ ok: true, why: r.why });
  });

it('UX-R6 Banner: action and Close share one look (same fill rule) in each mode', () => {
  for (const dark of [false, true]) {
    const { unmount } = render(<P dark={dark}><Banner testID="b" text="Hi" action={{ label: 'Act', onPress: noop }} onClose={noop} /></P>);
    const a = flat(screen.getByLabelText('Act').props.style); const c = flat(screen.getByLabelText('Close').props.style);
    expect({ dark, same: a.backgroundColor === c.backgroundColor && a.borderColor === c.borderColor }).toEqual({ dark, same: true });
    unmount();
  }
});

// ---------- UX-R7 ----------
const thumbCheck = (thumb: unknown, track: unknown, page: string, dark: boolean) => {
  const out: string[] = [];
  if (!opaque(thumb)) return ['thumb colour is not set'];
  if (opaque(track) && !(contrast(thumb, track) >= 3)) out.push(`thumb vs track ${contrast(thumb, track).toFixed(2)}:1`);
  if (dark && !(contrast(thumb, page) >= 3)) out.push(`thumb vs page ${contrast(thumb, page).toFixed(2)}:1`);
  return out;
};

eachTheme('UX-R7 Switch: the thumb is at least 3:1 against the track (on and off) and, in dark, against the page',
  () => <><Switch label="On one" value onValueChange={noop} /><Switch label="Off one" value={false} onValueChange={noop} /></>,
  (tree, theme, combo) => {
    const [on, off] = tree.UNSAFE_getAllByType(RNSwitch);
    const bad = [
      ...thumbCheck(on!.props.thumbColor, (on!.props.trackColor as { true: string }).true, theme.c.bg, combo.dark).map((x) => `on: ${x}`),
      ...thumbCheck(off!.props.thumbColor, combo.dark ? (off!.props.trackColor as { false: string }).false : undefined, theme.c.bg, combo.dark).map((x) => `off: ${x}`),
    ];
    expect(bad).toEqual([]);
  });

eachTheme('UX-R7 Choice kind=switch: the On thumb is at least 3:1 against the track and, in dark, against the page',
  () => <Choice kind="switch" label="Alerts" title="Alerts" checked onPress={noop} />,
  (tree, theme, combo) => {
    const sw = tree.UNSAFE_getByType(RNSwitch);
    const thumb = sw.props.activeThumbColor ?? sw.props.thumbColor;
    expect(thumbCheck(thumb, (sw.props.trackColor as { true: string }).true, theme.c.bg, combo.dark)).toEqual([]);
  });

// ---------- UX-R8 ----------
const hostParent = (n: N): N => { let p = n.parent; while (p && typeof p.type !== 'string') p = p.parent; return p as N; };
/** Rows the marks sit in, as the count of marks per row. */
const rowsOf = (ids: string[]): { counts: number[]; wrap: boolean; shrinks: boolean; width: number } => {
  const rows = new Map<N, number>();
  let shrinks = true; let width = 0;
  for (const id of ids) {
    const n = screen.getByTestId(id, { includeHiddenElements: true }) as unknown as N;
    const row = hostParent(n);
    rows.set(row, (rows.get(row) ?? 0) + 1);
    const s = flat(n.props.style);
    width += Math.max(Number(s.minWidth ?? 0), Number(s.width ?? 0)) + 2 * Number(s.marginHorizontal ?? 0);
    if (!(Number(s.flexShrink ?? 0) >= 1 || Number(s.flex ?? 0) >= 1)) shrinks = false;
  }
  const first = hostParent(screen.getByTestId(ids[0]!, { includeHiddenElements: true }) as unknown as N);
  return { counts: [...rows.values()], wrap: flat(first.props.style).flexWrap === 'wrap', shrinks, width };
};
const AVAILABLE_AT_320 = 320 - 2 * 16;

describe.each([[5], [10]])('UX-R8 Rating with %i marks on a 320 wide phone', (max) => {
  it.each([['tappable', true], ['read-only', false]])('UX-R8 %s: one row that fits, or rows of near-equal size with no orphan', (_n, tappable) => {
    render(<P><Rating testID="r" label="Out of ten" value={3} max={max} {...(tappable ? { onChange: noop } : { readOnly: true })} /></P>);
    const ids = Array.from({ length: max }, (_, i) => `r-${tappable ? 'mark' : 'dot'}-${i + 1}`);
    const r = rowsOf(ids);
    const fitsOneRow = r.counts.length === 1 && (!r.wrap || r.width <= AVAILABLE_AT_320 || false);
    const oneRowNoWrap = r.counts.length === 1 && !r.wrap && (r.shrinks || r.width <= AVAILABLE_AT_320);
    const balanced = r.counts.length > 1 && Math.max(...r.counts) - Math.min(...r.counts) <= 1 && Math.min(...r.counts) >= 2;
    expect({ max, counts: r.counts, wrap: r.wrap, widthOfMarks: r.width, ok: fitsOneRow || oneRowNoWrap || balanced }).toMatchObject({ ok: true });
  });
});

// ---------- UX-R9 ----------
describe('UX-R9 ImageTile', () => {
  it('UX-R9 the stories do not draw a visible word "Image" inside the tiles', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'stories', 'ImageTile.stories.tsx'), 'utf8');
    expect(src).not.toMatch(/<Text>\s*Image\s*<\/Text>/);
  });
});

// ---------- UX-R11 ----------
const alpha = (rgba: string) => Number(/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([\d.]+)\s*\)/.exec(rgba)?.[1] ?? NaN);
describe('UX-R11 Modal', () => {
  it('UX-R11 the scrim is one dimmer, 40 to 50 percent, in every theme, light and dark', () => {
    const odd = COMBOS.map((c) => [c.label, alpha(buildTheme({ theme: c.theme, dark: c.dark, highContrast: c.highContrast }).c.scrim)] as const)
      .filter(([, a]) => !(a >= 0.4 && a <= 0.5)).map(([l, a]) => `${l}: ${a}`);
    expect(odd).toEqual([]);
  });
  it.each([[false], [true]])('UX-R11 on the web the dialog box draws no browser focus outline of its own (dark %s)', (dark) => {
    render(<P os="web" dark={dark}><Modal visible onClose={noop} title="Edit" testID="m"><></></Modal></P>);
    const s = flat(screen.getByTestId('m').props.style);
    expect({ outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth }).toMatchObject({ outlineStyle: 'none' });
  });
});

// ---------- UX-R14 ----------
eachTheme('UX-R14 Button: in dark the danger button is solid, at least as strong as primary and not lighter, with 4.5:1 text',
  () => <><Button label="Save" variant="primary" onPress={noop} testID="p" /><Button label="Delete" variant="danger" onPress={noop} testID="d" /></>,
  (tree, theme, combo) => {
    if (!combo.dark) return;
    const L = (hex: string) => contrast(hex, '#000000'); // monotonic in luminance
    const pBg = String(flat(tree.getByTestId('p').props.style).backgroundColor);
    const dBg = String(flat(tree.getByTestId('d').props.style).backgroundColor);
    const dInk = String(flat(tree.getByText('Delete').props.style).color);
    const bad: string[] = [];
    if (!(contrast(dInk, dBg) >= 4.5)) bad.push(`text ${contrast(dInk, dBg).toFixed(2)}:1`);
    if (!(contrast(dBg, theme.c.bg) >= 3)) bad.push(`fill vs page ${contrast(dBg, theme.c.bg).toFixed(2)}:1`);
    if (!(L(dBg) <= L(pBg))) bad.push(`danger fill ${dBg} is lighter than the primary fill ${pBg}, so it reads as the softer action`);
    expect(bad).toEqual([]);
  });
