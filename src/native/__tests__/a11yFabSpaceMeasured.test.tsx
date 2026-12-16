// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R17 (filed by the decisions run, docs/runs/2026-12-15-qa-tdd-a11y-decisions.md): Screen's `fabSpace` room is estimated
// from theme sizes, so a FAB whose word wraps to two lines (a long label at a large text size, a narrow window) is taller
// than the room and still covers the last row or a focused control (WCAG 2.2 2.4.11). Written first (red) by qa-tdd,
// 2026-12-16. When the FAB is drawn inside the Screen, it reports its laid-out layer height (its onLayout) to the Screen
// through a small context, and the Screen uses that measured height for the room; the estimate stays as the fallback
// before the first layout and when the FAB is somewhere else. Still opt-in: without fabSpace nothing changes, measured
// or not. The public API is unchanged. The platform comes from the ThemeProvider `os` prop; this file runs on the web,
// where fabSpace has its room on main.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FAB, Screen, SPACE, ThemeProvider, useTypingField } from '..';

type Style = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown): Style => (StyleSheet.flatten(s as never) ?? {}) as Style;
const ADD = { sf: 'plus', md: 'add' };
const noop = () => {};
const scroll = () => screen.UNSAFE_getByType(ScrollView).props as Record<string, unknown>;
const padding = () => Number(flat(scroll().style).scrollPaddingBottom ?? 0);
const content = () => Number(flat(scroll().contentContainerStyle).paddingBottom ?? 0);
/** The FAB's layer reports this height, as react-native would after layout. */
const layout = (height: number, id = 'f-layer') =>
  fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });
const inside = (props: Record<string, unknown> = {}) =>
  render(<P os="web"><Screen fabSpace {...props}><Text>Row</Text><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></Screen></P>);
/** The estimate main uses for this theme (no FAB measured). */
const estimate = () => { const t = render(<P os="web"><Screen fabSpace><Text>Row</Text></Screen></P>); const v = padding(); t.unmount(); return v; };

describe('QA-R17 Screen fabSpace (web): a FAB inside the Screen is measured, not estimated', () => {
  it('QA-R17 web: a FAB inside the Screen that lays out taller than the estimate (a word on two lines) gets its measured room', () => {
    const est = estimate();
    inside();
    layout(est + 40);
    expect(padding()).toBe(est + 40);
    expect(content()).toBe(est + 40);
  });
  it('QA-R17 web: a measured FAB shorter than the estimate (no caption line) gets its measured room, not the estimate', () => {
    const est = estimate();
    inside();
    layout(est - 20);
    expect(padding()).toBe(est - 20);
    expect(content()).toBe(est - 20);
  });
  it('QA-R17 web: a new layout (the text size changed) replaces the old measure', () => {
    inside();
    layout(120);
    layout(150);
    expect(padding()).toBe(150);
  });
});

describe('QA-R17 guards: the estimate stays the fallback, and the opt-in stays', () => {
  it('QA-R17 web: before the FAB has laid out, the room is the estimate', () => {
    const est = estimate();
    inside();
    expect(padding()).toBe(est);
    expect(content()).toBe(est);
  });
  it('QA-R17 web: a FAB drawn outside the Screen is not measured; the room stays the estimate', () => {
    const est = estimate();
    render(<P os="web"><View><Screen fabSpace><Text>Row</Text></Screen><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></View></P>);
    layout(est + 40);
    expect(padding()).toBe(est);
  });
  it('QA-R17 web: without fabSpace a measured FAB inside the Screen adds no room', () => {
    render(<P os="web"><Screen><Text>Row</Text><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></Screen></P>);
    layout(140);
    expect(flat(scroll().style)).not.toHaveProperty('scrollPaddingBottom');
    expect(content()).toBe(SPACE.xxl);
  });
});

/** A text field that has focus while it is drawn (the FAB steps aside while any field has focus). */
function Typing() {
  const { onFocus } = useTypingField();
  React.useEffect(() => { onFocus(); }, [onFocus]);
  return null;
}

describe('QA-R17 post: the measure follows the FAB, and bad measures fall back to the estimate', () => {
  it('QA-R17 post web: while a text field has focus the FAB steps aside and the room goes back to the estimate', () => {
    const est = estimate();
    const view = (typing: boolean) => (
      <P os="web"><Screen fabSpace><Text>Row</Text>{typing ? <Typing /> : null}<FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></Screen></P>
    );
    const t = render(view(false));
    layout(est + 40);
    expect(padding()).toBe(est + 40);
    t.rerender(view(true));
    expect(screen.queryByTestId('f-layer')).toBeNull();
    expect(padding()).toBe(est);
    t.unmount();
  });
  it('QA-R17 post web: once the FAB is gone the room goes back to the estimate', () => {
    const est = estimate();
    const view = (fab: boolean) => (
      <P os="web"><Screen fabSpace><Text>Row</Text>{fab ? <FAB label="Add item" icon={ADD} onPress={noop} testID="f" /> : null}</Screen></P>
    );
    const t = render(view(true));
    layout(est + 40);
    t.rerender(view(false));
    expect(padding()).toBe(est);
    expect(content()).toBe(est);
  });
  it.each([[0], [-10], [Number.NaN], [Number.POSITIVE_INFINITY]])('QA-R17 post web: a layout height of %p is not a measure; the room stays the estimate', (h) => {
    const est = estimate();
    inside();
    layout(h);
    expect(padding()).toBe(est);
    expect(content()).toBe(est);
  });
  it('QA-R17 post web: a bad measure after a good one drops back to the estimate, not the old measure', () => {
    const est = estimate();
    inside();
    layout(est + 40);
    layout(0);
    expect(padding()).toBe(est);
  });
  it('QA-R17 post web: a screen that does not scroll pads its bottom by the measured room', () => {
    render(<P os="web"><Screen fabSpace scroll={false}><Text>Row</Text><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></Screen></P>);
    layout(133);
    const pads = screen.UNSAFE_getAllByType(View).map((v) => Number(flat(v.props.style).paddingBottom ?? 0));
    expect(Math.max(...pads)).toBe(133);
  });
  it('QA-R17 post web: turning fabSpace off after a measure removes the room, measured or not', () => {
    const view = (on: boolean) => (
      <P os="web"><Screen fabSpace={on}><Text>Row</Text><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></Screen></P>
    );
    const t = render(view(true));
    layout(140);
    t.rerender(view(false));
    expect(flat(scroll().style)).not.toHaveProperty('scrollPaddingBottom');
    expect(content()).toBe(SPACE.xxl);
  });
  it('QA-R17 post web: a FAB in a nested Screen reports to the nearest one only', () => {
    const est = estimate();
    render(<P os="web"><Screen fabSpace testID="outer"><Text>Row</Text><Screen fabSpace scroll={false} testID="inner"><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></Screen></Screen></P>);
    layout(est + 40);
    expect(padding()).toBe(est);
  });
  it('QA-R17 post web: the FAB itself draws the same with or without a Screen to report to (same layer style)', () => {
    const layerStyle = () => flat(screen.getByTestId('f-layer').props.style);
    const a = render(<P os="web"><View><FAB label="Add item" icon={ADD} onPress={noop} testID="f" /></View></P>);
    const before = layerStyle();
    a.unmount();
    inside();
    expect(layerStyle()).toEqual(before);
  });
});
