// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Cycle building-blocks v1, review round 2 (docs/cycles/building-blocks/CYCLE.md, ux-review-dev.md). Written first, red, by qa-tdd, 2026-12-01.
// Every test title carries its finding ID.
//   ARC-R1 (CYCLE risk 1): two target regimes. kit.tsx and chat/Composer.tsx size controls from MIN_TARGET (48); the baseline is theme.minTarget (44).
//   UX-R10 spinner arc and track; UX-R12 spacing; UX-R13 overlay stories; UX-R15 hit areas;
//   QA-R2 Off switch thumb; QA-R3 contrast and target assertions for six components and three target-applicability checks.
// Source-text checks (no 44/48 literals, docs, capture coverage) live in cycleRound2Source.test.ts.
import { render, screen, type RenderResult } from '@testing-library/react-native';
import React, { type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, Switch as RNSwitch, Text, View } from 'react-native';
import {
  Accordion, AddCard, AddTile, AlertDialog, AvatarTile, BackButton, BottomSheet, Button, Choice, Chip, contrast, Divider, EmptyState, ErrorState,
  Field, IconButton, ImageTile, KeyboardAvoidingForm, ListRow, Loading, MenuRow, Notice, PasswordField, Progress, PullToRefresh, Rating, SearchField,
  Slider, Spinner, SPACE, Stepper, StickySectionList, Switch, Textarea, Skeleton, ThemeProvider,
} from '..';
import { Composer } from '../../chat/Composer';
import { buildTheme, ThemeContext } from '../theme';
import { eachTheme, expectTargets } from './modes';
import { PHONE_HEIGHT } from '../stories/helpers';

type N = { parent: N | null; props: Record<string, unknown>; type: unknown };
const noop = () => {};
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const hex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

// ---------- ARC-R1: every kit control's target follows theme.minTarget ----------
const ROLES = new Set(['button', 'link', 'switch', 'checkbox', 'radio', 'tab', 'menuitem', 'adjustable', 'combobox', 'togglebutton']);
interface Box { key: string; h: number; w: number | null }
/** Every pressable (and text box) with the height and width its style and hit slop declare. */
const boxes = (tree: RenderResult): Box[] => {
  const out: Box[] = [];
  for (const n of tree.root.findAll((x) => typeof x.type === 'string')) {
    const role = String(n.props.accessibilityRole ?? n.props.role ?? '');
    if (!ROLES.has(role) && String(n.type) !== 'TextInput') continue;
    const s = flat(n.props.style);
    const slop = (n.props.hitSlop ?? {}) as Record<string, number>;
    const h = Math.max(Number(s.minHeight ?? 0), Number(s.height ?? 0)) + (slop.top ?? 0) + (slop.bottom ?? 0);
    const wSet = s.minWidth !== undefined || s.width !== undefined;
    const w = Math.max(Number(s.minWidth ?? 0), Number(s.width ?? 0)) + (slop.left ?? 0) + (slop.right ?? 0);
    out.push({ key: `${String(n.type)}:${String(n.props.accessibilityLabel ?? n.props.testID ?? role)}`, h, w: wSet ? w : null });
  }
  return out;
};
/** The same UI under a theme whose minTarget is `min` (everything else the default theme). */
const underTarget = (min: number, ui: ReactElement) => <ThemeContext.Provider value={{ ...buildTheme(), minTarget: min }}>{ui}</ThemeContext.Provider>;
const BIG = 60;
/** A size that was derived from the target grows by exactly the target's growth (BIG - 44). A fixed size above 62 (a deliberately big tile) is exempt. */
const follows = (a: number, b: number): boolean => a > 62 || b - a === BIG - 44;

