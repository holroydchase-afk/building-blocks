// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CON-1..CON-4 (abundance-town queue issue 379): the 4.5:1 baseline as a test, not a promise. Written first, red.
//   CON-1 every exported component of the /native entry has contrast coverage: a story whose default state this sweep renders, or a
//         stated reason it draws nothing.
//   CON-2 each component's default story state, rendered in light, dark, Sage light and Sage dark, keeps every text colour and every
//         accent text colour (accent words, words on the accent) at 4.5:1 against the nearest opaque fill behind it, else the page.
//   CON-3 the coverage table names only real exports and real stories (no stale rows).
//   CON-4 a summary table (component x mode: texts checked, accent texts, lowest ratio) is printed after the sweep.
// The text check is the QA-R3 helper from cycleRound2.test.tsx (nearest opaque backgroundColor up the tree, else the page),
// copied here because that file does not export it; this copy also records each pair for the table.
import { render, type RenderResult } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { type ComponentType, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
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

/** A component whose story file has another name. */
const STORY_FOR: Record<string, string> = {};
/** Exports that draw nothing of their own (no text, no colour), with the reason. */
const DRAWS_NOTHING: Record<string, string> = {};

const storyOf = (name: string): string | null => {
  const file = STORY_FOR[name] ?? name;
  return STORY_FILES.has(file) ? file : null;
};

// ---------- a minimal story runner (CSF: meta args, decorators and render; the first named export is the default state) ----------
type Decorator = (Story: ComponentType) => ReactNode;
type Story = { render?: (args: Record<string, unknown>) => ReactNode; args?: Record<string, unknown>; decorators?: Decorator[] };
type Meta = Story & { component?: ComponentType<Record<string, unknown>> };

function defaultStory(file: string): { exportName: string; element: () => ReactElement } {
  const mod = require(`../stories/${file}.stories`) as Record<string, unknown> & { default: Meta };
  const meta = mod.default;
  const entry = Object.entries(mod).find(([k, v]) => k !== 'default' && k !== '__esModule' && typeof v === 'object' && v !== null);
  if (!entry) throw new Error(`${file}.stories has no named story`);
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
interface Sweep { pairs: Pair[]; inactive: number; unparsed: number }

/** Every text colour (and placeholder) against what is behind it: translucent fills are painted over the nearest opaque fill up
 *  the tree (else the page), and the text's own alpha and any opacity between it and that fill are painted in too. */
function sweepText(tree: RenderResult, c: Record<string, string>): Sweep {
  const pairs: Pair[] = [];
  let off = 0;
  let unparsed = 0;
  const check = (n: N, color: unknown, what: string) => {
    if (color === undefined || color === null) return;
    const fg = parseColor(color);
    if (!fg) { unparsed += 1; return; }
    if (inactive(n)) { off += 1; return; }
    const layers: { rgb: string; a: number }[] = [];
    let opacity = opacityOf(flat(n.props.style).opacity);
    let bg = c.bg ?? '#FFFFFF';
    for (let p: N | null = n.parent; p; p = p.parent) {
      const s = flat(p.props.style);
      const f = parseColor(s.backgroundColor);
      if (f && f.a >= 1) { bg = f.rgb; break; }
      if (f && f.a > 0) layers.push(f);
      opacity *= opacityOf(s.opacity);
    }
    for (const l of layers.reverse()) bg = over(l.rgb, l.a, bg);
    const ink = over(fg.rgb, fg.a * opacity, bg);
    const accent = same(fg.rgb, c.accent) || same(fg.rgb, c.accentInk) || same(bg, c.accent);
    pairs.push({ what, color: ink, bg, ratio: contrast(ink, bg), accent });
  };
  for (const n of tree.root.findAll((x) => ['Text', 'TextInput'].includes(String(x.type)))) {
    const s = flat(n.props.style);
    const words = n.props.children ?? n.props.value ?? n.props.placeholder ?? '';
    const label = `${String(n.type)}${n.props.testID ? `#${String(n.props.testID)}` : ''} "${(Array.isArray(words) ? words.join('') : String(words)).slice(0, 24)}"`;
    check(n as unknown as N, s.color, label);
    if (String(n.type) === 'TextInput') check(n as unknown as N, n.props.placeholderTextColor, `placeholder ${label}`);
  }
  return { pairs, inactive: off, unparsed };
}

// ---------- the table ----------
interface Row { component: string; mode: string; texts: number; accents: number; inactive: number; unparsed: number; low: number | null; fails: number; known: string[] }
const ROWS: Row[] = [];
afterAll(() => {
  if (ROWS.length === 0) return;
  const pad = (s: string, w: number) => s.padEnd(w);
  const head = `${pad('component', 22)}${pad('mode', 11)}${pad('texts', 7)}${pad('accent', 8)}${pad('lowest', 8)}result`;
  const lines = ROWS.map((r) => `${pad(r.component, 22)}${pad(r.mode, 11)}${pad(String(r.texts), 7)}${pad(String(r.accents), 8)}${pad(r.low === null ? '-' : r.low.toFixed(2), 8)}${r.fails ? `FAIL ${r.fails}` : 'ok'}${r.known.length ? ` (known: ${r.known.join(', ')})` : ''}${r.inactive ? ` (${r.inactive} inactive, exempt)` : ''}${r.unparsed ? ` (${r.unparsed} colour not readable)` : ''}`);
  const fails = ROWS.filter((r) => r.fails).length;
  // CON-4: the summary table is part of the test output.
  console.log(`Contrast sweep (4.5:1, text and accent text): ${ROWS.length} renders, ${fails} with a failing pair\n${head}\n${lines.join('\n')}`);
});

// ---------- the tests ----------
describe('CON-1 every exported component has contrast coverage', () => {
  it('finds the components (sanity: the entry exports dozens)', () => { expect(EXPORTED.length).toBeGreaterThan(40); });
  it.each(EXPORTED)('%s is swept from a story or says why it draws nothing', (name) => {
    expect({ name, covered: storyOf(name) !== null || name in DRAWS_NOTHING }).toEqual({ name, covered: true });
  });
});

describe('CON-3 the coverage table has no stale rows', () => {
  it('every STORY_FOR and DRAWS_NOTHING key is an export, every STORY_FOR value a story file, and no reason is blank', () => {
    const stale = [...Object.keys(STORY_FOR), ...Object.keys(DRAWS_NOTHING)].filter((k) => !EXPORTED.includes(k));
    const missing = Object.values(STORY_FOR).filter((f) => !STORY_FILES.has(f));
    const blank = Object.entries(DRAWS_NOTHING).filter(([, why]) => why.trim().length < 10).map(([k]) => k);
    expect({ stale, missing, blank }).toEqual({ stale: [], missing: [], blank: [] });
  });
});

const SWEPT = EXPORTED.filter((n) => storyOf(n) !== null);
describe('CON-2 default story state: text and accent text 4.5:1 in light, dark, Sage light and Sage dark', () => {
  for (const name of SWEPT) {
    describe(name, () => {
      it.each(MODES.map((m) => [m.label, m] as const))('%s', (_label, mode) => {
        const { element } = defaultStory(storyOf(name) as string);
        const tree = render(<Canvas mode={mode}>{element()}</Canvas>);
        try {
          const { pairs, inactive: off, unparsed } = sweepText(tree, colorsFor(mode));
          const bad = pairs.filter((p) => p.ratio < 4.5);
          ROWS.push({ component: name, mode: mode.label, texts: pairs.length, accents: pairs.filter((p) => p.accent).length, inactive: off, unparsed, low: pairs.length ? Math.min(...pairs.map((p) => p.ratio)) : null, fails: bad.length, known: [] });
          expect(bad.map((p) => `${p.accent ? 'accent ' : ''}${p.what} ${p.color} on ${p.bg} is ${p.ratio.toFixed(2)}:1`)).toEqual([]);
        } finally { tree.unmount(); }
      });
    });
  }
});
