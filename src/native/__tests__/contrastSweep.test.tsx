// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CON-0..CON-4 and CON-P2 (Duet queue issue 379): the 4.5:1 baseline as a test, not a promise. CON-1..CON-4 written first, red.
//   CON-0 the checker flags a failing pair, paints translucent fills and opacity in, and counts inactive controls as exempt.
//   CON-1 every exported component of the /native entry has contrast coverage: a story whose default state this sweep renders, or a
//         stated reason it draws nothing.
//   CON-2 each component's default story state (its first story), rendered in light, dark, Sage light and Sage dark, keeps every text
//         colour and every accent text colour (accent words, words on the accent) at 4.5:1 against what is behind it.
//   CON-3 the coverage and KNOWN tables name only real exports and real stories (no stale rows).
//   CON-4 a summary table (component x mode: texts checked, accent texts, lowest ratio) is printed after the sweep.
//   CON-P2 known failures, each with an id, a reason and where it is tracked, kept as skipped tests; never a lower threshold.
// The text check grows the QA-R3 helper in cycleRound2.test.tsx (nearest opaque backgroundColor up the tree, else the page), copied
// here because that file does not export it. This copy also paints translucent fills (rgba) and opacity in, so a word on a dark
// see-through backing is measured on that backing, and skips words inside a control marked disabled: WCAG 1.4.3 exempts inactive
// controls (docs/references/ux/contrast.md). Those are counted in the table, not hidden.
import { render, type RenderResult } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { type ComponentType, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Native from '..';
import { buildTheme } from '../theme';
import { contrast, mix, SAGE_PALETTE, ThemeProvider, useTheme, type ColorPalette } from '..';

// ---------- what counts as a component, and how each is covered ----------
/** A runtime export of the entry that React can render: a PascalCase (or ALL-CAPS, like FAB) function, or a context/memo object. */
const isComponentExport = (k: string, v: unknown): boolean =>
  /^[A-Z]/.test(k) && (typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v));
const EXPORTED = Object.entries(Native).filter(([k, v]) => isComponentExport(k, v)).map(([k]) => k).sort();

const STORY_DIR = path.join(__dirname, '../stories');
const STORY_FILES = new Set(fs.readdirSync(STORY_DIR).filter((f) => f.endsWith('.stories.tsx')).map((f) => f.replace(/\.stories\.tsx$/, '')));

/** A component whose story file has another name, as `File` or `File:Story` (a named story instead of the first one). */
const STORY_FOR: Record<string, string> = {
  // The provider draws nothing until a message shows; the Open story has one on screen from mount (its first story is only a trigger).
  ToastProvider: 'Toast:Open',
};
/** Exports that draw nothing of their own (no text, no colour), with the reason. */
const DRAWS_NOTHING: Record<string, string> = {
  IconProvider: 'a context provider: hands its icon renderer to the components inside it and renders only its children',
  TabBarSpaceContext: 'a React context object holding a number (the floating tab bar height); it renders nothing',
  ThemeProvider: 'a context provider: sets the theme for the components inside it and renders only its children',
};

const storyOf = (name: string): { file: string; story?: string } | null => {
  const [file = name, story] = (STORY_FOR[name] ?? name).split(':');
  return STORY_FILES.has(file) ? { file, story } : null;
};

/** Known failing pairs, filed as P2 with an id. Each is left out of CON-2 and kept as a skipped test (CON-P2) that says why and
 *  where it is tracked; CON-2 fails if a row stops matching, so a fixed pair cannot hide here. Never a lower threshold. */
interface Known { id: string; component: string; what: RegExp; reason: string; link: string }
const KNOWN: readonly Known[] = [
  {
    id: 'CON-P2-1', component: 'StatusAction', what: /^Text "[▶■]"/,
    reason: 'its story draws the decorative icon glyphs in the page ink, on the start (green) and stop (ink) fills; StatusAction does not recolour a caller\'s icon, so the fix is in the story or a new icon-colour option',
    link: 'HANDOFF.md, "Contrast sweep", CON-P2-1 (queue issue 379)',
  },
];

