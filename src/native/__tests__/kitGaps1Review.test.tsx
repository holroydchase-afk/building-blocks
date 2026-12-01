// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-47..CL-54: the UX review of ErrorState, EmptyState, Chip and SearchField (UX-R1..UX-R8). Written first (red) by qa-tdd, 2026-11-28.
import { render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, EmptyState, ErrorState, Chip, BASE_TARGET, paletteFor, SearchField, THEME_NAMES, ThemeProvider } from '..';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const ICON = { sf: 'calendar', md: 'event' };
const LONG = 'Supercalifragilisticexpialidocious'.repeat(4);
const root = path.join(__dirname, '..', '..', '..');
const doc = (n: string): string => fs.readFileSync(path.join(root, 'docs', 'components', `${n}.md`), 'utf8');
const kit = fs.readFileSync(path.join(__dirname, '..', 'kit.tsx'), 'utf8');

interface TNode { type: unknown; props: Record<string, unknown>; parent: TNode | null }
const hasAccessibleAncestor = (n: TNode): boolean => { for (let p = n.parent; p; p = p.parent) if (p.props && p.props.accessible === true) return true; return false; };

describe('CL-47 UX-R1 ErrorState is announced as an alert, Retry stays reachable', () => {
  it('the root is an alert and a polite live region', () => {
    render(<P><ErrorState title="Could not load" line="Check your connection." onRetry={() => {}} testID="err" /></P>);
    const r = screen.getByTestId('err');
    expect(r.props.accessibilityRole).toBe('alert');
    expect(r.props.accessibilityLiveRegion).toBe('polite');
  });
  it('the root is not one accessible node: Retry is its own button and has no accessible ancestor', () => {
    render(<P><ErrorState line="Oops" onRetry={() => {}} testID="err" /></P>);
    expect(screen.getByTestId('err').props.accessible).not.toBe(true);
    const b = screen.getByRole('button', { name: 'Try again' });
    const ancestors: TNode[] = []; for (let p = (b as unknown as TNode).parent; p; p = p.parent) ancestors.push(p);
    expect(ancestors.filter((a: TNode) => a.props && a.props.accessibilityRole === 'alert' && a.props.accessible === true)).toEqual([]);
  });
  it('the words sit in an accessible alert group, as Notice does it', () => {
    render(<P><ErrorState title="Could not load" line="Check your connection." onRetry={() => {}} /></P>);
    const line = screen.getByText('Check your connection.') as unknown as TNode;
    expect(hasAccessibleAncestor(line)).toBe(true);
  });
});

describe('CL-48 UX-R2 ErrorState doc says where focus goes after a good retry', () => {
  it('mentions moving focus or keeping the message after a successful retry', () => {
    const md = doc('ErrorState');
    expect(/focus/i.test(md)).toBe(true);
    expect(/(good|successful|works?).{0,40}retry|retry.{0,60}(works|succeeds|is good|good)/i.test(md)).toBe(true);
  });
});

describe('CL-49 UX-R3 SearchField is 48 pt in Easy view, 44 otherwise, and the doc says so', () => {
  it.each([[false, BASE_TARGET], [true, 48]])('easy view %s: minHeight at least %s', (easyView, min) => {
    render(<P easyView={easyView}><SearchField label="Search" onPress={() => {}} /></P>);
    expect(Number(flat(screen.getByRole('button').props.style).minHeight)).toBeGreaterThanOrEqual(min);
  });
  it('normal view stays 44, not taller', () => {
    render(<P><SearchField label="Search" onPress={() => {}} /></P>);
    expect(Number(flat(screen.getByRole('button').props.style).minHeight)).toBe(BASE_TARGET);
  });
  it('the doc names 48 pt in Easy view and no longer says 48 in every view', () => {
    const md = doc('SearchField');
    expect(md).toMatch(/48 pt in Easy view/);
    expect(md).not.toMatch(/48 pt tall in every view/);
  });
});

