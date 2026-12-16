// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-3.1..PP-3.10 StepScale (SPEC-PORTED-PIECES). Written first (red) by qa-tdd, 2026-12-07.
//
// ===== CONTRACT for the engineer =====
// StepScale({ label, steps: { key, label, description? }[], value?, onChange?, readOnly?, disabled?, testID? }).
//   Pure helpers at src/native/components/_internal/stepMath.ts (not exported from the package), tested below as plain functions:
//     selectedIndex(steps: readonly { key: string }[], value: string | undefined): number   index of the first step whose key === value, else -1.
//     stepName(n: number, label: string, description?: string): string   `${n}, ${label}, ${description}`; no/empty description -> `${n}, ${label}`.
//     stepNavTarget(key: string, from: number, count: number): number | null   ArrowDown -> from+1, ArrowUp -> from-1, Home -> 0,
//         End -> count-1; never wraps (past an end, or any other key, or count <= 0 -> null).
//     tabStop(steps, value): number   selectedIndex, else 0 when steps is non-empty, else -1.
//   testIDs: root `${testID}` (accessibilityRole radiogroup, accessibilityLabel `label`); the label is also drawn as a Text heading above
//   the rows (steps empty: only this). Row i `${testID}-row-${step.key}`: accessibilityRole radio, accessibilityLabel stepName(i+1, ...),
//   accessibilityState { checked: key === value, disabled: !!disabled }, onPress -> onChange(key) only when key !== value (and not
//   readOnly/disabled). Badge `${testID}-badge-${key}` holds the 1-based number as a Text; selected: backgroundColor c.accent (filled),
//   unselected: 'transparent'; badge borderColor c.tabLine (unselected) / c.accent (selected), borderWidth 1. Check mark `${testID}-check-${key}`
//   exists ONLY on the selected row. Row style: borderWidth 2 selected / 1 unselected, borderColor c.accent / c.tabLine, backgroundColor
//   c.accentSoft when selected; label Text `${testID}-label-${key}` fontWeight 700 selected / 400-500 unselected, color c.ink;
//   description Text `${testID}-desc-${key}` color c.muted, never numberOfLines. Row minHeight theme.minTarget, no fixed `height`.
//   readOnly: rows are plain Views: NO accessibilityRole radio/button, no onPress/onClick, tabIndex not 0, accessibilityState { selected } true on the
//   selected row (the reader says "selected"), text colours stay c.ink / c.muted (never extras.disabledInk), no disabledFill.
//   disabled: every row accessibilityState.disabled true, backgroundColor extras.disabledFill, label color extras.disabledInk, presses call nothing.
//   readOnly and disabled are separate props; if both are set, disabled wins visually.
//   Web (theme os 'web'): onKeyDown per row via stepNavTarget: the target row's onChange(key) fires and focusInto(targetRow) is called, preventDefault is
//   called; no wrap; tabIndex 0 on the tabStop row and -1 on the rest; phones set no tabIndex. Pressed look via pressedStyle (opacity 0.7); ring via useWebFocusRing.
//   STATE_COVERAGE row `StepScale` to add: { pressed: 'CS-1 via pressedStyle', disabled: 'CS-4', busy: 'n/a: never busy',
//   focus: 'CS-12 via the shared web focus ring', error: 'n/a: no error state' } (cells with IDs must cite a real CS test title).
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, StepScale, STATE, ThemeProvider } from '..';
import { selectedIndex, stepName, stepNavTarget, tabStop } from '../components/_internal/stepMath';
import { focusInto } from '../components/_internal/focus';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

