// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// ux-reviewer findings UX-R1..UX-R4 for Select and Menu (batch P3), written test-first by qa-tdd, 2026-12-01.
//   UX-R1 P1  keyboard focus on a list row (web) must be a visible ring, not a faint hover layer (WCAG 2.4.7, 2.4.11).
//   UX-R2 P1  the trigger's current choice must not be cut to one line at large text sizes (WCAG 1.4.4, W3).
//   UX-R3 P1  the anchored panel's own surface (extras.raised) must carry danger, accent marks and focus ring at their ratios.
//   UX-R4 P2  recorded only: the stories show the closed trigger (opening needs a play function).
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, FOCUS, Menu, Select, ThemeProvider, type Theme } from '..';
import { eachTheme } from './modes';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const OPTS = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
const onWeb = (ui: React.ReactElement) => render(<ThemeProvider theme="paper" os="web">{ui}</ThemeProvider>);
const sel = () => <Select label="Letter" value="a" options={OPTS} onChange={() => {}} testID="sel" />;
const menu = () => <Menu trigger={{ label: 'More' }} items={[{ label: 'One', onPress: () => {} }, { label: 'Two', onPress: () => {} }]} testID="menu" />;
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });

describe('UX-R1 visible keyboard focus on a row (web)', () => {
  it('UX-R1 Select: the active row has a focusRing border of FOCUS.width; the others have a clear border of the same width (nothing shifts)', () => {
    const { UNSAFE_root } = onWeb(sel());
    fireEvent.press(screen.getByTestId('sel'));
    const ring = (id: string) => flat(screen.getByTestId(id).props.style);
    const active = ring('sel-option-a');
    expect(active.borderWidth).toBe(FOCUS.width);
    expect(typeof active.borderColor).toBe('string');
    const other = ring('sel-option-b');
    expect(other.borderWidth).toBe(FOCUS.width);
    expect(other.borderColor).not.toBe(active.borderColor);
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('ArrowDown'));
    expect(ring('sel-option-b').borderColor).toBe(active.borderColor);
    expect(ring('sel-option-a').borderColor).not.toBe(active.borderColor);
    expect(UNSAFE_root).toBeTruthy();
  });
  it('UX-R1 Menu: the active item has a focusRing border of FOCUS.width; the others have a clear border of the same width', () => {
    onWeb(menu());
    fireEvent.press(screen.getByTestId('menu'));
    const ring = (i: number) => flat(screen.getByTestId(`menu-item-${i}`).props.style);
    expect(ring(0).borderWidth).toBe(FOCUS.width);
    expect(ring(1).borderWidth).toBe(FOCUS.width);
    expect(ring(0).borderColor).not.toBe(ring(1).borderColor);
  });
  it('UX-R1 on a phone rows have no ring (no keyboard focus there)', () => {
    render(sel());
    fireEvent.press(screen.getByTestId('sel'));
    expect(flat(screen.getByTestId('sel-option-b').props.style).borderWidth ?? 0).toBe(0);
  });
});

describe('UX-R2 the current choice wraps instead of clipping', () => {
  it('UX-R2 the trigger text has no numberOfLines (so 200 percent text shows the whole word)', () => {
    render(sel());
    expect(screen.getByText('Alpha').props.numberOfLines).toBeUndefined();
  });
});

describe('UX-R3 the anchored panel surface', () => {
  // The panel is drawn on the web here (os web), and its real background is read from the render, whatever the build picks.
  const probe = (t: Theme) => (
    <ThemeProvider theme={t.theme} dark={t.dark} highContrast={t.highContrast} os="web"><Select label="Letter" value="a" options={OPTS} onChange={() => {}} testID="sel" /></ThemeProvider>
  );
  eachTheme('UX-R3 danger text 4.5:1, focus ring 3:1, ink on the selected row 4.5:1 on the surfaces they sit on', probe, (tree, theme) => {
    fireEvent.press(tree.getByTestId('sel'));
    const bg = String(flat(tree.getByTestId('sel-list').props.style).backgroundColor);
    const { c, extras } = theme;
    expect(contrast(c.dangerText, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.ink, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(extras.focusRing, bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.ink, c.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.accentSoft)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.muted, c.fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.muted, c.bg)).toBeGreaterThanOrEqual(4.5);
  });
});
