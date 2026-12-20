// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Post-build tests for the text-scale and right-to-left sweep (queue item 17, Dec 19), written by qa-tdd after reading the build.
// The sweep (scale-rtl-sweep.test.tsx) inspects the styles React Native hands over; it never asks react-native-web what the
// page gets, it checks only 200% text in the standard preset, and its row-reverse check gives up silently when the two
// directions render a different number of elements. These tests close those three gaps:
//   SR-POST-1/2 resolve every host style with react-native-web's own StyleSheet in left-to-right and right-to-left and
//               require the physical sides to swap (the build's claim: "the web now mirrors them too").
//   SR-POST-3   both directions render the same elements, so the sweep's row-reverse comparison never skips a story.
//   SR-POST-4/5 the other side of the text-scale boundary (normal text) and the Easy view preset find nothing the sweep's
//               200% standard run does not.
import { act, render, type RenderResult } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { type ReactElement } from 'react';
import { I18nManager, PixelRatio, StyleSheet } from 'react-native';
import { EASY_VIEW_PRESET } from '../../easy-view';
import { LABEL_SCALE_CAP, ThemeProvider } from '..';

type Node = RenderResult['root'];
type Story = { render?: () => ReactElement; decorators?: ((S: () => ReactElement) => ReactElement)[]; args?: Record<string, unknown> };
type StoryModule = Record<string, unknown> & { default?: { component?: React.ComponentType<Record<string, unknown>> } };
type Config = { scale: number; easy: boolean; rtl: boolean };
type Resolve = (styles: unknown, options: { writingDirection: 'ltr' | 'rtl' }) => [string, Record<string, unknown> | null];

// react-native-web's StyleSheet resolver: the same call its View and Text make for inline styles.
const webStyle = require('react-native-web/dist/cjs/exports/StyleSheet') as Resolve;

const STORIES = path.resolve(__dirname, '../stories');
const FILES = fs.readdirSync(STORIES).filter((f) => f.endsWith('.stories.tsx')).map((f) => f.replace('.stories.tsx', '')).sort();
/** The story files whose one-sided sides the sweep still lists (A11Y-SR-1..7): known not to mirror on the web yet. */
const R1_LISTED = new Set(['Accordion', 'MenuLine', 'MenuRow', 'ListRow', 'PasswordField', 'KeyboardAvoidingForm', 'Slider', 'RangeSlider', 'Progress', 'RangeBar']);
/** The ten story files the build moved from left/right to start/end. */
const FIXED = ['AlertDialog', 'AppTabBar', 'Avatar', 'AvatarTile', 'DateStamp', 'DemoBar', 'Modal', 'Tiles', 'Toast', 'VideoPoster'];
const LOGICAL = ['start', 'end', 'marginStart', 'marginEnd', 'paddingStart', 'paddingEnd', 'borderStartWidth', 'borderEndWidth', 'borderStartColor', 'borderEndColor'];
const SWAP: Record<string, string> = {};
for (const [a, b] of [['left', 'right'], ['marginLeft', 'marginRight'], ['paddingLeft', 'paddingRight'], ['borderLeftWidth', 'borderRightWidth'],
  ['borderLeftColor', 'borderRightColor'], ['borderLeftStyle', 'borderRightStyle'], ['borderTopLeftRadius', 'borderTopRightRadius'],
  ['borderBottomLeftRadius', 'borderBottomRightRadius']] as const) { SWAP[a] = b; SWAP[b] = a; }
const PAIRS: readonly (readonly [string, string])[] = [
  ['marginLeft', 'marginRight'], ['paddingLeft', 'paddingRight'], ['left', 'right'], ['borderLeftWidth', 'borderRightWidth'],
  ['borderLeftColor', 'borderRightColor'], ['borderTopLeftRadius', 'borderTopRightRadius'], ['borderBottomLeftRadius', 'borderBottomRightRadius'],
];
const ROLES = new Set(['button', 'link', 'switch', 'checkbox', 'radio', 'tab', 'menuitem', 'adjustable', 'combobox', 'togglebutton']);