const noopP = { onPress: noop };
const ICON = { sf: 'plus', md: 'add' };
const KIT: Array<[string, () => ReactElement]> = [
  ['Button primary', () => <Button label="Save" {...noopP} />],
  ['Button secondary', () => <Button label="Save" variant="secondary" {...noopP} />],
  ['Button quiet link', () => <Button label="Skip" variant="quiet" role="link" {...noopP} />],
  ['IconButton', () => <IconButton label="Add" text="Add" icon={ICON} {...noopP} />],
  ['MenuRow', () => <MenuRow text="Settings" icon={ICON} {...noopP} />],
  ['ListRow pressable', () => <ListRow title="Name" subtitle="Detail" {...noopP} />],
  ['BackButton', () => <BackButton to="Home" {...noopP} />],
  ['AvatarTile', () => <AvatarTile name="Team" count={2} avatars={['Sam Smith', 'Jo Lee']} picked={false} across={3} {...noopP} />],
  ['AddTile', () => <AddTile label="Add items" {...noopP} />],
  ['AddCard', () => <AddCard label="Add items" title="Add items" icon={ICON} {...noopP}>{null}</AddCard>],
  ['Choice checkbox', () => <Choice kind="checkbox" label="Alerts" title="Alerts" checked={false} {...noopP} />],
  ['Choice radio', () => <Choice kind="radio" label="Alerts" title="Alerts" checked {...noopP} />],
  ['Choice switch', () => <Choice kind="switch" label="Alerts" title="Alerts" checked {...noopP} />],
  ['Field', () => <Field label="Name" value="" onChangeText={noop} />],
  ['Chip', () => <Chip icon={ICON} label="Filter" set={false} {...noopP} />],
  ['SearchField', () => <SearchField label="Search" {...noopP} />],
  ['AlertDialog', () => <AlertDialog title="Delete?" keep="Keep" destroy="Delete" onKeep={noop} onDestroy={noop} />],
  ['BottomSheet', () => <BottomSheet testID="sheet" label="Options" onClose={noop}><Text>Hi</Text></BottomSheet>],
  ['ImageTile pressable', () => <ImageTile label="Photo" {...noopP}><View /></ImageTile>],
  ['ErrorState', () => <ErrorState line="Nothing came back." onRetry={noop} />],
  ['EmptyState with button', () => <EmptyState title="Nothing yet" line="Add one." button={{ label: 'Add', onPress: noop }} />],
  ['Notice with OK', () => <Notice text="Saved." onClose={noop} />],
  ['chat Composer', () => <Composer status="idle" onSend={noop} onStop={noop} />],
];

describe('ARC-R1 every kit control sizes its target from theme.minTarget (44 baseline), never from MIN_TARGET (48)', () => {
  it.each(KIT)('ARC-R1 %s: each pressable grows by the same amount the theme target grows', (_name, ui) => {
    const small = render(underTarget(44, ui())); const a = boxes(small); small.unmount();
    const big = render(underTarget(BIG, ui())); const b = boxes(big); big.unmount();
    expect(a.length).toBeGreaterThan(0);
    const bad: string[] = [];
    a.forEach((x, i) => {
      const y = b[i];
      if (!y) { bad.push(`${x.key} disappeared`); return; }
      if (!follows(x.h, y.h)) bad.push(`${x.key} height ${x.h} -> ${y.h} when minTarget 44 -> ${BIG} (a fixed size, not theme.minTarget)`);
      if (x.w !== null && y.w !== null && !follows(x.w, y.w)) bad.push(`${x.key} width ${x.w} -> ${y.w} when minTarget 44 -> ${BIG}`);
    });
    expect(bad).toEqual([]);
  });

  it.each(KIT)('ARC-R1 %s: at the baseline no pressable is declared at 48 (the old MIN_TARGET regime)', (_name, ui) => {
    const t = render(<P>{ui()}</P>); const a = boxes(t); t.unmount();
    expect(a.filter((x) => x.h === 48 || x.w === 48).map((x) => `${x.key} is ${x.w ?? '-'}x${x.h}`)).toEqual([]);
  });

  it('ARC-R1 Button at the baseline is exactly theme.minTarget tall and wide (44)', () => {
    const t = render(<P><Button label="Save" onPress={noop} /></P>);
    const s = flat(t.getByLabelText('Save').props.style);
    expect({ h: s.minHeight, w: s.minWidth }).toEqual({ h: buildTheme().minTarget, w: buildTheme().minTarget });
  });

  it('ARC-R1 Easy view is its own preset: theme.minTarget is 48 with Easy view on, 44 off', () => {
    expect([buildTheme().minTarget, buildTheme({ easyView: true }).minTarget]).toEqual([44, 48]);
  });

  it.each(KIT)('ARC-R1 %s: with Easy view on every pressable is at least 48', (_name, ui) => {
    const t = render(<P easyView>{ui()}</P>); const a = boxes(t); t.unmount();
    expect(a.filter((x) => x.h < 48 || (x.w !== null && x.w < 48)).map((x) => `${x.key} is ${x.w ?? '-'}x${x.h}`)).toEqual([]);
  });
});