describe('CL-50 UX-R4 labels are not clipped in Easy view or at large text', () => {
  it('Chip: two lines in normal view, no line limit in Easy view', () => {
    const { rerender } = render(<P><Chip icon={ICON} label={LONG} set={false} onPress={() => {}} /></P>);
    expect(screen.getByText(LONG).props.numberOfLines).toBe(2);
    rerender(<P easyView><Chip icon={ICON} label={LONG} set={false} onPress={() => {}} /></P>);
    expect(screen.getByText(LONG).props.numberOfLines).toBeUndefined();
  });
  it('Chip keeps no fixed height in Easy view', () => {
    render(<P easyView><Chip icon={ICON} label={LONG} set onPress={() => {}} /></P>);
    expect(flat(screen.getByRole('button').props.style).height).toBeUndefined();
  });
  it.each([[false], [true]])('SearchField never limits lines (easy view %s) and has no fixed height', (easyView) => {
    render(<P easyView={easyView}><SearchField label={LONG} onPress={() => {}} /></P>);
    expect(screen.getByText(LONG).props.numberOfLines).toBeUndefined();
    expect(flat(screen.getByRole('button').props.style).height).toBeUndefined();
  });
});

describe('CL-51 UX-R5 Chip keeps selected and documents the weight cue', () => {
  it('still reports selected both ways and does not add an accessibilityValue', () => {
    const { rerender } = render(<P><Chip icon={ICON} label="Day" set onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Day' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('button', { name: 'Day' }).props.accessibilityValue?.text).toBeUndefined();
    rerender(<P><Chip icon={ICON} label="Day" set={false} onPress={() => {}} /></P>);
    expect(screen.getByRole('button', { name: 'Day' }).props.accessibilityState).toMatchObject({ selected: false });
  });
  it('the doc says the stronger weight is the visual cue for set', () => {
    const md = doc('Chip');
    expect(md).toMatch(/weight/i);
    expect(md).toMatch(/selected/i);
  });
});

describe('CL-52 UX-R6 accent on accentSoft and tabLine on the page reach 3:1 in every set', () => {
  const sets = THEME_NAMES.flatMap((t) => ([false, true] as const).flatMap((d) => ([false, true] as const).flatMap((h) => (['ios', 'android'] as const).map((os) => [t, d, h, os] as const))));
  it.each(sets)('%s dark=%s high=%s %s', (theme, dark, high, os) => {
    const c = paletteFor(os, dark, theme, high);
    expect({ pair: 'accent/accentSoft', ok: contrast(c.accent, c.accentSoft) >= 3 }).toEqual({ pair: 'accent/accentSoft', ok: true });
    expect({ pair: 'tabLine/bg', ok: contrast(c.tabLine, c.bg) >= 3 }).toEqual({ pair: 'tabLine/bg', ok: true });
  });
});

describe('CL-53 UX-R7 EmptyState next-step line is ink in Easy view', () => {
  it('Easy view: ink', () => {
    render(<P easyView><EmptyState title="Nothing" line="Add the first one." /></P>);
    expect(flat(screen.getByText('Add the first one.').props.style).color).toBe(paletteFor('ios', false, 'paper', false).ink);
  });
  it('normal view stays muted', () => {
    render(<P><EmptyState title="Nothing" line="Add the first one." /></P>);
    expect(flat(screen.getByText('Add the first one.').props.style).color).toBe(paletteFor('ios', false, 'paper', false).muted);
  });
});

describe('CL-54 UX-R8 the new styles use SPACE tokens, not raw 12 and 14', () => {
  const line = (key: string): string => kit.split('\n').find((l: string) => new RegExp(`^\\s*${key}:`).test(l)) ?? '';
  it.each(['state', 'chip', 'searchField'])('%s has no raw 12 or 14', (key) => {
    const l = line(key);
    expect(l).not.toBe('');
    expect(l).not.toMatch(/:\s*1[24]\b/);
    expect(l).toMatch(/SPACE\./);
  });
});
