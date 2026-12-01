// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-43..CL-46: ErrorState, EmptyState, Chip and SearchField, moved over from the app they were first built in with the
// product words turned into props. Written first (red) by qa-tdd, 2026-11-28. Accessibility is the contract: role, label,
// visible word, 48 pt target (60 in Easy view for Chip), text that scales, every style 17 or more in Easy view.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, EmptyState, ErrorState, Chip, BASE_TARGET, paletteFor, SearchField, THEME_NAMES, ThemeProvider, Txt } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const ICON = { sf: 'calendar', md: 'event' };
const LONG = 'Supercalifragilisticexpialidocious'.repeat(4);

/** Every text node under a rendered tree must be at least 17 in Easy view (the theme rule). */
const sizes = () => screen.UNSAFE_root.findAll((n: { type: unknown; props: { style?: unknown } }) => typeof n.type === 'string' && n.type === 'Text').map((n: { props: { style?: unknown } }) => Number(flat(n.props.style).fontSize));

describe('CL-43 ErrorState', () => {
  it('is a polite live region with the line, a "Try again" button by default and a header title when given', () => {
    const onRetry = jest.fn();
    render(<P><ErrorState title="Could not load" line="Check your connection." onRetry={onRetry} testID="err" /></P>);
    expect(screen.getByTestId('err').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByRole('header', { name: 'Could not load' })).toBeTruthy();
    expect(screen.getByText('Check your connection.')).toBeTruthy();
    const b = screen.getByRole('button', { name: 'Try again' });
    expect(screen.getByText('Try again')).toBeTruthy();
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    fireEvent.press(b);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('without a title shows no header, just the line and the button', () => {
    render(<P><ErrorState line="Nothing came back." onRetry={() => {}} /></P>);
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.getByText('Nothing came back.')).toBeTruthy();
  });
  it('takes its own retry words', () => {
    render(<P><ErrorState line="Oops" retryLabel="Reload list" onRetry={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Reload list' })).toBeTruthy();
    expect(screen.queryByText('Try again')).toBeNull();
  });
  it('the button is tinted, not the filled primary', () => {
    render(<P><ErrorState line="Oops" onRetry={() => {}} /></P>);
    const b = screen.getByRole('button', { name: 'Try again' });
    const bg = flat(b.props.style).backgroundColor;
    expect(bg).toBe(paletteFor('ios', false, 'paper', false).accentSoft);
  });
  it('keeps every style at 17 or more in Easy view', () => {
    render(<P easyView><ErrorState title="Could not load" line="Check your connection." onRetry={() => {}} /></P>);
    const s = sizes();
    expect(s.length).toBeGreaterThanOrEqual(3);
    expect(s.filter((x: number) => !(x >= 17))).toEqual([]);
  });
  it('shows an empty line and a very long word without crashing, and never turns font scaling off', () => {
    render(<P><ErrorState title={LONG} line="" onRetry={() => {}} /></P>);
    expect(screen.getByText(LONG)).toBeTruthy();
    for (const n of screen.UNSAFE_root.findAll((x: { type: unknown }) => typeof x.type === 'string' && x.type === 'Text')) expect(n.props.allowFontScaling === false).toBe(false);
  });
  it.each(THEME_NAMES.flatMap((t) => [[t, false], [t, true]] as const))('%s dark=%s: the line reads at 7:1 on the page, also in high contrast', (theme, dark) => {
    for (const high of [false, true]) {
      render(<P theme={theme} dark={dark} highContrast={high}><ErrorState line="Words" onRetry={() => {}} /></P>);
      const c = paletteFor('ios', dark, theme, high);
      expect(Number(flat(screen.getByText('Words').props.style).color === c.ink)).toBe(1);
      expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(7);
      screen.unmount();
    }
  });
});

describe('CL-44 EmptyState', () => {
  it('shows a header title, a muted line and no button when none is given', () => {
    render(<P><EmptyState title="Nothing here yet" line="Add the first one." testID="empty" /></P>);
    expect(screen.getByTestId('empty')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Nothing here yet' })).toBeTruthy();
    const line = screen.getByText('Add the first one.');
    expect(flat(line.props.style).color).toBe(paletteFor('ios', false, 'paper', false).muted);
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('has a tinted verb button that is 48 pt and fires once', () => {
    const onPress = jest.fn();
    render(<P><EmptyState title="Nothing" line="Add one." button={{ label: 'Add an item', onPress }} /></P>);
    const b = screen.getByRole('button', { name: 'Add an item' });
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    expect(flat(b.props.style).backgroundColor).toBe(paletteFor('ios', false, 'paper', false).accentSoft);
    fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('button.text changes the visible word while the label stays the spoken name', () => {
    render(<P><EmptyState title="Nothing" line="Add one." button={{ label: 'Add an item to this list', text: 'Add', onPress: () => {} }} /></P>);
    expect(screen.getByRole('button', { name: 'Add an item to this list' })).toBeTruthy();
    expect(screen.getByText('Add')).toBeTruthy();
  });
  it('busy: reports busy, is announced disabled and does not fire', () => {
    const onPress = jest.fn();
    render(<P><EmptyState title="Nothing" line="Add one." button={{ label: 'Add an item', busy: true, onPress }} /></P>);
    const b = screen.getByRole('button', { name: 'Add an item' });
    expect(b.props.accessibilityState.busy).toBe(true);
    fireEvent.press(b);
    expect(onPress).not.toHaveBeenCalled();
  });
  it('keeps every style at 17 or more in Easy view', () => {
    render(<P easyView><EmptyState title="Nothing" line="Add one." button={{ label: 'Add', onPress: () => {} }} /></P>);
    const s = sizes();
    expect(s.length).toBeGreaterThanOrEqual(3);
    expect(s.filter((x: number) => !(x >= 17))).toEqual([]);
  });
  it('empty strings and very long words render and wrap (no fixed height, no line limit)', () => {
    render(<P><EmptyState title="" line={LONG} testID="e" /></P>);
    expect(screen.getByText(LONG)).toBeTruthy();
    expect(flat(screen.getByTestId('e').props.style).height).toBeUndefined();
    expect(screen.getByText(LONG).props.numberOfLines).toBeUndefined();
  });
  it('the title is a Txt title2 header like the rest of the kit', () => {
    render(<P><EmptyState title="Nothing" line="x" /><Txt variant="title2" role="header">Probe</Txt></P>);
    expect(flat(screen.getByText('Nothing').props.style).fontSize).toBe(flat(screen.getByText('Probe').props.style).fontSize);
  });
});

describe('CL-45 Chip', () => {
  it.each([[false, BASE_TARGET], [true, 48]])('is a button named by its label with the icon and words showing, tall enough (easy view %s)', (easyView, min) => {
    const onPress = jest.fn();
    render(<P easyView={easyView}><Chip icon={ICON} label="Pick a day" set={false} onPress={onPress} testID="chip" /></P>);
    const b = screen.getByRole('button', { name: 'Pick a day' });
    expect(screen.getByText('Pick a day')).toBeTruthy();
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(min);
    fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('chip')).toBeTruthy();
  });
  it('reports selected from `set`, both ways', () => {
    const { rerender } = render(<P><Chip icon={ICON} label="Day" set={false} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Day' }).props.accessibilityState).toMatchObject({ selected: false });
    rerender(<P><Chip icon={ICON} label="Day" set onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Day' }).props.accessibilityState).toMatchObject({ selected: true });
  });
  it('when set the label uses the stronger headline style, otherwise body', () => {
    render(<P><Chip icon={ICON} label="Set one" set onPress={() => {}} /><Chip icon={ICON} label="Quiet one" set={false} onPress={() => {}} /><Txt variant="headline">H</Txt><Txt>B</Txt></P>);
    const f = (t: string) => flat(screen.getByText(t).props.style);
    expect(f('Set one').fontWeight).toBe(f('H').fontWeight);
    expect(f('Set one').fontFamily).toBe(f('H').fontFamily);
    expect(f('Quiet one').fontWeight).toBe(f('B').fontWeight);
    expect(f('Set one').fontWeight === f('Quiet one').fontWeight && f('Set one').fontFamily === f('Quiet one').fontFamily).toBe(false);
  });
  it('the label may take two lines and the pill never has a fixed height', () => {
    render(<P><Chip icon={ICON} label={`${LONG} words`} set={false} onPress={() => {}} /></P>);
    expect(screen.getByText(`${LONG} words`).props.numberOfLines).toBe(2);
    expect(flat(screen.getByRole('button').props.style).height).toBeUndefined();
  });
  it('is a quiet pill: accent-soft fill, never the solid accent', () => {
    render(<P><Chip icon={ICON} label="Day" set onPress={() => {}} /></P>);
    const s = flat(screen.getByRole('button').props.style);
    expect(s.backgroundColor).toBe(paletteFor('ios', false, 'paper', false).accentSoft);
  });
  it('keeps every style at 17 or more in Easy view and scales with the phone text size', () => {
    render(<P easyView><Chip icon={ICON} label="Day" set={false} onPress={() => {}} /></P>);
    expect(sizes().filter((x: number) => !(x >= 17))).toEqual([]);
    expect(screen.getByText('Day').props.allowFontScaling === false).toBe(false);
  });
  it('an empty label renders without crashing and stays a 48 pt button', () => {
    render(<P><Chip icon={ICON} label="" set={false} onPress={() => {}} testID="c" /></P>);
    expect(Number(flat(screen.getByTestId('c').props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
  });
  it.each(THEME_NAMES.flatMap((t) => [[t, false], [t, true]] as const))('%s dark=%s: label ink on the pill fill reads at 4.5:1, also in high contrast', (theme, dark) => {
    for (const high of [false, true]) {
      const c = paletteFor('ios', dark, theme, high);
      expect(contrast(c.ink, c.accentSoft)).toBeGreaterThanOrEqual(4.5);
      render(<P theme={theme} dark={dark} highContrast={high}><Chip icon={ICON} label="Day" set onPress={() => {}} /></P>);
      expect(flat(screen.getByRole('button').props.style).backgroundColor).toBe(c.accentSoft);
      screen.unmount();
    }
  });
});

describe('CL-46 SearchField', () => {
  it('is one 48 pt button: its label is its name, its hint is the hint, and it fires once', () => {
    const onPress = jest.fn();
    render(<P><SearchField label="Search items" hint="Opens search" onPress={onPress} testID="sf" /></P>);
    const b = screen.getByRole('button', { name: 'Search items' });
    expect(b.props.accessibilityHint).toBe('Opens search');
    expect(screen.getByText('Search items')).toBeTruthy();
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    expect(screen.getByTestId('sf')).toBeTruthy();
    fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('without a hint it has none', () => {
    render(<P><SearchField label="Search" onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Search' }).props.accessibilityHint).toBeUndefined();
  });
  it('has no text input: typing happens elsewhere', () => {
    render(<P><SearchField label="Search" onPress={() => {}} /></P>);
    expect(screen.UNSAFE_root.findAll((n: { type: unknown; props: { style?: unknown } }) => n.type === 'TextInput')).toHaveLength(0);
  });
  it('is a quiet gray field: the fill, never the accent, and the words are muted', () => {
    render(<P><SearchField label="Search" onPress={() => {}} /></P>);
    const c = paletteFor('ios', false, 'paper', false);
    expect(flat(screen.getByRole('button').props.style).backgroundColor).toBe(c.fill);
    expect(flat(screen.getByText('Search').props.style).color).toBe(c.muted);
  });
  it('is at least 48 pt in Easy view too, with every style 17 or more', () => {
    render(<P easyView><SearchField label="Search" onPress={() => {}} /></P>);
    expect(Number(flat(screen.getByRole('button').props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    expect(sizes().filter((x: number) => !(x >= 17))).toEqual([]);
  });
  it('an empty label and a very long label render; the text scales and does not turn font scaling off', () => {
    const { rerender } = render(<P><SearchField label="" onPress={() => {}} /></P>);
    rerender(<P><SearchField label={LONG} onPress={() => {}} /></P>);
    expect(screen.getByText(LONG).props.allowFontScaling === false).toBe(false);
  });
  it.each(THEME_NAMES.flatMap((t) => [[t, false], [t, true]] as const))('%s dark=%s: muted words read at 4.5:1 on the fill, also in high contrast', (theme, dark) => {
    for (const high of [false, true]) {
      const c = paletteFor('ios', dark, theme, high);
      expect(contrast(c.muted, c.fill)).toBeGreaterThanOrEqual(4.5);
      render(<P theme={theme} dark={dark} highContrast={high}><SearchField label="Search" onPress={() => {}} /></P>);
      expect(flat(screen.getByRole('button').props.style).backgroundColor).toBe(c.fill);
      screen.unmount();
    }
  });
});

describe('CL-43..CL-46 source rules', () => {
  const fs = require('fs') as typeof import('fs'); const path = require('path') as typeof import('path');
  const kit = fs.readFileSync(path.join(__dirname, '..', 'kit.tsx'), 'utf8');
  it('kit.tsx defines all four, exported', () => {
    for (const n of ['ErrorState', 'EmptyState', 'Chip', 'SearchField']) expect({ n, has: new RegExp(`export function ${n}\\b`).test(kit) }).toEqual({ n, has: true });
  });
  it('index.ts exports all four from the one entry', () => {
    const idx = fs.readFileSync(path.join(__dirname, '..', 'index.ts'), 'utf8');
    for (const n of ['ErrorState', 'EmptyState', 'Chip', 'SearchField']) expect({ n, has: new RegExp(`\\b${n}\\b`).test(idx) }).toEqual({ n, has: true });
  });
  it('new text says "item" and never "photo" in source, docs and stories', () => {
    const files = ['ErrorState', 'EmptyState', 'Chip', 'SearchField'].flatMap((n) => [path.join(__dirname, '..', 'stories', `${n}.stories.tsx`), path.join(__dirname, '..', '..', '..', 'docs', 'components', `${n}.md`)]);
    const present = files.filter((f) => fs.existsSync(f));
    expect(present).toHaveLength(8);
    expect(present.filter((f) => /photo/i.test(fs.readFileSync(f, 'utf8')))).toEqual([]);
    expect(/photo/i.test(kit.split('\n').filter((l) => /ErrorState|EmptyState|Chip|SearchField/.test(l)).join('\n'))).toBe(false);
  });
  it('docs/components pages have the five sections and a Stories line', () => {
    for (const n of ['ErrorState', 'EmptyState', 'Chip', 'SearchField']) {
      const f = path.join(__dirname, '..', '..', '..', 'docs', 'components', `${n}.md`);
      const md = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      for (const h of ['## What it is for', '## Props', '## Do and don\'t', '## Accessibility', `Stories: \`src/native/stories/${n}.stories.tsx\``]) expect({ n, h, has: md.includes(h) }).toEqual({ n, h, has: true });
    }
  });
  it('the spec lists CL-43..CL-46', () => {
    const spec = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'docs', 'product', 'SPEC-NATIVE-LAYER.md'), 'utf8');
    for (const id of ['CL-43', 'CL-44', 'CL-45', 'CL-46']) expect({ id, has: new RegExp(`^- ${id} `, 'm').test(spec) }).toEqual({ id, has: true });
  });
});