// ---------- UX-R10: spinner arc and track ----------
const arcOf = (tree: RenderResult): string => String((tree.UNSAFE_getByType(ActivityIndicator) as unknown as { props: { color?: string } }).props.color);
const trackOf = (tree: RenderResult, id: string): string | null => {
  const n = tree.queryByTestId(id, { includeHiddenElements: true });
  if (!n) return null;
  const s = flat(n.props.style);
  return hex(s.borderColor) ? s.borderColor : hex(s.backgroundColor) ? s.backgroundColor : null;
};
// react-native-web draws the track as the arc colour at 20 percent opacity, which can never reach 3:1 against the page, so
// the track must be our own element (testID ending -track) with its own colour.
eachTheme('UX-R10 Spinner: arc is at least 3:1 against the page and the track element is too',
  () => <Spinner label="Loading messages" showLabel testID="sp" />,
  (tree, theme) => {
    const track = trackOf(tree, 'sp-track');
    expect({ arc: contrast(arcOf(tree), theme.c.bg) >= 3, track: track !== null && contrast(track, theme.c.bg) >= 3 }).toEqual({ arc: true, track: true });
  });
eachTheme('UX-R10 Loading: arc is at least 3:1 against the page and the track element (testID loading-track) is too',
  () => <Loading words="Loading messages" />,
  (tree, theme) => {
    const track = trackOf(tree, 'loading-track');
    expect({ arc: contrast(arcOf(tree), theme.c.bg) >= 3, track: track !== null && contrast(track, theme.c.bg) >= 3 }).toEqual({ arc: true, track: true });
  });

// ---------- UX-R12: spacing and alignment ----------
const margin = (s: Record<string, unknown>, side: 'Top' | 'Bottom'): number => Number(s[`margin${side}`] ?? s.marginVertical ?? s.margin ?? 0);
describe('UX-R12 Divider keeps 8 pt between the rule and the rows around it', () => {
  it.each([['plain', <Divider key="p" testID="d" />], ['with a word', <Divider key="l" testID="d" label="or" />]])('UX-R12 %s', (_n, ui) => {
    render(<P>{ui}</P>);
    const s = flat(screen.getByTestId('d', { includeHiddenElements: true }).props.style);
    expect({ top: margin(s, 'Top') >= SPACE.sm, bottom: margin(s, 'Bottom') >= SPACE.sm }).toEqual({ top: true, bottom: true });
  });
});
describe('UX-R12 Spinner leaves 16 pt below it so the next row does not touch', () => {
  it.each([['block', false], ['inline', true]])('UX-R12 %s', (_n, inline) => {
    render(<P><Spinner label="Saving" showLabel inline={inline} testID="sp" /></P>);
    expect(margin(flat(screen.getByTestId('sp').props.style), 'Bottom')).toBeGreaterThanOrEqual(SPACE.lg);
  });
});
describe('UX-R12 Accordion body text starts where the header text starts (web focus ring included)', () => {
  const inset = (s: Record<string, unknown>): number =>
    Number(s.borderStartWidth ?? s.borderLeftWidth ?? s.borderWidth ?? 0) + Number(s.paddingStart ?? s.paddingLeft ?? s.paddingHorizontal ?? s.padding ?? 0);
  it.each([['web', 'web'], ['phone', 'ios']])('UX-R12 %s', (_n, os) => {
    render(<P os={os}><Accordion testID="a" defaultOpen={['x']} items={[{ key: 'x', title: 'Header', children: <Text>Body</Text> }]} /></P>);
    expect(inset(flat(screen.getByTestId('a-body-x').props.style))).toBe(inset(flat(screen.getByTestId('a-header-x').props.style)));
  });
});

