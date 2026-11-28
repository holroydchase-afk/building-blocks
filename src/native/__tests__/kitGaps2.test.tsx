// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-55..CL-59: Badge, ListRow, Row, Stack and ScreenHeader (kit gaps batch 2). Written first (red) by qa-tdd, 2026-11-28.
// Accessibility is the contract: role, label, visible word, 48 pt target (60 in Easy view where interactive), text that
// scales, every style 17 or more in Easy view, contrast in every theme, mode and high-contrast set.
//
// ===== CONTRACT for the engineer =====
// Badge({ count?, label?, tone? = 'accent', testID? }): count pill ("2", "99+" over 99) or a dot (no count, label given);
//   nothing when count is 0 (or negative, NaN) and there is no label, or no count and no label. `label` is the spoken name
//   (accessibilityLabel on the badge); the visible number stays. Not interactive. No default English.
// ListRow({ title, subtitle?, leading?, value?, badge?, chevron?, onPress?, selected?, testID? }): a button only with onPress,
//   label "title, subtitle, value, badge label" (missing parts skipped); body title, muted subtitle and value; no separator.
// Row / Stack({ gap? = 'md', align?, justify? (Row), wrap? (Row), children, testID? }): SPACE-token gap, no role.
// ScreenHeader({ title, subtitle?, folded?, testID? }): header, aria-level 1, largeTitle; folded = headline in a bar,
//   minHeight 44, solid page background; fades (no motion) with Reduce Motion.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import {
  Badge, contrast, IconProvider, ListRow, MIN_TARGET, paletteFor, Row, ScreenHeader, SPACE, Stack, THEME_NAMES, ThemeProvider, TYPE, Txt,
} from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const ICON = { sf: 'calendar', md: 'event' };
const LONG = 'Supercalifragilisticexpialidocious'.repeat(4);
const texts = () => screen.UNSAFE_root.findAll((n: { type: unknown }) => typeof n.type === 'string' && n.type === 'Text') as unknown as Array<{ props: Record<string, unknown> }>;
const sizes = () => texts().map((n) => Number(flat(n.props.style).fontSize));
const SETS = THEME_NAMES.flatMap((t) => [[t, false], [t, true]] as const);
const withFontScale = (fontScale: number) => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale });
};
afterEach(() => { jest.restoreAllMocks(); });