// ---------- a minimal story runner (CSF: meta args, decorators and render; the first named export is the default state) ----------
type Decorator = (Story: ComponentType) => ReactNode;
type Story = { render?: (args: Record<string, unknown>) => ReactNode; args?: Record<string, unknown>; decorators?: Decorator[] };
type Meta = Story & { component?: ComponentType<Record<string, unknown>> };

function defaultStory(file: string, story?: string): { exportName: string; element: () => ReactElement } {
  const mod = require(`../stories/${file}.stories`) as Record<string, unknown> & { default: Meta };
  const meta = mod.default;
  const entry = Object.entries(mod).find(([k, v]) => (story ? k === story : k !== 'default' && k !== '__esModule') && typeof v === 'object' && v !== null);
  if (!entry) throw new Error(`${file}.stories has no story ${story ?? '(none named)'}`);
  const [exportName, raw] = entry as [string, Story];
  const args = { ...meta.args, ...raw.args };
  const draw = raw.render ?? meta.render ?? ((a: Record<string, unknown>) => (meta.component ? React.createElement(meta.component, a) : null));
  const decorators = [...(raw.decorators ?? []), ...(meta.decorators ?? [])];
  const element = () => {
    let Inner: ComponentType = (): ReactElement => <>{draw(args)}</>;
    for (const d of decorators) { const Prev: ComponentType = Inner; Inner = (): ReactElement => <>{d(Prev)}</>; }
    return <Inner />;
  };
  return { exportName, element };
}

// ---------- the modes ----------
interface Mode { label: string; dark: boolean; palette?: ColorPalette }
const MODES: readonly Mode[] = [
  { label: 'light', dark: false },
  { label: 'dark', dark: true },
  { label: 'Sage light', dark: false, palette: SAGE_PALETTE },
  { label: 'Sage dark', dark: true, palette: SAGE_PALETTE },
];

/** The Storybook canvas: safe area, theme (fixed, not the phone's settings) and the page colour behind the story. */
function Backdrop({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ padding: 16, backgroundColor: c.bg }}>{children}</View>; // eslint-disable-line react-native/no-inline-styles
}
function Canvas({ mode, children }: { mode: Mode; children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ThemeProvider dark={mode.dark} palette={mode.palette} os="web" followSystem={false}><Backdrop>{children}</Backdrop></ThemeProvider>
    </SafeAreaProvider>
  );
}
const colorsFor = (mode: Mode): Record<string, string> =>
  buildTheme({ dark: mode.dark, palette: mode.palette, os: 'web' }).c as unknown as Record<string, string>;

// ---------- the text check ----------
type N = { parent: N | null; props: Record<string, unknown>; type: unknown };
const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const hex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
const same = (a: string, b: string | undefined) => b !== undefined && a.toUpperCase() === b.toUpperCase();

/** A colour as #RRGGBB plus its alpha (rgb()/rgba()/#RRGGBB/#RRGGBBAA), or null for anything else ('transparent', names, unset). */
function parseColor(v: unknown): { rgb: string; a: number } | null {
  if (typeof v !== 'string') return null;
  if (hex(v)) return { rgb: v.toUpperCase(), a: 1 };
  const h3 = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])?$/.exec(v); // #RGB and #RGBA (QA-R3)
  if (h3) return { rgb: `#${[h3[1], h3[2], h3[3]].map((d) => `${d}${d}`).join('')}`.toUpperCase(), a: h3[4] === undefined ? 1 : parseInt(`${h3[4]}${h3[4]}`, 16) / 255 };
  const h8 = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})$/.exec(v);
  if (h8) return { rgb: `#${(h8[1] as string).toUpperCase()}`, a: parseInt(h8[2] as string, 16) / 255 };
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(v);
  if (!m) return null;
  const to = (x: string | undefined) => Math.min(255, Number(x)).toString(16).padStart(2, '0');
  return { rgb: `#${to(m[1])}${to(m[2])}${to(m[3])}`.toUpperCase(), a: m[4] === undefined ? 1 : Math.min(1, Number(m[4])) };
}
/** A style's opacity as a number: an Animated value is read at its current value; anything else is 1. */
const opacityOf = (v: unknown): number => {
  const x = typeof v === 'object' && v !== null && typeof (v as { __getValue?: unknown }).__getValue === 'function' ? (v as { __getValue: () => unknown }).__getValue() : v;
  return typeof x === 'number' && Number.isFinite(x) ? x : 1;
};
/** Paints `top` at alpha `a` over the opaque `under`. */
const over = (top: string, a: number, under: string): string => mix(under, top, a);