// ---------- UX-R13: overlay stories show the overlay ----------
describe('UX-R13 overlay stories have a dedicated Open story that shows the overlay', () => {
  const load = (name: string): { Open?: { render: () => ReactElement; globals: unknown } } => require(`../stories/${name}.stories`);
  it('UX-R13 Toast Open: the toast is on screen', async () => {
    const { Open } = load('Toast');
    expect(typeof Open?.render).toBe('function');
    render(<P>{Open!.render()}</P>);
    expect(await screen.findByTestId('toast')).toBeTruthy();
  });
  it('UX-R13 ImageViewer Open: the viewer dialog is on screen', async () => {
    const { Open } = load('ImageViewer');
    expect(typeof Open?.render).toBe('function');
    render(<P>{Open!.render()}</P>);
    expect(await screen.findByLabelText('Close')).toBeTruthy();
  });
  it('UX-R13 Menu Open: the menu items are on screen', async () => {
    const { Open } = load('Menu');
    expect(typeof Open?.render).toBe('function');
    render(<P>{Open!.render()}</P>);
    expect(await screen.findByTestId('menu-item-0')).toBeTruthy();
  });
  it('UX-R13 FAB: the story frame is as tall as the capture phone (700) so the FAB sits at the bottom edge the copy promises', () => {
    const { Light } = require('../stories/FAB.stories') as { Light: { render: () => ReactElement } };
    render(<P>{Light.render()}</P>);
    // Start at the FAB's parent: the FAB pressable's own minHeight is the 44 pt target, not the frame.
    const fab = screen.getByLabelText('Add item') as unknown as N;
    let size = 0;
    for (let n: N | null = fab.parent; n; n = n.parent) {
      const s = flat(n.props.style);
      size = Math.max(size, Number(s.height ?? 0), Number(s.minHeight ?? 0));
    }
    expect(size).toBe(PHONE_HEIGHT);
  });
});

// ---------- QA-R2: Switch Off thumb against the Off track ----------
eachTheme('QA-R2 Switch Off: the thumb is at least 3:1 against the Off track in every theme and mode',
  () => <Switch label="Alerts" value={false} onValueChange={noop} />,
  (tree) => {
    const sw = tree.UNSAFE_getByType(RNSwitch);
    const track = (sw.props.trackColor as { false: string }).false;
    expect(`${contrast(String(sw.props.thumbColor), track) >= 3} ${contrast(String(sw.props.thumbColor), track).toFixed(2)}`).toMatch(/^true/);
  });
eachTheme('QA-R2 Choice kind=switch Off: the thumb is at least 3:1 against the Off track in every theme and mode',
  () => <Choice kind="switch" label="Alerts" title="Alerts" checked={false} onPress={noop} />,
  (tree) => {
    const sw = tree.UNSAFE_getByType(RNSwitch);
    const track = (sw.props.trackColor as { false: string }).false;
    const thumb = String(sw.props.thumbColor ?? sw.props.activeThumbColor);
    expect(`${contrast(thumb, track) >= 3} ${contrast(thumb, track).toFixed(2)}`).toMatch(/^true/);
  });

