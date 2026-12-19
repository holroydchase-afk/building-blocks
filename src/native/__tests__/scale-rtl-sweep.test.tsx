// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Text-scale and right-to-left sweep (queue item 17, Dec 19). Written first, red, by hand.
// Every story file in src/native/stories is rendered twice at 200% text (ThemeProvider fontScale 2, the window and
// PixelRatio font scale 2): once left-to-right and once right-to-left (I18nManager.isRTL). Together the story files must
// render every component that src/native/index.ts exports (SR-1). Each host element is checked:
//   S1 no allowFontScaling={false} (the Baseline: text scales with the phone's text size)
//   S2 no maxFontSizeMultiplier between 0 and 2 (a cap that stops a label short of 200%)
//   S3 no fixed height or maxHeight on a Text
//   S4 no numberOfLines on a Text inside a control (it cuts the control's words at large text)
//   S5 no fixed height on a control that holds text (its words would be clipped)
//   R1 no one-sided physical left/right style (marginLeft, paddingRight, left, borderRightWidth...). react-native-web
//      0.21 mirrors only start/end in right-to-left; iPhone and Android swap left and right by themselves, so a one-sided
//      physical side either stays put on the web or, in a component that already flips itself, flips twice on phones.
//   R2 no opting out of mirroring: a row that turns row-reverse only in right-to-left, or a forced direction: 'ltr'.
// Findings may stay only when listed: ALLOWLIST holds the gaps (filed as A11Y-SR ids in
// docs/product/A11Y-CODE-FOLLOWUPS.md); it may only shrink (SR-4). OPT_OUTS holds the deliberate exceptions. Every
// entry names an owner and a reason, and must still match a finding (SR-3), so a fixed gap has to leave the list.
// Results table: docs/product/SCALE-RTL-RESULTS.md (SR-5 keeps it in step with the sweep).
import { act, render, type RenderResult } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { type ReactElement } from 'react';
import { I18nManager, PixelRatio, Pressable, StyleSheet, Text, View } from 'react-native';
import * as native from '..';
import { LABEL_SCALE_CAP, ThemeProvider } from '..';

type Check = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'R1' | 'R2';
interface Finding { file: string; story: string; check: Check; where: string }
interface Entry { id: string; files: readonly string[]; check: Check; match?: string; owner: string; reason: string }