/** A text inside a control that says it is inactive: WCAG 1.4.3 exempts it (docs/references/ux/contrast.md). Counted, not checked. */
const inactive = (n: N): boolean => {
  for (let p: N | null = n; p; p = p.parent) {
    const st = p.props.accessibilityState as { disabled?: boolean } | undefined;
    if (st?.disabled === true || p.props['aria-disabled'] === true) return true;
  }
  return false;
};

interface Pair { what: string; color: string; bg: string; ratio: number; accent: boolean }
interface Sweep { pairs: Pair[]; inactive: number; unparsed: number; emoji: number; unreadable: string[] }

/** Words that are only emoji: colour emoji are drawn in their own colours, whatever `color` says. */
const EMOJI_ONLY = /^(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|\p{Emoji_Modifier}|\u200D|\uFE0F|\s)+$/u;
/** What a word with no colour of its own is drawn in: the nearest host Text above it that has one (already checked there, so
 *  'inherited'), else the platform default, black on iPhone, Android and react-native-web (QA-R2). */
const PLATFORM_DEFAULT_INK = '#000000';
const inheritedColor = (n: N): 'inherited' | null => {
  for (let p: N | null = n.parent; p; p = p.parent) {
    if (p.type === 'Text' && flat(p.props.style).color != null) return 'inherited';
  }
  return null;
};

/** Every text colour (and placeholder) against what is behind it: translucent fills are painted over the nearest opaque fill up
 *  the tree (else the page), and the text's own alpha and any opacity between it and that fill are painted in too. */
function sweepText(tree: RenderResult, c: Record<string, string>): Sweep {
  const pairs: Pair[] = [];
  let off = 0;
  let unparsed = 0;
  let emoji = 0;
  const unreadable: string[] = []; // colours the checker cannot read, other than 'transparent': CON-2 fails on any (QA-R3)
  const check = (n: N, color: unknown, what: string, platformDefault = false) => {
    if (color === undefined || color === null) return;
    const fg = parseColor(color);
    if (!fg) { unparsed += 1; if (color !== 'transparent') unreadable.push(`${what} ${String(color)}`); return; }
    if (inactive(n)) { off += 1; return; }
    const layers: { rgb: string; a: number }[] = [];
    let opacity = opacityOf(flat(n.props.style).opacity);
    let bg = c.bg ?? '#FFFFFF';
    for (let p: N | null = n.parent; p; p = p.parent) {
      // Host views only: the render tree also holds each composite (View, Pressable...) with the same style, which would paint
      // every translucent fill and opacity in twice (QA-R1).
      if (typeof p.type !== 'string') continue;
      const s = flat(p.props.style);
      const f = parseColor(s.backgroundColor);
      if (f && f.a >= 1) { bg = f.rgb; break; }
      if (f && f.a > 0) layers.push(f);
      opacity *= opacityOf(s.opacity);
    }
    for (const l of layers.reverse()) bg = over(l.rgb, l.a, bg);
    const ink = over(fg.rgb, fg.a * opacity, bg);
    // The default black is not an accent colour, even where accentInk happens to be black.
    const accent = (!platformDefault && (same(fg.rgb, c.accent) || same(fg.rgb, c.accentInk))) || same(bg, c.accent);
    pairs.push({ what, color: ink, bg, ratio: contrast(ink, bg), accent });
  };
  for (const n of tree.root.findAll((x) => ['Text', 'TextInput'].includes(String(x.type)))) {
    const s = flat(n.props.style);
    const words = n.props.children ?? n.props.value ?? n.props.placeholder ?? '';
    const text = Array.isArray(words) ? words.join('') : String(words);
    const label = `${String(n.type)}${n.props.testID ? `#${String(n.props.testID)}` : ''} "${text.slice(0, 24)}"`;
    if (s.color != null) check(n as unknown as N, s.color, label);
    else if (inheritedColor(n as unknown as N) === 'inherited') { /* drawn in its parent's colour, checked there */ }
    else if (EMOJI_ONLY.test(text)) emoji += 1;
    else check(n as unknown as N, PLATFORM_DEFAULT_INK, `${label} (no colour: default black)`, true);
    if (String(n.type) === 'TextInput') check(n as unknown as N, n.props.placeholderTextColor, `placeholder ${label}`);
  }
  return { pairs, inactive: off, unparsed, emoji, unreadable };
}