const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const hostsOf = (tree: RenderResult): Node[] => tree.root.findAll((n) => typeof n.type === 'string');
const label = (n: Node): string => `${String(n.type)}${n.props.testID ? `#${String(n.props.testID)}` : ''}`;
const isControl = (n: Node): boolean => ROLES.has(String(n.props.accessibilityRole ?? n.props.role ?? '')) || typeof n.props.onClick === 'function';
const insideControl = (n: Node): boolean => {
  for (let p = n.parent; p; p = p.parent) if (typeof p.type === 'string' && isControl(p)) return true;
  return false;
};

function storiesOf(file: string): [string, () => ReactElement][] {
  const mod = require(`../stories/${file}.stories`) as StoryModule;
  const seen = new Set<unknown>();
  const out: [string, () => ReactElement][] = [];
  for (const [name, raw] of Object.entries(mod)) {
    if (name === 'default' || !raw || typeof raw !== 'object') continue;
    const s = raw as Story;
    const C = mod.default?.component;
    if (!s.render && !C) continue;
    const key = s.render ?? s;
    if (seen.has(key)) continue;
    seen.add(key);
    const base = (): ReactElement => (s.render ? s.render() : React.createElement(C!, s.args ?? {}));
    out.push([name, (s.decorators ?? []).reduce<() => ReactElement>((S, d) => () => d(S), base)]);
  }
  return out;
}

async function renderAt(el: () => ReactElement, { scale, easy, rtl }: Config): Promise<RenderResult> {
  (I18nManager as { isRTL: boolean }).isRTL = rtl;
  const tree = render(easy
    ? <ThemeProvider fontScale={scale} preset={EASY_VIEW_PRESET}>{el()}</ThemeProvider>
    : <ThemeProvider fontScale={scale}>{el()}</ThemeProvider>);
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return tree;
}

/** The sweep's checks, reduced to "file check" keys so runs at other settings can be compared with the 200% standard run. */
function kinds(file: string, hosts: Node[], ltr?: Node[]): string[] {
  const out: string[] = [];
  hosts.forEach((n, i) => {
    const s = flat(n.props.style);
    const text = String(n.type) === 'Text';
    if (n.props.allowFontScaling === false) out.push(`${file} S1`);
    const cap = n.props.maxFontSizeMultiplier;
    if (typeof cap === 'number' && cap > 0 && cap < LABEL_SCALE_CAP) out.push(`${file} S2`);
    if (text && (s.height !== undefined || s.maxHeight !== undefined)) out.push(`${file} S3`);
    if (text && typeof n.props.numberOfLines === 'number' && n.props.numberOfLines > 0 && insideControl(n)) out.push(`${file} S4`);
    if (isControl(n) && (s.height !== undefined || s.maxHeight !== undefined) && n.findAll((x) => String(x.type) === 'Text').length > 0) out.push(`${file} S5`);
    for (const [a, b] of PAIRS) if ((s[a] !== undefined || s[b] !== undefined) && s[a] !== s[b]) out.push(`${file} R1 ${a}`);
    if (s.direction === 'ltr' || n.props.dir === 'ltr') out.push(`${file} R2`);
    if (ltr && s.flexDirection === 'row-reverse' && flat(ltr[i]?.props.style).flexDirection !== 'row-reverse') out.push(`${file} R2`);
  });
  return out;
}

/** Physical sides of one host as react-native-web resolves them, in one direction. */
const sides = (style: Record<string, unknown>, dir: 'ltr' | 'rtl'): Record<string, unknown> => {
  const resolved = webStyle([{ ...style }], { writingDirection: dir })[1] ?? {};
  return Object.fromEntries(Object.entries(resolved).filter(([k]) => k in SWAP));
};
const swapped = (s: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(s).map(([k, v]) => [SWAP[k]!, v]));
const sorted = (s: Record<string, unknown>): string => JSON.stringify(Object.keys(s).sort().map((k) => [k, s[k]]));