/** Gaps still open. Fix one, delete its entry and lower ALLOWLIST_MAX; never add to this list to make the sweep pass. */
const ALLOWLIST: readonly Entry[] = [
  { id: 'A11Y-SR-1', files: ['Accordion'], check: 'R1', match: 'borderRightWidth', owner: 'Building Blocks a11y queue',
    reason: 'the chevron is a box with its right and bottom edges, turned 45 degrees; iPhone and Android swap the right edge to the left in right-to-left, so the turned chevron may point sideways. Needs a device check before a fix.' },
  { id: 'A11Y-SR-2', files: ['MenuLine', 'MenuRow', 'ListRow'], check: 'R1', match: 'menu-line', owner: 'Building Blocks a11y queue',
    reason: 'the rule is inset with marginLeft, so on the web it stays on the left in right-to-left; marginStart fixes it, but CL-22 and UX-R3 (kitMore.test.tsx) pin marginLeft and change with it.' },
  { id: 'A11Y-SR-3', files: ['PasswordField', 'KeyboardAvoidingForm'], check: 'R1', owner: 'Building Blocks a11y queue',
    reason: 'the Show button sits at right: 0 and the input keeps paddingRight for it, so on the web the button stays on the right in right-to-left; end and paddingEnd fix it, but passwordFieldLayout.test.tsx pins right and paddingRight.' },
  { id: 'A11Y-SR-4', files: ['Slider'], check: 'R1', owner: 'Building Blocks a11y queue',
    reason: 'Slider flips its own thumb and fill in right-to-left with left and right; correct on the web, but iPhone and Android swap left and right again, so the thumb may be drawn unmirrored there. Needs a device check.' },
  { id: 'A11Y-SR-5', files: ['RangeSlider'], check: 'R1', owner: 'Building Blocks a11y queue',
    reason: 'the same double flip as A11Y-SR-4: handles and fill placed with left after RangeSlider has already flipped them. Needs a device check.' },
  { id: 'A11Y-SR-6', files: ['Progress'], check: 'R1', owner: 'Chase (product call)',
    reason: 'the bar fills from left: 0 (and the busy stripe slides on left), so on the web it never fills from the right in right-to-left. Whether a progress bar mirrors is a product call; the moving stripe needs care.' },
  { id: 'A11Y-SR-7', files: ['RangeBar'], check: 'R1', owner: 'Chase (product call)',
    reason: 'a number line: the dot, ticks and fill are placed with left percentages. Whether a range of numbers mirrors in right-to-left is a product call; rangeBar.test.tsx pins left.' },
  { id: 'A11Y-SR-8', files: ['DateStamp', 'Tiles'], check: 'S1', owner: 'Chase (product call)',
    reason: 'the decorative stamp turns font scaling off on its two words. TYPE-8 (parityScans.test.ts) allows exactly this, but the Baseline says never allowFontScaling={false}. It is hidden from screen readers and the card carries the date.' },
  { id: 'A11Y-SR-9', files: ['AppTabBar'], check: 'S4', owner: 'Chase (product call)',
    reason: 'tab labels are one line, so a long label is cut with an ellipsis at large text; the bar grows with the text and the tab is still spoken in full. Letting labels wrap to two lines changes the bar height.' },
  { id: 'A11Y-SR-10', files: ['Chip'], check: 'S4', owner: 'Chase (product call)',
    reason: 'a chip label stops at two lines in the standard preset (kitGaps1Review pins it; Easy view has no limit), so a long label is cut at large text. Lifting the limit when the text is enlarged is a one-line change, but it reverses a review decision.' },
];
/** Lower this when an entry leaves ALLOWLIST. It never goes up. */
const ALLOWLIST_MAX = 10;

/** Deliberate exceptions: the behaviour is right as it is. Adding one needs a reviewed reason. */
const OPT_OUTS: readonly Entry[] = [
  { id: 'SR-OPT-1', files: ['Carousel'], check: 'R2', owner: 'Building Blocks maintainers',
    reason: 'the scroller stays left-to-right so its offsets are the same on every platform, and the slides are laid out reversed, so the pages still read right to left.' },
  { id: 'SR-OPT-2', files: ['OtpInput'], check: 'R2', owner: 'Building Blocks maintainers',
    reason: 'a one-time code is read left to right in every language, so the digit boxes keep that order.' },
  { id: 'SR-OPT-3', files: ['Avatar'], check: 'S4', owner: 'Building Blocks maintainers',
    reason: 'initials are one or two letters inside a fixed circle; a second line could only clip them, and the name is the control\'s spoken label.' },
  { id: 'SR-OPT-4', files: ['Mosaic', 'ImageTile'], check: 'S4', owner: 'Building Blocks maintainers',
    reason: 'the +N count is a short number on one line by decision (UX-R5, imageMosaicReview.test.tsx); the count is in the tile\'s spoken label.' },
];
const OPT_OUTS_MAX = 4;