// ---------- the table ----------
interface Row { component: string; mode: string; texts: number; accents: number; inactive: number; unparsed: number; emoji: number; low: number | null; fails: number; known: string[] }
const ROWS: Row[] = [];
/** CON-4: one line per render, after the sweep. Printed by the last test (console output from afterAll is lost when Jest runs many files). */
function summaryTable(): string {
  const pad = (s: string, w: number) => s.padEnd(w);
  const head = `${pad('component', 22)}${pad('mode', 11)}${pad('texts', 7)}${pad('accent', 8)}${pad('lowest', 8)}result`;
  const lines = ROWS.map((r) => `${pad(r.component, 22)}${pad(r.mode, 11)}${pad(String(r.texts), 7)}${pad(String(r.accents), 8)}${pad(r.low === null ? '-' : r.low.toFixed(2), 8)}${r.fails ? `FAIL ${r.fails}` : 'ok'}${r.known.length ? ` (known: ${r.known.join(', ')})` : ''}${r.inactive ? ` (${r.inactive} inactive, exempt)` : ''}${r.unparsed ? ` (${r.unparsed} colour not readable)` : ''}${r.emoji ? ` (${r.emoji} emoji, own colours)` : ''}`);
  const fails = ROWS.filter((r) => r.fails).length;
  return `Contrast sweep (4.5:1, text and accent text): ${ROWS.length} renders, ${fails} with a failing pair\n${head}\n${lines.join('\n')}`;
}

// ---------- the tests ----------
/* eslint-disable react-native/no-color-literals, react-native/no-inline-styles -- CON-0 fixtures are literal colours on purpose */
describe('CON-0 the checker itself (so a green sweep means something)', () => {
  const light = MODES[0] as Mode;
  const sweepUi = (ui: ReactElement) => { const t = render(<Canvas mode={light}>{ui}</Canvas>); try { return sweepText(t, colorsFor(light)); } finally { t.unmount(); } };
  it('flags grey words on the page and passes ink', () => {
    const { pairs } = sweepUi(<View><Text style={{ color: '#999999' }}>grey</Text><Text style={{ color: colorsFor(light).ink }}>ink</Text></View>);
    expect(pairs.map((p) => p.ratio >= 4.5)).toEqual([false, true]);
  });
  it('paints a translucent backing over the fill behind it (white on 72% black over the page passes; on 10% black fails)', () => {
    const { pairs } = sweepUi(<View>
      <View style={{ backgroundColor: 'rgba(0,0,0,0.72)' }}><Text style={{ color: '#FFFFFF' }}>dark backing</Text></View>
      <View style={{ backgroundColor: 'rgba(0,0,0,0.1)' }}><Text style={{ color: '#FFFFFF' }}>light backing</Text></View>
    </View>);
    expect(pairs.map((p) => p.ratio >= 4.5)).toEqual([true, false]);
  });
  it('paints opacity between the words and their fill into the words', () => {
    const { pairs } = sweepUi(<View style={{ opacity: 0.3 }}><Text style={{ color: colorsFor(light).ink }}>faded</Text></View>);
    expect(pairs.map((p) => p.ratio >= 4.5)).toEqual([false]);
  });
  it('counts words inside a control marked inactive as exempt (WCAG 1.4.3) instead of checking them', () => {
    const r = sweepUi(<View accessibilityState={{ disabled: true }}><Text style={{ color: '#CCCCCC' }}>off</Text></View>);
    expect({ pairs: r.pairs.length, inactive: r.inactive }).toEqual({ pairs: 0, inactive: 1 });
  });
});