// ---------- QA-R3: contrast and targets for the components the round-1 records skipped ----------
/** Every text colour (and placeholder) against the nearest opaque fill behind it, else the page. 4.5:1. */
const textContrast = (tree: RenderResult, page: string): string[] => {
  const bad: string[] = [];
  const check = (n: N, color: unknown, what: string) => {
    if (!hex(color)) return;
    let bg = page;
    for (let p: N | null = n.parent; p; p = p.parent) { const f = flat(p.props.style).backgroundColor; if (hex(f)) { bg = f; break; } }
    const r = contrast(color, bg);
    if (r < 4.5) bad.push(`${what} ${color} on ${bg} is ${r.toFixed(2)}:1`);
  };
  for (const n of tree.root.findAll((x) => ['Text', 'TextInput'].includes(String(x.type)))) {
    const s = flat(n.props.style);
    check(n as unknown as N, s.color, `${String(n.type)}${n.props.testID ? `#${String(n.props.testID)}` : ''}`);
    check(n as unknown as N, n.props.placeholderTextColor, 'placeholder');
  }
  return bad;
};
const contrastCase = (name: string, ui: () => ReactElement) =>
  eachTheme(`QA-R3 ${name}: every text and placeholder colour is 4.5:1 against what it sits on, in every theme and mode`, ui, (tree, theme) => { expect(textContrast(tree, theme.c.bg)).toEqual([]); });
contrastCase('Accordion', () => <Accordion defaultOpen={['x']} items={[{ key: 'x', title: 'Header', detail: 'Detail line', children: <Text>Body</Text> }, { key: 'y', title: 'Other', children: <Text>More</Text> }]} />);
contrastCase('KeyboardAvoidingForm', () => <KeyboardAvoidingForm footer={<Button label="Save" onPress={noop} />}><Field label="Name" value="" onChangeText={noop} error="Required" /></KeyboardAvoidingForm>);
contrastCase('PasswordField', () => <PasswordField label="Password" value="" onChangeText={noop} error="Too short" />);
contrastCase('PullToRefresh', () => <PullToRefresh onRefresh={() => Promise.resolve()}><Text>row</Text></PullToRefresh>);
contrastCase('Skeleton (draws no text: nothing to fail; the bars are decorative and hidden from screen readers)', () => <Skeleton lines={2} />);
contrastCase('Textarea', () => <Textarea label="Notes" value="" onChangeText={noop} error="Too long" />);

const targetCase = (name: string, ui: () => ReactElement) =>
  eachTheme(`QA-R3 ${name}: any tappable control is theme.minTarget (applies only where it has one)`, ui, (tree, theme) => { expectTargets(tree, theme.minTarget); });
targetCase('Progress (a read-only bar: no tappable control, so this holds trivially)', () => <Progress label="Upload" value={0.5} valueText="3 of 5" />);
targetCase('Spinner (not tappable: holds trivially)', () => <Spinner label="Loading" showLabel />);
targetCase('StickySectionList (rows are the caller\'s; the list adds no control, holds trivially)', () => (
  <StickySectionList sections={[{ key: 'a', title: 'Today', data: [{ id: '1' }] }]} keyExtractor={(r: { id: string }) => r.id} renderItem={() => <Text>row</Text>} />));

// ---------- UX-R15: Rating, Slider, Stepper hit areas (code reads theme.minTarget; these lock it) ----------
eachTheme('UX-R15 Rating: every mark is at least theme.minTarget square', () => <Rating label="Quality" value={2} onChange={noop} />, (tree, theme) => { expectTargets(tree, theme.minTarget); });
eachTheme('UX-R15 Slider: the touch area is at least theme.minTarget tall', () => <Slider label="Volume" value={50} onChange={noop} min={0} max={100} />, (tree, theme) => { expectTargets(tree, theme.minTarget); });
eachTheme('UX-R15 Stepper: every tappable step is at least theme.minTarget square', () => <Stepper steps={['A', 'B', 'C']} current={2} onStepPress={noop} />, (tree, theme) => { expectTargets(tree, theme.minTarget); });