describe('CL-55 Badge', () => {
  it.each([[1, '1'], [2, '2'], [9, '9'], [99, '99'], [100, '99+'], [101, '99+'], [1_000_000, '99+'], [Number.MAX_SAFE_INTEGER, '99+']])('count %s shows "%s" and its label is the spoken name', (count, shown) => {
    render(<P><Badge count={count} label="new messages" testID="b" /></P>);
    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('new messages');
    expect(screen.getByLabelText('new messages')).toBeTruthy();
  });
  it.each([[0], [-1], [-100], [Number.NaN]])('count %s with no label shows nothing at all', (count) => {
    render(<P><Badge count={count} testID="b" /></P>);
    expect(screen.queryByTestId('b')).toBeNull();
    expect(texts()).toHaveLength(0);
  });
  it('count 0 with a label still shows nothing as a number (no "0" pill)', () => {
    render(<P><Badge count={0} label="new messages" testID="b" /></P>);
    expect(screen.queryByText('0')).toBeNull();
  });
  it('no count and no label shows nothing', () => {
    render(<P><Badge testID="b" /></P>);
    expect(screen.queryByTestId('b')).toBeNull();
  });
  it('no count but a label is a small dot with no number, still spoken by its label', () => {
    render(<P><Badge label="Unread" testID="b" /></P>);
    expect(screen.getByTestId('b')).toBeTruthy();
    expect(screen.getByLabelText('Unread')).toBeTruthy();
    expect(texts()).toHaveLength(0);
  });
  it('is not interactive: no button role, no press handler', () => {
    render(<P><Badge count={3} label="3 new" testID="b" /></P>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('b').props.onPress).toBeUndefined();
    expect(screen.getByTestId('b').props.accessibilityRole).not.toBe('button');
  });
  it('has no default English: the label is exactly what was given, never "N new"', () => {
    render(<P><Badge count={5} label="cinq nouveaux" testID="b" /></P>);
    expect(screen.getByTestId('b').props.accessibilityLabel).toBe('cinq nouveaux');
    expect(screen.queryByLabelText('5 new')).toBeNull();
  });
  it('a very long label is the spoken name and does not change what is shown', () => {
    render(<P><Badge count={7} label={LONG} testID="b" /></P>);
    expect(screen.getByLabelText(LONG)).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
  });
  it('an empty-string label with a count is treated as no label (the number alone is not a spoken name, so nothing is shown)', () => {
    render(<P><Badge count={4} label="" testID="b" /></P>);
    // spec: label is required whenever the badge is shown; an empty one must never produce an unnamed badge
    const b = screen.queryByTestId('b');
    expect(b === null || (b.props.accessibilityLabel ?? '') !== '').toBe(true);
  });
  it.each(['accent', 'neutral', 'danger'] as const)('tone %s: the fill differs from the page and the number is in words, never colour alone', (tone) => {
    render(<P><Badge count={3} label="3 new" tone={tone} testID="b" /></P>);
    const bg = paletteFor('ios', false, 'paper', false).bg;
    expect(flat(screen.getByTestId('b').props.style).backgroundColor).not.toBe(bg);
    expect(screen.getByText('3')).toBeTruthy();
  });
  it('the three tones have three different fills', () => {
    const fills = (['accent', 'neutral', 'danger'] as const).map((tone) => {
      const r = render(<P><Badge count={3} label="3 new" tone={tone} testID="b" /></P>);
      const f = flat(screen.getByTestId('b').props.style).backgroundColor;
      r.unmount();
      return f;
    });
    expect(new Set(fills).size).toBe(3);
  });
  it('the default tone is accent', () => {
    const a = render(<P><Badge count={3} label="3 new" testID="b" /></P>);
    const def = flat(screen.getByTestId('b').props.style).backgroundColor;
    a.unmount();
    render(<P><Badge count={3} label="3 new" tone="accent" testID="b" /></P>);
    expect(flat(screen.getByTestId('b').props.style).backgroundColor).toBe(def);
  });
  it.each(SETS)('%s dark=%s: the number on its fill reads at 4.5:1 in every tone, also in high contrast', (theme, dark) => {
    for (const high of [false, true]) {
      for (const tone of ['accent', 'neutral', 'danger'] as const) {
        render(<P theme={theme} dark={dark} highContrast={high}><Badge count={12} label="12 new" tone={tone} testID="b" /></P>);
        const fill = String(flat(screen.getByTestId('b').props.style).backgroundColor);
        const ink = String(flat(screen.getByText('12').props.style).color);
        expect({ theme, dark, high, tone, ratio: contrast(ink, fill) >= 4.5 }).toEqual({ theme, dark, high, tone, ratio: true });
        screen.unmount();
      }
    }
  });
  it('the dot is a visible shape with a fill (not invisible) and no text to scale', () => {
    render(<P><Badge label="Unread" testID="b" /></P>);
    const s = flat(screen.getByTestId('b').props.style);
    expect(typeof s.backgroundColor).toBe('string');
    expect(Number(s.width) > 0 || Number(s.minWidth) > 0).toBe(true);
  });
  it('keeps the number at 17 or more in Easy view and never turns font scaling off', () => {
    render(<P easyView><Badge count={5} label="5 new" /></P>);
    const s = sizes();
    expect(s.length).toBeGreaterThanOrEqual(1);
    expect(s.filter((x: number) => !(x >= 17))).toEqual([]);
    for (const n of texts()) expect(n.props.allowFontScaling === false).toBe(false);
  });
  it('at 200% text the pill grows: no fixed height and the number is not limited to a clipped line', () => {
    withFontScale(2);
    render(<P><Badge count={99} label="99 new" testID="b" /></P>);
    expect(flat(screen.getByTestId('b').props.style).height).toBeUndefined();
    expect(screen.getByText('99')).toBeTruthy();
  });
  it('carries no product words and no "photo" wording in anything it says by default', () => {
    render(<P><Badge count={2} label="2 new" /></P>);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/photo|hearth|family|circle/i);
  });
});