// Post-build (qa-tdd, PR 200): the checker's boundaries, both directions of each rule.
describe('CON-0 post-build: checker boundaries', () => {
  const light = MODES[0] as Mode;
  const sweepUi = (ui: ReactElement) => { const t = render(<Canvas mode={light}>{ui}</Canvas>); try { return sweepText(t, colorsFor(light)); } finally { t.unmount(); } };
  it('reads an 8-digit hex colour with its alpha painted in (white at 50% on the light page fails; ink at 100% passes)', () => {
    const { pairs } = sweepUi(<View><Text style={{ color: '#FFFFFF80' }}>half white</Text><Text style={{ color: `${colorsFor(light).ink}FF` }}>ink</Text></View>);
    expect(pairs.map((p) => p.ratio >= 4.5)).toEqual([false, true]);
  });
  it('reads rgb() without alpha as opaque and rgba() with alpha 0 as the fill itself (1:1)', () => {
    const { pairs } = sweepUi(<View><Text style={{ color: 'rgb(0, 0, 0)' }}>black</Text><Text style={{ color: 'rgba(0,0,0,0)' }}>gone</Text></View>);
    expect(pairs.map((p) => Number(p.ratio.toFixed(2)))).toEqual([Number(contrast('#000000', colorsFor(light).bg as string).toFixed(2)), 1]);
  });
  it('QA-R1 paints one translucent layer once (a 40% black layer over the page, not 64%)', () => {
    const { pairs } = sweepUi(<View style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}><Text style={{ color: '#FFFFFF' }}>w</Text></View>);
    expect(pairs.map((p) => p.bg)).toEqual([mix(colorsFor(light).bg as string, '#000000', 0.4).toUpperCase()]);
  });
  it('QA-R1 paints two translucent layers in order, each once (two 40% black layers over the page)', () => {
    const { pairs } = sweepUi(<View style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}><View style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}><Text style={{ color: '#FFFFFF' }}>w</Text></View></View>);
    const expected = mix(mix(colorsFor(light).bg as string, '#000000', 0.4), '#000000', 0.4);
    expect(pairs.map((p) => p.bg)).toEqual([expected.toUpperCase()]);
  });
  it('QA-R1 paints an opacity between the words and their fill in once (ink at 50% measures as ink half over the page)', () => {
    const c = colorsFor(light);
    const { pairs } = sweepUi(<View style={{ opacity: 0.5 }}><Text style={{ color: c.ink }}>half</Text></View>);
    expect(pairs.map((p) => p.color)).toEqual([mix(c.bg as string, c.ink as string, 0.5).toUpperCase()]);
  });
  it('stops at the nearest opaque fill: a translucent layer above it does not change the words\' background', () => {
    const { pairs } = sweepUi(<View style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}><View style={{ backgroundColor: '#FFFFFF' }}><Text style={{ color: '#000000' }}>b</Text></View></View>);
    expect(pairs.map((p) => p.bg)).toEqual(['#FFFFFF']);
  });
  it('checks a placeholder colour on its own (a pale placeholder fails even when the typed words pass)', () => {
    const { pairs } = sweepUi(<TextInput value="" placeholder="Search" placeholderTextColor="#CCCCCC" style={{ color: colorsFor(light).ink }} />);
    expect(pairs.map((p) => [p.what.startsWith('placeholder'), p.ratio >= 4.5])).toEqual([[false, true], [true, false]]);
  });
  it('exempts only words inside the inactive control: a pale word next to it, outside, is still checked and fails', () => {
    const r = sweepUi(<View><View accessibilityState={{ disabled: true }}><Text style={{ color: '#CCCCCC' }}>off</Text></View><Text style={{ color: '#CCCCCC' }}>on</Text></View>);
    expect({ fails: r.pairs.filter((p) => p.ratio < 4.5).map((p) => p.what), inactive: r.inactive }).toEqual({ fails: ['Text "on"'], inactive: 1 });
  });
  it('treats aria-disabled like accessibilityState.disabled, and disabled: false as active', () => {
    const r = sweepUi(<View><View aria-disabled><Text style={{ color: '#CCCCCC' }}>a</Text></View><View accessibilityState={{ disabled: false }}><Text style={{ color: '#CCCCCC' }}>b</Text></View></View>);
    expect({ checked: r.pairs.map((p) => p.what), inactive: r.inactive }).toEqual({ checked: ['Text "b"'], inactive: 1 });
  });
  it('marks accent words and words on the accent fill as accent texts, and page ink as not', () => {
    const c = colorsFor(light);
    const { pairs } = sweepUi(<View><Text style={{ color: c.accent }}>a</Text><View style={{ backgroundColor: c.accent }}><Text style={{ color: c.onAccent ?? '#FFFFFF' }}>b</Text></View><Text style={{ color: c.ink }}>c</Text></View>);
    expect(pairs.map((p) => p.accent)).toEqual([true, true, false]);
  });
  const dark = MODES[1] as Mode;
  const sweepDark = (ui: ReactElement) => { const t = render(<Canvas mode={dark}>{ui}</Canvas>); try { return sweepText(t, colorsFor(dark)); } finally { t.unmount(); } };
  it('QA-R2 measures words with no colour of their own as the platform default black (they fail on the dark page; ink passes)', () => {
    const { pairs } = sweepDark(<View><Text>plain</Text><Text style={{ color: colorsFor(dark).ink }}>ink</Text></View>);
    expect(pairs.map((p) => [p.what, p.ratio >= 4.5, p.accent])).toEqual([['Text "plain" (no colour: default black)', false, false], ['Text "ink"', true, false]]);
  });
  it('QA-R2 a word with no colour inside a coloured Text takes that colour and is checked once, on the outer Text', () => {
    const { pairs } = sweepDark(<Text style={{ color: colorsFor(dark).ink }}>outer <Text style={{ fontWeight: '700' }}>bold</Text></Text>);
    expect(pairs.map((p) => p.ratio >= 4.5)).toEqual([true]);
  });
  it('QA-R2 an emoji with no colour is counted as drawn in its own colours, not measured; a coloured glyph is still measured', () => {
    const r = sweepDark(<View><Text>{'❤️'}</Text><Text>{'👍🏽'}</Text><Text style={{ color: '#000000' }}>{'■'}</Text></View>);
    expect({ emoji: r.emoji, checked: r.pairs.map((p) => p.what) }).toEqual({ emoji: 2, checked: ['Text "■"'] });
  });
  it('QA-R3 reads a short hex colour (#999 grey words on the light page are measured and fail, not skipped)', () => {
    const r = sweepUi(<View><Text style={{ color: '#999' }}>grey</Text><Text style={{ color: '#000F' }}>black</Text></View>);
    expect({ ok: r.pairs.map((p) => p.ratio >= 4.5), unreadable: r.unreadable }).toEqual({ ok: [false, true], unreadable: [] });
  });
  it('QA-R3 names a colour it cannot read (a CSS name like white) instead of passing it; transparent words are drawn nowhere and stay a count', () => {
    const r = sweepUi(<View><Text style={{ color: 'white' }}>w</Text><Text style={{ color: 'transparent' }}>t</Text></View>);
    expect({ pairs: r.pairs.length, unreadable: r.unreadable, unparsed: r.unparsed }).toEqual({ pairs: 0, unreadable: ['Text "w" white'], unparsed: 2 });
  });
  it('the story runner refuses a named story that does not exist (so a STORY_FOR typo fails CON-3, not silently sweeps another story)', () => {
    expect(() => defaultStory('Toast', 'NoSuchStory')).toThrow(/no story NoSuchStory/);
  });
});