// Providers wrap other components and draw nothing of their own; every story already sits inside ThemeProvider.
const NOT_SWEPT = new Set(['ThemeProvider', 'IconProvider']);
const ROLES = new Set(['button', 'link', 'switch', 'checkbox', 'radio', 'tab', 'menuitem', 'adjustable', 'combobox', 'togglebutton']);
const PAIRS: readonly (readonly [string, string])[] = [
  ['marginLeft', 'marginRight'], ['paddingLeft', 'paddingRight'], ['left', 'right'], ['borderLeftWidth', 'borderRightWidth'],
  ['borderLeftColor', 'borderRightColor'], ['borderTopLeftRadius', 'borderTopRightRadius'], ['borderBottomLeftRadius', 'borderBottomRightRadius'],
];
const STORIES = path.resolve(__dirname, '../stories');
const DOCS = path.resolve(__dirname, '../../../docs/product');
const STORY_FILES = fs.readdirSync(STORIES).filter((f) => f.endsWith('.stories.tsx')).map((f) => f.replace('.stories.tsx', ''));
// Components whose stories never show them open (VideoPlayer opens on a press): the sweep renders them here as well.
const OpenSurface = (): ReactElement => <native.Txt>Video</native.Txt>;
const EXTRAS: Record<string, [string, () => ReactElement][]> = {
  VideoPlayerOpen: [
    ['Open', () => <native.VideoPlayer uri="file://clip.mp4" surface={OpenSurface} onRetry={() => {}} onClose={() => {}} />],
    ['Failed', () => <native.VideoPlayer uri="file://clip.mp4" failed surface={OpenSurface} onRetry={() => {}} onClose={() => {}} />],
  ],
};
/** Story files plus the extra fixtures: one results-table row each. */
const FILES = [...STORY_FILES, ...Object.keys(EXTRAS)].sort();

type Node = RenderResult['root'];
type Story = { render?: () => ReactElement; decorators?: ((S: () => ReactElement) => ReactElement)[]; args?: Record<string, unknown> };
type StoryModule = Record<string, unknown> & { default?: { component?: React.ComponentType<Record<string, unknown>> } };

const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const words = (n: Node): string => [n.props.children as unknown].flat().filter((x) => typeof x === 'string' || typeof x === 'number').join('').slice(0, 40);
const describeHost = (n: Node): string => `${String(n.type)}${n.props.testID ? `#${String(n.props.testID)}` : ''}${String(n.type) === 'Text' ? ` "${words(n)}"` : ''}`;
const roleOf = (n: Node): string => String(n.props.accessibilityRole ?? n.props.role ?? '');
const isControl = (n: Node): boolean => ROLES.has(roleOf(n)) || typeof n.props.onClick === 'function';
const hostsOf = (tree: RenderResult): Node[] => tree.root.findAll((n) => typeof n.type === 'string');
const insideControl = (n: Node): boolean => {
  for (let p = n.parent; p; p = p.parent) if (typeof p.type === 'string' && isControl(p)) return true;
  return false;
};

/** The exported components, by name. */
function exportedComponents(): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [name, value] of Object.entries(native)) {
    if (!/^[A-Z]/.test(name) || NOT_SWEPT.has(name)) continue;
    const t = (value as { $$typeof?: symbol } | null)?.$$typeof;
    if (typeof value === 'function' || t === Symbol.for('react.memo') || t === Symbol.for('react.forward_ref')) out.set(name, value);
  }
  return out;
}

function storiesOf(file: string): [string, () => ReactElement][] {
  const extra = EXTRAS[file];
  if (extra) return extra;
  const mod = require(`../stories/${file}.stories`) as StoryModule;
  const seen = new Set<unknown>();
  const out: [string, () => ReactElement][] = [];
  for (const [name, raw] of Object.entries(mod)) {
    if (name === 'default' || !raw || typeof raw !== 'object') continue;
    const s = raw as Story;
    const C = mod.default?.component;
    if (!s.render && !C) continue;
    const key = s.render ?? s;
    if (seen.has(key)) continue; // Light and Dark share one render; the sweep ignores the mode
    seen.add(key);
    const base = (): ReactElement => (s.render ? s.render() : React.createElement(C!, s.args ?? {}));
    out.push([name, (s.decorators ?? []).reduce<() => ReactElement>((S, d) => () => d(S), base)]);
  }
  return out;
}

async function renderAt(el: () => ReactElement, rtl: boolean): Promise<RenderResult> {
  (I18nManager as { isRTL: boolean }).isRTL = rtl;
  const tree = render(<ThemeProvider fontScale={2}>{el()}</ThemeProvider>);
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return tree;
}