describe('CL-56 ListRow', () => {
  it('without onPress it is plain text: no button role, title and subtitle visible', () => {
    render(<P><ListRow title="Storage" subtitle="Used on this phone" testID="r" /></P>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Storage')).toBeTruthy();
    expect(screen.getByText('Used on this phone')).toBeTruthy();
    expect(screen.getByTestId('r')).toBeTruthy();
  });
  it.each([[false, MIN_TARGET], [true, 60]])('with onPress it is a button at least %s tall (easy view %s) that fires once', (easyView, min) => {
    const onPress = jest.fn();
    render(<P easyView={easyView}><ListRow title="Language" onPress={onPress} testID="r" /></P>);
    const b = screen.getByRole('button', { name: 'Language' });
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(min);
    fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('speaks title, subtitle, value and badge label in that order, joined by commas', () => {
    render(<P><ListRow title="Messages" subtitle="From today" value="Mom" badge={{ count: 2, label: '2 unread' }} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Messages, From today, Mom, 2 unread' })).toBeTruthy();
  });
  it.each([
    [{ title: 'A' }, 'A'],
    [{ title: 'A', subtitle: 'B' }, 'A, B'],
    [{ title: 'A', value: 'C' }, 'A, C'],
    [{ title: 'A', badge: { count: 1, label: 'D' } }, 'A, D'],
    [{ title: 'A', subtitle: 'B', badge: { count: 1, label: 'D' } }, 'A, B, D'],
    [{ title: 'A', subtitle: '', value: '' }, 'A'],
  ])('label for %j is "%s" (missing and empty parts are skipped)', (props, name) => {
    render(<P><ListRow {...(props as { title: string })} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name })).toBeTruthy();
  });
  it('a badge with count 0 and no label adds nothing to the spoken name', () => {
    render(<P><ListRow title="Inbox" badge={{ count: 0 }} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Inbox' })).toBeTruthy();
  });
  it('without onPress the badge is still reachable by its own label', () => {
    render(<P><ListRow title="Inbox" badge={{ count: 3, label: '3 unread' }} /></P>);
    expect(screen.getByLabelText('3 unread')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
  it('title is body style, subtitle and value are muted', () => {
    render(<P><ListRow title="Name" subtitle="Sub" value="Val" /><Txt>Body</Txt><Txt tone="muted">Muted</Txt></P>);
    const f = (t: string) => flat(screen.getByText(t).props.style);
    const p = paletteFor('ios', false, 'paper', false);
    expect(f('Name').fontSize).toBe(f('Body').fontSize);
    expect(f('Name').fontWeight).toBe(f('Body').fontWeight);
    expect(f('Name').color).toBe(p.ink);
    expect(f('Sub').color).toBe(p.muted);
    expect(f('Val').color).toBe(p.muted);
  });
  it('title may wrap and is never clipped to one line; a very long word is shown in full', () => {
    render(<P><ListRow title={LONG} subtitle={LONG} value={LONG} onPress={() => {}} /></P>);
    for (const n of screen.getAllByText(LONG)) expect(n.props.numberOfLines).toBeUndefined();
    expect(flat(screen.getByRole('button').props.style).height).toBeUndefined();
  });
  it('has no separator line of its own (MenuLine does that)', () => {
    render(<P><ListRow title="Name" onPress={() => {}} /></P>);
    const s = flat(screen.getByRole('button').props.style);
    expect(s.borderBottomWidth).toBeUndefined();
    expect(screen.queryByTestId('menu-line')).toBeNull();
  });
  it('chevron true draws a decorative chevron that the screen reader skips', () => {
    const calls: string[] = [];
    render(<P><IconProvider render={(i) => { calls.push(i.md); return <Text>{i.md}</Text>; }}><ListRow title="Name" chevron onPress={() => {}} /></IconProvider></P>);
    expect(calls.some((m) => /chevron/.test(m))).toBe(true);
    expect(screen.getByRole('button', { name: 'Name' })).toBeTruthy();
  });
  it('chevron false draws no chevron', () => {
    const calls: string[] = [];
    render(<P><IconProvider render={(i) => { calls.push(i.md); return <Text>{i.md}</Text>; }}><ListRow title="Name" chevron={false} onPress={() => {}} /></IconProvider></P>);
    expect(calls.some((m) => /chevron/.test(m))).toBe(false);
  });
  it('leading as an Icon draws that icon; leading as a node renders the node', () => {
    const calls: string[] = [];
    const a = render(<P><IconProvider render={(i) => { calls.push(i.md); return <Text>{i.md}</Text>; }}><ListRow title="Name" leading={ICON} /></IconProvider></P>);
    expect(calls).toContain('event');
    a.unmount();
    render(<P><ListRow title="Name" leading={<Text testID="lead">LEAD</Text>} /></P>);
    expect(screen.getByTestId('lead')).toBeTruthy();
  });
  it('selected is reported to the screen reader on a button row, both ways', () => {
    const { rerender } = render(<P><ListRow title="Dark" selected={false} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Dark' }).props.accessibilityState).toMatchObject({ selected: false });
    rerender(<P><ListRow title="Dark" selected onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Dark' }).props.accessibilityState).toMatchObject({ selected: true });
  });
  it('selected is also a visible cue, not colour alone: the row looks different from an unselected one', () => {
    const a = render(<P><ListRow title="Dark" selected={false} onPress={() => {}} /></P>);
    const off = JSON.stringify(screen.toJSON());
    a.unmount();
    render(<P><ListRow title="Dark" selected onPress={() => {}} /></P>);
    expect(JSON.stringify(screen.toJSON())).not.toBe(off);
  });
  it('an empty title renders without crashing and stays a 48 pt button', () => {
    render(<P><ListRow title="" onPress={() => {}} testID="r" /></P>);
    expect(Number(flat(screen.getByTestId('r').props.style).minHeight)).toBeGreaterThanOrEqual(MIN_TARGET);
  });
  it('keeps every style at 17 or more in Easy view with everything shown', () => {
    render(<P easyView><ListRow title="Messages" subtitle="From today" value="Mom" badge={{ count: 2, label: '2 unread' }} chevron onPress={() => {}} /></P>);
    expect(sizes().length).toBeGreaterThanOrEqual(4);
    expect(sizes().filter((x: number) => !(x >= 17))).toEqual([]);
    for (const n of texts()) expect(n.props.allowFontScaling === false).toBe(false);
  });
  it('at 200% text the row grows with no fixed height', () => {
    withFontScale(2);
    render(<P><ListRow title="Messages" subtitle="From today" value="Mom" onPress={() => {}} testID="r" /></P>);
    expect(flat(screen.getByTestId('r').props.style).height).toBeUndefined();
  });
  it('lays out start to end with flexDirection row so it flips in right-to-left languages', () => {
    render(<P><ListRow title="Name" value="Val" chevron onPress={() => {}} testID="r" /></P>);
    const s = flat(screen.getByTestId('r').props.style);
    expect(s.flexDirection).toBe('row');
    for (const k of ['marginLeft', 'marginRight', 'paddingLeft', 'paddingRight', 'left', 'right']) expect({ k, v: s[k] }).toEqual({ k, v: undefined });
  });
  it.each(SETS)('%s dark=%s: title ink on the page reads at 7:1 and the muted words at 4.5:1, also in high contrast', (theme, dark) => {
    for (const high of [false, true]) {
      render(<P theme={theme} dark={dark} highContrast={high}><ListRow title="Name" subtitle="Sub" value="Val" /></P>);
      const c = paletteFor('ios', dark, theme, high);
      expect(flat(screen.getByText('Name').props.style).color).toBe(c.ink);
      expect(flat(screen.getByText('Sub').props.style).color).toBe(c.muted);
      expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.muted, c.bg)).toBeGreaterThanOrEqual(4.5);
      screen.unmount();
    }
  });
  it('carries no product words and no "photo" wording', () => {
    render(<P><ListRow title="Name" onPress={() => {}} /></P>);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/photo|hearth|family|circle/i);
  });
});

describe('CL-57 Row', () => {
  it('lays children out in a row with the default md gap and has no accessible role', () => {
    render(<P><Row testID="r"><Text>A</Text><Text>B</Text></Row></P>);
    const v = screen.getByTestId('r');
    const s = flat(v.props.style);
    expect(s.flexDirection).toBe('row');
    expect(s.gap).toBe(SPACE.md);
    expect(v.props.accessibilityRole).toBeUndefined();
    expect(v.props.accessible).not.toBe(true);
    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.getByText('B')).toBeTruthy();
  });
  it.each(Object.entries(SPACE))('gap "%s" is SPACE.%s = %s', (key, px) => {
    render(<P><Row gap={key as keyof typeof SPACE} testID="r" /></P>);
    expect(flat(screen.getByTestId('r').props.style).gap).toBe(px);
  });
  it('align, justify and wrap map to the flex properties', () => {
    render(<P><Row align="center" justify="space-between" wrap testID="r" /></P>);
    const s = flat(screen.getByTestId('r').props.style);
    expect(s.alignItems).toBe('center');
    expect(s.justifyContent).toBe('space-between');
    expect(s.flexWrap).toBe('wrap');
  });
  it('without wrap the row does not wrap; without align and justify nothing is forced', () => {
    render(<P><Row testID="r" /></P>);
    const s = flat(screen.getByTestId('r').props.style);
    expect(s.flexWrap === undefined || s.flexWrap === 'nowrap').toBe(true);
    expect(s.alignItems).toBeUndefined();
    expect(s.justifyContent).toBeUndefined();
  });
  it('uses flexDirection row (never row-reverse) and no left/right values so it flips in right-to-left', () => {
    render(<P><Row testID="r"><Text>A</Text></Row></P>);
    const s = flat(screen.getByTestId('r').props.style);
    expect(s.flexDirection).toBe('row');
    for (const k of ['marginLeft', 'marginRight', 'paddingLeft', 'paddingRight', 'left', 'right']) expect({ k, v: s[k] }).toEqual({ k, v: undefined });
  });
  it('renders with no children and with a single child without crashing', () => {
    render(<P><Row testID="a" /><Row testID="b"><Text>One</Text></Row></P>);
    expect(screen.getByTestId('a')).toBeTruthy();
    expect(screen.getByText('One')).toBeTruthy();
  });
  it('uses only SPACE tokens: no other padding or margin number', () => {
    render(<P><Row gap="xl" testID="r" /></P>);
    const s = flat(screen.getByTestId('r').props.style);
    const allowed = new Set<unknown>([...Object.values(SPACE), 0, undefined]);
    for (const k of ['gap', 'padding', 'margin', 'rowGap', 'columnGap']) expect({ k, ok: allowed.has(s[k]) }).toEqual({ k, ok: true });
  });
});

describe('CL-58 Stack', () => {
  it('lays children out in a column with the default md gap and has no accessible role', () => {
    render(<P><Stack testID="s"><Text>A</Text><Text>B</Text></Stack></P>);
    const v = screen.getByTestId('s');
    const s = flat(v.props.style);
    expect(s.flexDirection === undefined || s.flexDirection === 'column').toBe(true);
    expect(s.gap).toBe(SPACE.md);
    expect(v.props.accessibilityRole).toBeUndefined();
    expect(v.props.accessible).not.toBe(true);
  });
  it.each(Object.entries(SPACE))('gap "%s" is SPACE.%s = %s', (key, px) => {
    render(<P><Stack gap={key as keyof typeof SPACE} testID="s" /></P>);
    expect(flat(screen.getByTestId('s').props.style).gap).toBe(px);
  });
  it('align maps to alignItems; without it nothing is forced', () => {
    const a = render(<P><Stack align="flex-start" testID="s" /></P>);
    expect(flat(screen.getByTestId('s').props.style).alignItems).toBe('flex-start');
    a.unmount();
    render(<P><Stack testID="s" /></P>);
    expect(flat(screen.getByTestId('s').props.style).alignItems).toBeUndefined();
  });
  it('renders with no children, and keeps child order', () => {
    render(<P><Stack testID="e" /><Stack testID="s"><Text>First</Text><Text>Second</Text></Stack></P>);
    expect(screen.getByTestId('e')).toBeTruthy();
    const names = texts().map((n) => String((n.props as { children?: unknown }).children));
    expect(names).toEqual(['First', 'Second']);
  });
  it('nests inside a Row without losing either layout', () => {
    render(<P><Row testID="r"><Stack testID="s" gap="sm"><Text>A</Text></Stack></Row></P>);
    expect(flat(screen.getByTestId('r').props.style).flexDirection).toBe('row');
    expect(flat(screen.getByTestId('s').props.style).gap).toBe(SPACE.sm);
  });
});

describe('CL-59 ScreenHeader', () => {
  it('is a level-1 header named by its title, in large title style, with the muted subtitle below', () => {
    render(<P><ScreenHeader title="Good morning" subtitle="Tuesday" testID="h" /></P>);
    const h = screen.getByRole('header', { name: 'Good morning' });
    expect(h.props['aria-level']).toBe(1);
    expect(flat(h.props.style).fontSize).toBe(TYPE.standard.largeTitle.fontSize);
    expect(flat(screen.getByText('Tuesday').props.style).color).toBe(paletteFor('ios', false, 'paper', false).muted);
    expect(screen.getByTestId('h')).toBeTruthy();
  });
  it('without a subtitle there is only the title', () => {
    render(<P><ScreenHeader title="Gallery" /></P>);
    expect(texts()).toHaveLength(1);
  });
  it('folded is a compact bar: the title is still a level-1 header, in headline style, at least 44 tall, on a solid page background', () => {
    render(<P><ScreenHeader title="Good morning" folded testID="h" /></P>);
    const h = screen.getByRole('header', { name: 'Good morning' });
    expect(h.props['aria-level']).toBe(1);
    expect(flat(h.props.style).fontSize).toBe(TYPE.standard.headline.fontSize);
    expect(flat(h.props.style).fontSize).toBeLessThan(TYPE.standard.largeTitle.fontSize);
    const bar = screen.getByTestId('h');
    const s = flat(bar.props.style);
    expect(Number(s.minHeight)).toBeGreaterThanOrEqual(44);
    expect(s.backgroundColor).toBe(paletteFor('ios', false, 'paper', false).bg);
  });
  it('is exactly one header in both states, and folding does not duplicate it', () => {
    const { rerender } = render(<P><ScreenHeader title="Gallery" folded={false} /></P>);
    expect(screen.getAllByRole('header')).toHaveLength(1);
    rerender(<P><ScreenHeader title="Gallery" folded /></P>);
    expect(screen.getAllByRole('header')).toHaveLength(1);
    expect(screen.getByRole('header', { name: 'Gallery' })).toBeTruthy();
  });
  it('folded defaults to false (the large title)', () => {
    render(<P><ScreenHeader title="Gallery" /></P>);
    expect(flat(screen.getByRole('header').props.style).fontSize).toBe(TYPE.standard.largeTitle.fontSize);
  });
  it('Easy view uses the Easy sizes in both states and keeps everything at 17 or more', () => {
    const a = render(<P easyView><ScreenHeader title="Gallery" subtitle="Today" /></P>);
    expect(flat(screen.getByRole('header').props.style).fontSize).toBe(TYPE.easy.largeTitle.fontSize);
    expect(sizes().filter((x: number) => !(x >= 17))).toEqual([]);
    a.unmount();
    render(<P easyView><ScreenHeader title="Gallery" folded /></P>);
    expect(flat(screen.getByRole('header').props.style).fontSize).toBe(TYPE.easy.headline.fontSize);
    expect(sizes().filter((x: number) => !(x >= 17))).toEqual([]);
  });
  it('never turns font scaling off, and has no fixed height so 200% text grows it', () => {
    withFontScale(2);
    render(<P><ScreenHeader title="Gallery" folded testID="h" /></P>);
    for (const n of texts()) expect(n.props.allowFontScaling === false).toBe(false);
    expect(flat(screen.getByTestId('h').props.style).height).toBeUndefined();
  });
  it('a very long title wraps in full in the large state and is not cut to one line', () => {
    render(<P><ScreenHeader title={LONG} subtitle={LONG} /></P>);
    for (const n of screen.getAllByText(LONG)) expect(n.props.numberOfLines).toBeUndefined();
  });
  it('an empty title renders without crashing in both states', () => {
    const a = render(<P><ScreenHeader title="" /></P>);
    a.unmount();
    render(<P><ScreenHeader title="" folded /></P>);
    expect(screen.toJSON()).not.toBeNull();
  });
  it('right-to-left text: a Hebrew title and an Arabic subtitle are shown as given, in one header', () => {
    render(<P><ScreenHeader title="שלום עולם" subtitle="مرحبا بالعالم" /></P>);
    expect(screen.getByRole('header', { name: 'שלום עולם' })).toBeTruthy();
    expect(screen.getByText('مرحبا بالعالم')).toBeTruthy();
  });
  it('uses no left/right absolute values so the bar flips in right-to-left', () => {
    render(<P><ScreenHeader title="Gallery" folded testID="h" /></P>);
    const s = flat(screen.getByTestId('h').props.style);
    for (const k of ['marginLeft', 'marginRight', 'paddingLeft', 'paddingRight', 'left', 'right']) expect({ k, v: s[k] }).toEqual({ k, v: undefined });
  });
  it('folding animates when the phone allows motion', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = render(<P reduceMotion={false}><ScreenHeader title="Gallery" folded={false} /></P>);
    timing.mockClear();
    act(() => { rerender(<P reduceMotion={false}><ScreenHeader title="Gallery" folded /></P>); });
    expect(timing).toHaveBeenCalled();
  });
  it('with Reduce Motion on, folding and unfolding start no animation and the new state is there at once', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const spring = jest.spyOn(Animated, 'spring');
    const { rerender } = render(<P reduceMotion><ScreenHeader title="Gallery" folded={false} testID="h" /></P>);
    act(() => { rerender(<P reduceMotion><ScreenHeader title="Gallery" folded testID="h" /></P>); });
    expect(flat(screen.getByRole('header').props.style).fontSize).toBe(TYPE.standard.headline.fontSize);
    act(() => { rerender(<P reduceMotion><ScreenHeader title="Gallery" folded={false} testID="h" /></P>); });
    expect(flat(screen.getByRole('header').props.style).fontSize).toBe(TYPE.standard.largeTitle.fontSize);
    expect(timing).not.toHaveBeenCalled();
    expect(spring).not.toHaveBeenCalled();
  });
  it('the folded bar is never see-through: its fill is the page background in dark and in high contrast too', () => {
    for (const [dark, high] of [[true, false], [false, true], [true, true]] as const) {
      render(<P dark={dark} highContrast={high}><ScreenHeader title="Gallery" folded testID="h" /></P>);
      expect(flat(screen.getByTestId('h').props.style).backgroundColor).toBe(paletteFor('ios', dark, 'paper', high).bg);
      screen.unmount();
    }
  });
  it.each(SETS)('%s dark=%s: the title reads at 7:1 on the page in both states, also in high contrast', (theme, dark) => {
    for (const high of [false, true]) {
      for (const folded of [false, true]) {
        render(<P theme={theme} dark={dark} highContrast={high}><ScreenHeader title="Words" folded={folded} /></P>);
        const c = paletteFor('ios', dark, theme, high);
        expect(flat(screen.getByText('Words').props.style).color).toBe(c.ink);
        expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(7);
        screen.unmount();
      }
    }
  });
  it('carries no product words and no "photo" wording', () => {
    render(<P><ScreenHeader title="Gallery" subtitle="Today" /></P>);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/photo|hearth|family|circle/i);
  });
});