const mirrorBreaks: string[] = [];
const logicalUse = new Map<string, number>();
const countMismatch: string[] = [];
const baseKinds = new Set<string>();
const normalKinds = new Set<string>();
const easyKinds = new Set<string>();

async function sweep(scale: number, easy: boolean, each: (file: string, story: string, ltr: Node[], rtl: Node[]) => void): Promise<void> {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  const spy = jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: scale });
  PixelRatio.getFontScale = () => scale;
  try {
    for (const file of FILES) {
      for (const [story, el] of storiesOf(file)) {
        const ltrTree = await renderAt(el, { scale, easy, rtl: false });
        const rtlTree = await renderAt(el, { scale, easy, rtl: true });
        each(file, story, hostsOf(ltrTree), hostsOf(rtlTree));
        rtlTree.unmount();
        ltrTree.unmount();
      }
    }
  } finally {
    spy.mockRestore();
    PixelRatio.getFontScale = () => 1;
    (I18nManager as { isRTL: boolean }).isRTL = false;
  }
}

beforeAll(async () => {
  await sweep(2, false, (file, story, ltr, rtl) => {
    if (ltr.length !== rtl.length) countMismatch.push(`${file}/${story} ltr ${ltr.length} rtl ${rtl.length}`);
    for (const k of kinds(file, rtl, ltr.length === rtl.length ? ltr : undefined)) baseKinds.add(k);
    for (const n of rtl) {
      const s = flat(n.props.style);
      if (LOGICAL.some((k) => s[k] !== undefined)) logicalUse.set(file, (logicalUse.get(file) ?? 0) + 1);
      if (R1_LISTED.has(file)) continue;
      const l = sides(s, 'ltr');
      const r = sides(s, 'rtl');
      if (sorted(swapped(l)) !== sorted(r)) mirrorBreaks.push(`${file}/${story} ${label(n)} web ltr ${sorted(l)} rtl ${sorted(r)}`);
    }
  });
  await sweep(1, false, (file, _story, ltr, rtl) => { for (const k of kinds(file, rtl, ltr.length === rtl.length ? ltr : undefined)) normalKinds.add(k); });
  await sweep(2, true, (file, _story, ltr, rtl) => { for (const k of kinds(file, rtl, ltr.length === rtl.length ? ltr : undefined)) easyKinds.add(k); });
}, 900000);

describe('text-scale and right-to-left sweep, post-build', () => {
  it('SR-POST-1 web: every story file the sweep passes mirrors its sides when react-native-web lays it out right-to-left', () => {
    expect(mirrorBreaks).toEqual([]);
  });

  it.each(FIXED)('SR-POST-2 %s: the fixed side is a start/end side that react-native-web turns into the opposite physical side in right-to-left', (file) => {
    expect({ file, logicalHosts: (logicalUse.get(file) ?? 0) > 0 }).toEqual({ file, logicalHosts: true });
    expect(mirrorBreaks.filter((m) => m.startsWith(`${file}/`))).toEqual([]);
  });

  it('SR-POST-3 every story renders the same elements left-to-right and right-to-left, so the row-reverse check compares every one', () => {
    expect(countMismatch).toEqual([]);
  });

  it('SR-POST-4 normal text size (100%) finds no scale or right-to-left problem in a story file that the 200% sweep does not', () => {
    expect([...normalKinds].filter((k) => !baseKinds.has(k)).sort()).toEqual([]);
  });

  it('SR-POST-5 the Easy view preset at 200% finds no scale or right-to-left problem in a story file that the standard preset does not', () => {
    expect([...easyKinds].filter((k) => !baseKinds.has(k)).sort()).toEqual([]);
  });
});