jest.mock('../components/_internal/focus', () => ({ ...jest.requireActual('../components/_internal/focus'), focusInto: jest.fn() }));

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const asStyle = (s: unknown, pressed: boolean) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed }) : s) as never) ?? {}) as Record<string, number | string | undefined>;
const flat = (s: unknown) => asStyle(s, false);
const H = { includeHiddenElements: true };
const noop = () => {};
const STEPS = [
  { key: 'a', label: 'Low', description: 'Barely noticeable' },
  { key: 'b', label: 'Medium', description: 'Some effect' },
  { key: 'c', label: 'High', description: 'Clear effect' },
  { key: 'd', label: 'Severe' },
];
/** The Pressable itself: the host View only gets the resolved style, so the style function is read from the element that owns it. */
const pressable = (k: string) => screen.UNSAFE_getAllByProps({ testID: `s-row-${k}` }).find((x) => typeof x.props.style === 'function')!;
const row = (k: string) => screen.getByTestId(`s-row-${k}`, H);
const scale = (props: Record<string, unknown> = {}) => <P><StepScale label="Impact" steps={STEPS} value="b" onChange={noop} testID="s" {...props} /></P>;

describe('PP-3 pure helpers (stepMath)', () => {
  it('PP-3.3 selectedIndex finds the key, else -1', () => {
    expect(selectedIndex(STEPS, 'c')).toBe(2);
    expect(selectedIndex(STEPS, undefined)).toBe(-1);
    expect(selectedIndex(STEPS, 'zzz')).toBe(-1);
    expect(selectedIndex([], 'a')).toBe(-1);
  });
  it('PP-3.1 stepName is "n, label, description" and drops a missing or empty description', () => {
    expect(stepName(2, 'Medium', 'Some effect')).toBe('2, Medium, Some effect');
    expect(stepName(4, 'Severe')).toBe('4, Severe');
    expect(stepName(4, 'Severe', '')).toBe('4, Severe');
  });
  it('PP-3.7 stepNavTarget moves by one, jumps with Home and End and never wraps', () => {
    expect(stepNavTarget('ArrowDown', 1, 4)).toBe(2);
    expect(stepNavTarget('ArrowUp', 1, 4)).toBe(0);
    expect(stepNavTarget('Home', 2, 4)).toBe(0);
    expect(stepNavTarget('End', 1, 4)).toBe(3);
    expect(stepNavTarget('ArrowDown', 3, 4)).toBeNull();
    expect(stepNavTarget('ArrowUp', 0, 4)).toBeNull();
    expect(stepNavTarget('a', 1, 4)).toBeNull();
    expect(stepNavTarget('ArrowDown', 0, 0)).toBeNull();
  });
  it('PP-3.7 tabStop is the selected row, else the first, else -1', () => {
    expect(tabStop(STEPS, 'c')).toBe(2);
    expect(tabStop(STEPS, undefined)).toBe(0);
    expect(tabStop(STEPS, 'nope')).toBe(0);
    expect(tabStop([], undefined)).toBe(-1);
  });
});

describe('PP-3.1 roles, names and checked', () => {
  it('PP-3.1 a radiogroup named by the label with 4 radios named "n, label, description"', () => {
    render(scale());
    const group = screen.getByTestId('s');
    expect(group.props.accessibilityRole).toBe('radiogroup');
    expect(group.props.accessibilityLabel).toBe('Impact');
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.props.accessibilityLabel)).toEqual(['1, Low, Barely noticeable', '2, Medium, Some effect', '3, High, Clear effect', '4, Severe']);
  });
  it('PP-3.1 checked is true only for the row whose key equals value', () => {
    render(scale({ value: 'c' }));
    expect(screen.getAllByRole('radio').map((r) => !!r.props.accessibilityState.checked)).toEqual([false, false, true, false]);
  });
  it('PP-3.1 the label is drawn as a heading', () => {
    render(scale());
    expect(screen.getByText('Impact')).toBeTruthy();
  });
  it('PP-3.1 numbers are positions, not keys: reordering renumbers', () => {
    render(scale({ steps: [...STEPS].reverse(), value: 'a' }));
    expect(row('a').props.accessibilityLabel).toBe('4, Low, Barely noticeable');
    expect(row('d').props.accessibilityLabel).toBe('1, Severe');
    expect(within(screen.getByTestId('s-badge-d', H)).getByText('1', H)).toBeTruthy();
  });
});