/* eslint-enable react-native/no-color-literals, react-native/no-inline-styles */

describe('CON-1 every exported component has contrast coverage', () => {
  it('finds the components (sanity: the entry exports dozens)', () => { expect(EXPORTED.length).toBeGreaterThan(40); });
  it.each(EXPORTED)('%s is swept from a story or says why it draws nothing', (name) => {
    expect({ name, covered: storyOf(name) !== null || name in DRAWS_NOTHING }).toEqual({ name, covered: true });
  });
});

describe('CON-3 the coverage table has no stale rows', () => {
  it('every STORY_FOR and DRAWS_NOTHING key is an export, every STORY_FOR value a real story, no reason is blank, and every KNOWN row names a swept component, an id and a link', () => {
    const stale = [...Object.keys(STORY_FOR), ...Object.keys(DRAWS_NOTHING)].filter((k) => !EXPORTED.includes(k));
    const missing = Object.entries(STORY_FOR).filter(([name]) => {
      const at = storyOf(name);
      if (!at) return true;
      try { defaultStory(at.file, at.story); return false; } catch { return true; }
    }).map(([name]) => name);
    const blank = Object.entries(DRAWS_NOTHING).filter(([, why]) => why.trim().length < 10).map(([k]) => k);
    const knownStale = KNOWN.filter((k) => storyOf(k.component) === null || !/^CON-P2-\d+$/.test(k.id) || k.reason.length < 20 || !k.link.startsWith('HANDOFF.md')).map((k) => k.id);
    expect({ stale, missing, blank, knownStale }).toEqual({ stale: [], missing: [], blank: [], knownStale: [] });
  });
});