function checkHosts(file: string, story: string, hosts: Node[]): Finding[] {
  const out: Finding[] = [];
  const add = (check: Check, n: Node, detail = '') => out.push({ file, story, check, where: `${describeHost(n)}${detail ? ` ${detail}` : ''}` });
  for (const n of hosts) {
    const s = flat(n.props.style);
    const text = String(n.type) === 'Text';
    if (n.props.allowFontScaling === false) add('S1', n);
    const cap = n.props.maxFontSizeMultiplier;
    if (typeof cap === 'number' && cap > 0 && cap < LABEL_SCALE_CAP) add('S2', n, `maxFontSizeMultiplier ${cap}`);
    if (text && (s.height !== undefined || s.maxHeight !== undefined)) add('S3', n, `height ${String(s.height ?? s.maxHeight)}`);
    if (text && typeof n.props.numberOfLines === 'number' && n.props.numberOfLines > 0 && insideControl(n)) add('S4', n, `numberOfLines ${n.props.numberOfLines}`);
    if (isControl(n) && (s.height !== undefined || s.maxHeight !== undefined) && n.findAll((x) => String(x.type) === 'Text').length > 0) add('S5', n, `height ${String(s.height ?? s.maxHeight)}`);
    for (const [a, b] of PAIRS) {
      if ((s[a] !== undefined || s[b] !== undefined) && s[a] !== s[b]) add('R1', n, `${a} ${String(s[a])}, ${b} ${String(s[b])}`);
    }
    if (s.direction === 'ltr' || n.props.dir === 'ltr') add('R2', n, 'direction ltr');
  }
  return out;
}

function mirrorOptOuts(file: string, story: string, ltr: Node[], rtl: Node[]): Finding[] {
  if (ltr.length !== rtl.length) return [];
  const out: Finding[] = [];
  rtl.forEach((n, i) => {
    const before = flat(ltr[i]!.props.style).flexDirection;
    if (flat(n.props.style).flexDirection === 'row-reverse' && before !== 'row-reverse') out.push({ file, story, check: 'R2', where: `${describeHost(n)} row-reverse only in right-to-left` });
  });
  return out;
}

const matches = (e: Entry, f: Finding): boolean => e.check === f.check && e.files.includes(f.file) && (!e.match || f.where.includes(e.match));
const listed = (f: Finding): Entry | undefined => ALLOWLIST.find((e) => matches(e, f)) ?? OPT_OUTS.find((e) => matches(e, f));
const show = (f: Finding): string => `${f.file}/${f.story} ${f.check} ${f.where}`;

const plant = StyleSheet.create({
  textHeight: { height: 20 }, controlHeight: { height: 30 }, oneSide: { marginLeft: 8 }, ltr: { direction: 'ltr' }, reverse: { flexDirection: 'row-reverse' }, row: { flexDirection: 'row' },
});
const findings: Finding[] = [];
const rendered = new Set<unknown>();

beforeAll(async () => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 2 });
  PixelRatio.getFontScale = () => 2;
  const components = [...exportedComponents().values()];
  try {
    for (const file of FILES) {
      for (const [story, el] of storiesOf(file)) {
        const ltrTree = await renderAt(el, false);
        const ltr = hostsOf(ltrTree);
        for (const c of components) if (!rendered.has(c) && ltrTree.UNSAFE_root.findAll((n) => n.type === c).length > 0) rendered.add(c);
        const rtlTree = await renderAt(el, true);
        const rtl = hostsOf(rtlTree);
        findings.push(...checkHosts(file, story, rtl), ...mirrorOptOuts(file, story, ltr, rtl));
        rtlTree.unmount();
        ltrTree.unmount();
      }
    }
  } finally {
    jest.restoreAllMocks();
    PixelRatio.getFontScale = () => 1;
    (I18nManager as { isRTL: boolean }).isRTL = false;
  }
}, 600000);