describe('PP-3.2 pressing', () => {
  it('PP-3.2 value b, press row 3: onChange("c") once', () => {
    const onChange = jest.fn();
    render(scale({ onChange }));
    fireEvent.press(row('c'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('c');
  });
  it('PP-3.2 pressing the already selected row fires nothing', () => {
    const onChange = jest.fn();
    render(scale({ onChange }));
    fireEvent.press(row('b'));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-3.2 a missing onChange does not crash on press', () => {
    render(scale({ onChange: undefined }));
    expect(() => fireEvent.press(row('c'))).not.toThrow();
  });
  it('PP-3.2 the scale keeps no state of its own: it draws the parent value, not its presses', () => {
    render(scale());
    fireEvent.press(row('c'));
    expect(row('b').props.accessibilityState.checked).toBe(true);
    expect(row('c').props.accessibilityState.checked).toBe(false);
  });
});

describe('PP-3.3 nothing selected, empty steps', () => {
  it.each([[undefined], ['zzz'], ['']])('PP-3.3 value %p selects nothing and does not crash', (value) => {
    render(scale({ value }));
    expect(screen.getAllByRole('radio').every((r) => !r.props.accessibilityState.checked)).toBe(true);
    expect(screen.queryByTestId('s-check-a', H)).toBeNull();
  });
  it('PP-3.3 empty steps render the label only', () => {
    render(scale({ steps: [], value: 'a' }));
    expect(screen.getByText('Impact')).toBeTruthy();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});

describe('PP-3.4 selected is not colour alone', () => {
  it('PP-3.4 selected draws a check, a filled badge, a 2 wide border and a bold label; unselected draws none of them', () => {
    const { c } = require('../theme').buildTheme() as { c: Record<string, string> };
    render(scale());
    expect(screen.getByTestId('s-check-b', H)).toBeTruthy();
    expect(screen.queryByTestId('s-check-a', H)).toBeNull();
    expect(screen.queryByTestId('s-check-c', H)).toBeNull();
    expect(flat(screen.getByTestId('s-badge-b', H).props.style).backgroundColor).toBe(c.accent);
    expect(flat(screen.getByTestId('s-badge-a', H).props.style).backgroundColor).toBe('transparent');
    expect(flat(row('b').props.style).borderWidth).toBe(2);
    expect(flat(row('a').props.style).borderWidth).toBe(1);
    expect(Number(flat(screen.getByTestId('s-label-b', H).props.style).fontWeight)).toBeGreaterThanOrEqual(700);
    expect(Number(flat(screen.getByTestId('s-label-a', H).props.style).fontWeight ?? 400)).toBeLessThan(700);
  });
  it('PP-3.4 every row draws its number in the badge', () => {
    render(scale());
    STEPS.forEach((st, i) => expect(within(screen.getByTestId(`s-badge-${st.key}`, H)).getByText(String(i + 1), H)).toBeTruthy());
  });
});

describe('PP-3.5 readOnly', () => {
  // A11Y-P2-3 replaced "not radios": on the web a read-only row is a read-only radio (aria-checked, the group aria-readonly),
  // still not pressable. [contract QA-R18] replaced "not in the tab order": the checked radio is the group's one Tab stop
  // (APG read-only radio group). Phones keep plain rows (stepScale PP-3.5 below runs on the default OS).
  it('PP-3.5 rows are not pressable, not buttons, and only the checked one is in the tab order (on the web they are read-only radios, A11Y-P2-3, QA-R18)', () => {
    const onChange = jest.fn();
    render(<P os="web"><StepScale label="Impact" steps={STEPS} value="b" onChange={onChange} readOnly testID="s" /></P>);
    for (const st of STEPS) {
      const r = row(st.key);
      expect(r.props.accessibilityRole).not.toBe('button');
      expect(r.props.onPress).toBeUndefined();
      expect(r.props.onClick).toBeUndefined();
      expect(r.props.tabIndex).toBe(st.key === 'b' ? 0 : -1);
      fireEvent.press(r);
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('radio')).toHaveLength(STEPS.length);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
  it('PP-3.5 the selected row is still announced selected', () => {
    render(scale({ readOnly: true }));
    expect(row('b').props.accessibilityState).toMatchObject({ selected: true });
    expect(row('a').props.accessibilityState?.selected).toBeFalsy();
    expect(row('b').props.accessibilityLabel).toBe('2, Medium, Some effect');
  });
  it('PP-3.5 the look is normal contrast, not the dimmed disabled look', () => {
    const { extras, c } = require('../theme').buildTheme() as { extras: Record<string, string>; c: Record<string, string> };
    render(scale({ readOnly: true }));
    expect(flat(screen.getByTestId('s-label-a', H).props.style).color).toBe(c.ink);
    expect(flat(screen.getByTestId('s-desc-a', H).props.style).color).toBe(c.muted);
    for (const st of STEPS) expect(flat(row(st.key).props.style).backgroundColor).not.toBe(extras.disabledFill);
  });
});

describe('PP-3.6 disabled', () => {
  it('PP-3.6 every row reports disabled, looks disabled and presses call nothing', () => {
    const onChange = jest.fn();
    const { extras } = require('../theme').buildTheme() as { extras: Record<string, string> };
    render(scale({ disabled: true, onChange }));
    for (const st of STEPS) {
      const r = row(st.key);
      expect(r.props.accessibilityState).toMatchObject({ disabled: true });
      expect(flat(r.props.style).backgroundColor).toBe(extras.disabledFill);
      expect(flat(screen.getByTestId(`s-label-${st.key}`, H).props.style).color).toBe(extras.disabledInk);
      fireEvent.press(r);
    }
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-3.6 readOnly and disabled are distinct renders', () => {
    const ro = render(scale({ readOnly: true })); const roLabel = flat(screen.getByTestId('s-label-a', H).props.style).color; ro.unmount();
    render(scale({ disabled: true }));
    expect(flat(screen.getByTestId('s-label-a', H).props.style).color).not.toBe(roLabel);
  });
  it('PP-3.6 readOnly together with disabled: disabled wins and nothing is pressable', () => {
    const onChange = jest.fn();
    render(scale({ readOnly: true, disabled: true, onChange }));
    fireEvent.press(row('c'));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-3.6 pressed look uses pressedStyle on an enabled row and none when disabled', () => {
    const a = render(scale());
    expect(asStyle(pressable('c').props.style, true).opacity).toBe(STATE.pressedOpacity);
    expect(asStyle(pressable('c').props.style, false).opacity).toBe(1);
    a.unmount();
    render(scale({ disabled: true }));
    expect(asStyle(pressable('c').props.style, true).opacity ?? 1).toBe(1);
  });
});

describe('PP-3.7 web keys', () => {
  const web = (props: Record<string, unknown> = {}) => <P os="web"><StepScale label="Impact" steps={STEPS} value="b" onChange={noop} testID="s" {...props} /></P>;
  const kd = (el: unknown, k: string) => { const preventDefault = jest.fn(); fireEvent(el as never, 'keyDown', { key: k, nativeEvent: { key: k }, preventDefault }); return preventDefault; };
  beforeEach(() => (focusInto as jest.Mock).mockClear());
  it('PP-3.7 ArrowDown selects and focuses the next row; ArrowUp the previous', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    const stop = kd(row('b'), 'ArrowDown');
    expect(onChange).toHaveBeenLastCalledWith('c');
    expect(stop).toHaveBeenCalled();
    expect(focusInto).toHaveBeenCalledTimes(1);
    kd(row('b'), 'ArrowUp');
    expect(onChange).toHaveBeenLastCalledWith('a');
    expect(focusInto).toHaveBeenCalledTimes(2);
  });
  it('PP-3.7 Home selects the first and End the last', () => {
    const onChange = jest.fn();
    render(web({ onChange, value: 'c' }));
    kd(row('c'), 'Home');
    expect(onChange).toHaveBeenLastCalledWith('a');
    kd(row('c'), 'End');
    expect(onChange).toHaveBeenLastCalledWith('d');
  });
  it('PP-3.7 no wrap: ArrowDown on the last and ArrowUp on the first do nothing', () => {
    const onChange = jest.fn();
    render(web({ onChange, value: 'd' }));
    kd(row('d'), 'ArrowDown');
    expect(onChange).not.toHaveBeenCalled();
    render(web({ onChange, value: 'a' }));
    kd(row('a'), 'ArrowUp');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-3.7 other keys do nothing and are not swallowed', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    const stop = kd(row('b'), 'x');
    expect(stop).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-3.7 only the selected row is in the tab order', () => {
    render(web({ value: 'c' }));
    expect(STEPS.map((s) => row(s.key).props.tabIndex)).toEqual([-1, -1, 0, -1]);
  });
  it('PP-3.7 with nothing selected, the first row is the tab stop', () => {
    render(web({ value: undefined }));
    expect(STEPS.map((s) => row(s.key).props.tabIndex)).toEqual([0, -1, -1, -1]);
  });
  it('PP-3.7 a disabled scale ignores the keyboard', () => {
    const onChange = jest.fn();
    render(web({ onChange, disabled: true }));
    kd(row('b'), 'ArrowDown');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-3.7 phones set no tabIndex', () => {
    render(scale());
    expect(STEPS.map((s) => row(s.key).props.tabIndex)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('PP-3.7 a focused row draws the shared web ring (CS-12 look)', () => {
    const { extras } = require('../theme').buildTheme({ os: 'web' }) as { extras: Record<string, string> };
    render(web());
    fireEvent(row('c'), 'focus');
    expect(flat(row('c').props.style).borderColor).toBe(extras.focusRing);
  });
});

describe('PP-3.8 targets and scale', () => {
  it('PP-3.8 each row is at least minTarget tall with no fixed height, at 200 percent text', () => {
    const { minTarget } = require('../theme').buildTheme() as { minTarget: number };
    const tree = render(<P fontScale={2}><StepScale label="Impact" steps={STEPS} value="b" onChange={noop} testID="s" /></P>);
    for (const st of STEPS) {
      const s = flat(row(st.key).props.style);
      expect(Number(s.minHeight)).toBeGreaterThanOrEqual(minTarget);
      expect(s.height).toBeUndefined();
    }
    expectTargets(tree, minTarget);
    expectLabelled(tree);
    expectScalable(tree);
  });
  it('PP-3.8 a long description wraps: no numberOfLines on label or description', () => {
    render(scale({ steps: [{ key: 'a', label: 'Low', description: 'A description long enough to wrap onto a second line at large text sizes' }], value: 'a' }));
    expect(screen.getByTestId('s-desc-a', H).props.numberOfLines).toBeUndefined();
    expect(screen.getByTestId('s-label-a', H).props.numberOfLines).toBeUndefined();
  });
  it('PP-3.8 a step without a description draws no empty description line', () => {
    render(scale());
    expect(screen.queryByTestId('s-desc-d', H)).toBeNull();
  });
});

eachTheme('PP-3.9 StepScale contrast: label and description 4.5:1, badge and border 3:1, selected fill keeps ink 4.5:1', () => <StepScale label="Impact" steps={STEPS} value="b" onChange={noop} testID="s" />, (tree, theme) => {
  const st = (id: string) => flat(tree.getByTestId(id, H).props.style);
  for (const page of [theme.c.bg, theme.c.surface]) {
    expect(contrast(st('s-label-a').color as string, page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(st('s-desc-a').color as string, page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(st('s-row-a').borderColor as string, page)).toBeGreaterThanOrEqual(3);
    expect(contrast(st('s-badge-a').borderColor as string, page)).toBeGreaterThanOrEqual(3);
    expect(contrast(st('s-row-b').borderColor as string, page)).toBeGreaterThanOrEqual(3);
    expect(contrast(st('s-badge-b').backgroundColor as string, page)).toBeGreaterThanOrEqual(3);
  }
  const fill = st('s-row-b').backgroundColor as string;
  expect(contrast(st('s-label-b').color as string, fill)).toBeGreaterThanOrEqual(4.5);
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
});

describe('PP-3.10 shipping', () => {
  it('PP-3.10 StepScale is exported from the entry', () => {
    expect(typeof (require('..') as Record<string, unknown>).StepScale).toBe('function');
  });
});