const SWEPT = EXPORTED.filter((n) => storyOf(n) !== null);
const fmt = (p: Pair) => `${p.accent ? 'accent ' : ''}${p.what} ${p.color} on ${p.bg} is ${p.ratio.toFixed(2)}:1`;
const sweepOne = (name: string, mode: Mode): Sweep => {
  const at = storyOf(name) as { file: string; story?: string };
  const { element } = defaultStory(at.file, at.story);
  const tree = render(<Canvas mode={mode}>{element()}</Canvas>);
  try { return sweepText(tree, colorsFor(mode)); } finally { tree.unmount(); }
};

describe('CON-2 default story state: text and accent text 4.5:1 in light, dark, Sage light and Sage dark', () => {
  for (const name of SWEPT) {
    describe(name, () => {
      it.each(MODES.map((m) => [m.label, m] as const))('%s', (_label, mode) => {
        const { pairs, inactive: off, unparsed, emoji, unreadable } = sweepOne(name, mode);
        const known = KNOWN.filter((k) => k.component === name);
        const isKnown = (p: Pair) => known.some((k) => k.what.test(p.what));
        const bad = pairs.filter((p) => p.ratio < 4.5);
        const unknownBad = bad.filter((p) => !isKnown(p));
        const knownHit = known.filter((k) => bad.some((p) => k.what.test(p.what))).map((k) => k.id);
        ROWS.push({ component: name, mode: mode.label, texts: pairs.length, accents: pairs.filter((p) => p.accent).length, inactive: off, unparsed, emoji, low: pairs.filter((p) => !isKnown(p)).reduce<number | null>((m, p) => (m === null ? p.ratio : Math.min(m, p.ratio)), null), fails: unknownBad.length, known: knownHit });
        // A KNOWN row that no longer fails must be removed (and its CON-P2 test unskipped), so a fixed pair cannot hide here.
        expect({ failing: unknownBad.map(fmt), knownStillFailing: knownHit, unreadable }).toEqual({ failing: [], knownStillFailing: known.map((k) => k.id), unreadable: [] });
      });
    });
  }
});

describe('CON-P2 known failures, filed and skipped with their reason (never a lower threshold)', () => {
  for (const k of KNOWN) {
    // Skipped on purpose: see `reason` and `link`. Unskip once fixed; CON-2 goes red when this row stops matching.
    it.skip(`${k.id} ${k.component}: ${k.reason} (tracked in ${k.link})`, () => {
      const bad = MODES.flatMap((m) => sweepOne(k.component, m).pairs.filter((p) => k.what.test(p.what) && p.ratio < 4.5).map((p) => `${m.label}: ${fmt(p)}`));
      expect(bad).toEqual([]);
    });
  }
});

describe('CON-4 summary table', () => {
  it('prints one line per component and mode after the sweep (every render, when the whole file runs)', () => {
    const table = summaryTable();
    process.stdout.write(`\n${table}\n`); // the table is part of the test output (console.log is hidden in multi-file runs)
    expect([0, SWEPT.length * MODES.length]).toContain(ROWS.length);
    expect(table.split('\n')).toHaveLength(ROWS.length + 2);
  });
});