describe('text-scale and right-to-left sweep', () => {
  it('SR-0 the checks catch a planted case of each problem', async () => {
    const Planted = ({ rtl }: { rtl: boolean }): ReactElement => (
      <View>
        <Text allowFontScaling={false}>a</Text>
        <Text maxFontSizeMultiplier={1.2}>b</Text>
        <Text style={plant.textHeight}>c</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Go" style={plant.controlHeight}><Text numberOfLines={1}>Go</Text></Pressable>
        <View style={plant.oneSide} />
        <View style={plant.ltr} />
        <View style={rtl ? plant.reverse : plant.row} />
      </View>
    );
    const ltrTree = await renderAt(() => <Planted rtl={false} />, false);
    const rtlTree = await renderAt(() => <Planted rtl />, true);
    (I18nManager as { isRTL: boolean }).isRTL = false;
    const got = [...checkHosts('x', 'y', hostsOf(rtlTree)), ...mirrorOptOuts('x', 'y', hostsOf(ltrTree), hostsOf(rtlTree))].map((f) => f.check);
    rtlTree.unmount();
    ltrTree.unmount();
    expect([...new Set(got)].sort()).toEqual(['R1', 'R2', 'S1', 'S2', 'S3', 'S4', 'S5']);
    expect(got.filter((c) => c === 'R2')).toHaveLength(2);
  });

  it('SR-1 the story files render every component src/native/index.ts exports', () => {
    const missing = [...exportedComponents()].filter(([, c]) => !rendered.has(c)).map(([name]) => name);
    expect(exportedComponents().size).toBeGreaterThan(60);
    expect(missing).toEqual([]);
  });

  it.each(FILES)('SR-2 %s at 200%% text and right-to-left: no clipped words, no unmirrored sides (or listed)', (file) => {
    expect(findings.filter((f) => f.file === file && !listed(f)).map(show)).toEqual([]);
  });

  it('SR-3 every allowlist and opt-out entry has an id, owner and reason, names real story files, and still matches a finding', () => {
    const all = [...ALLOWLIST, ...OPT_OUTS];
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    for (const e of all) {
      expect({ id: e.id, owner: e.owner.trim().length > 0, reason: e.reason.trim().length >= 40 }).toEqual({ id: e.id, owner: true, reason: true });
      expect({ id: e.id, unknown: e.files.filter((f) => !FILES.includes(f)) }).toEqual({ id: e.id, unknown: [] });
      expect({ id: e.id, stale: e.files.filter((file) => !findings.some((f) => f.file === file && matches(e, f))) }).toEqual({ id: e.id, stale: [] });
    }
  });

  it('SR-4 the allowlist only shrinks and the opt-outs do not grow', () => {
    expect(ALLOWLIST.length).toBeLessThanOrEqual(ALLOWLIST_MAX);
    expect(OPT_OUTS.length).toBeLessThanOrEqual(OPT_OUTS_MAX);
  });

  it('SR-5 every gap is filed in A11Y-CODE-FOLLOWUPS.md, and the results table has one row per story file that matches the sweep', () => {
    const followups = fs.readFileSync(path.join(DOCS, 'A11Y-CODE-FOLLOWUPS.md'), 'utf8');
    expect(ALLOWLIST.filter((e) => !followups.includes(e.id)).map((e) => e.id)).toEqual([]);
    const table = fs.readFileSync(path.join(DOCS, 'SCALE-RTL-RESULTS.md'), 'utf8');
    const rows = new Map<string, [string, string]>();
    for (const line of table.split('\n')) {
      const m = /^\| ([A-Za-z]+) \| ([^|]+) \| ([^|]+) \|/.exec(line);
      if (m && m[1] !== 'Story') rows.set(m[1]!, [m[2]!.trim(), m[3]!.trim()]);
    }
    const cell = (file: string, scale: boolean): string => {
      const ids = [...new Set(findings.filter((f) => f.file === file && f.check.startsWith(scale ? 'S' : 'R')).map((f) => listed(f)?.id ?? 'FAIL'))].sort();
      return ids.length ? ids.join(', ') : 'pass';
    };
    expect([...rows.keys()].sort()).toEqual(FILES);
    expect(FILES.filter((f) => JSON.stringify(rows.get(f)) !== JSON.stringify([cell(f, true), cell(f, false)])).map((f) => `${f}: table ${JSON.stringify(rows.get(f))}, sweep ${JSON.stringify([cell(f, true), cell(f, false)])}`)).toEqual([]);
  });
});
