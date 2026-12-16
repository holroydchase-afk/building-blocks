// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R18 (filed by the decisions run, docs/runs/2026-12-15-qa-tdd-a11y-decisions.md): on the web a read-only StepScale is a
// read-only radio group (A11Y-P2-3), but none of its radios is a Tab stop, so a sighted keyboard user cannot reach the scale
// at all. The APG radio group pattern keeps a read-only group focusable: the checked radio (or the first, when none is
// checked) is the one Tab stop, and the arrow keys (and Home and End) move focus between radios without changing which
// one is checked; Space and Enter change nothing. Written first (red) by qa-tdd, 2026-12-16. A focused read-only row also
// shows the web focus outline (A11Y-FIX-8). Phones keep their plain rows. The platform comes from the ThemeProvider `os`
// prop; "what reaches the DOM" is react-native-web's createDOMProps.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { StepScale, ThemeProvider } from '..';
import { focusInto } from '../components/_internal/focus';

jest.mock('../components/_internal/focus', () => ({ ...jest.requireActual('../components/_internal/focus'), focusInto: jest.fn() }));

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const PHONES = ['ios', 'android'] as const;
const STEPS = [{ key: 'a', label: 'Low' }, { key: 'b', label: 'Medium', description: 'Some effect' }, { key: 'c', label: 'High' }, { key: 'd', label: 'Severe' }];
const KEYS = ['a', 'b', 'c', 'd'];
const flat = (s: unknown): Props => (StyleSheet.flatten(s as never) ?? {}) as Props;
function domOf(props: Props): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps('div', plain);
}
const scale = (os: OS, props: Props = {}) =>
  render(<P os={os}><StepScale label="Impact" steps={STEPS} value="b" readOnly testID="s" {...props} /></P>);
const rowOf = (k: string): Props => screen.getByTestId(`s-row-${k}`).props as Props;
const tabs = () => KEYS.map((k) => String(domOf(rowOf(k)).tabIndex ?? '-1'));
const kd = (k: string, key: string) => {
  const preventDefault = jest.fn();
  fireEvent(screen.getByTestId(`s-row-${k}`), 'keyDown', { key, nativeEvent: { key }, preventDefault });
  return preventDefault;
};
const checked = () => KEYS.map((k) => domOf(rowOf(k))['aria-checked']);

beforeEach(() => (focusInto as jest.Mock).mockClear());

describe('QA-R18 read-only StepScale on the web: one Tab stop, arrows move focus, the value stays', () => {
  it('QA-R18 web: the checked radio is the one Tab stop; the others are -1', () => {
    scale('web');
    expect(tabs()).toEqual(['-1', '0', '-1', '-1']);
  });
  it('QA-R18 web: with no value, or a value not in the steps, the first radio is the Tab stop', () => {
    const a = scale('web', { value: undefined });
    expect(tabs()).toEqual(['0', '-1', '-1', '-1']);
    a.unmount();
    scale('web', { value: 'zzz' });
    expect(tabs()).toEqual(['0', '-1', '-1', '-1']);
  });
  it('QA-R18 web: ArrowDown and ArrowUp move focus to the next and previous radio and do not change the value', () => {
    const onChange = jest.fn();
    scale('web', { onChange });
    expect(kd('b', 'ArrowDown')).toHaveBeenCalled();
    expect(focusInto).toHaveBeenCalledTimes(1);
    expect(kd('c', 'ArrowUp')).toHaveBeenCalled();
    expect(focusInto).toHaveBeenCalledTimes(2);
    expect((focusInto as jest.Mock).mock.calls.every((c: unknown[]) => c[0] != null)).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(checked()).toEqual([false, true, false, false]);
  });
  it('QA-R18 web: Home and End move focus to the first and last radio, value unchanged', () => {
    const onChange = jest.fn();
    scale('web', { onChange });
    kd('b', 'Home');
    kd('b', 'End');
    expect(focusInto).toHaveBeenCalledTimes(2);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('QA-R18 web: a focused read-only row shows the focus outline, and loses it on blur', () => {
    scale('web');
    fireEvent(screen.getByTestId('s-row-b'), 'focus');
    expect(flat(rowOf('b').style).outlineStyle).toBe('solid');
    fireEvent(screen.getByTestId('s-row-b'), 'blur');
    expect(flat(rowOf('b').style).outlineWidth).toBeUndefined();
  });
});

describe('QA-R18 guards: still read-only, and phones unchanged', () => {
  it('QA-R18 web: no press, and Space, Enter and other keys change nothing', () => {
    const onChange = jest.fn();
    scale('web', { onChange });
    for (const k of KEYS) {
      expect(rowOf(k).onPress).toBeUndefined();
      fireEvent.press(screen.getByTestId(`s-row-${k}`));
    }
    for (const key of [' ', 'Enter', 'x']) kd('b', key);
    expect(onChange).not.toHaveBeenCalled();
    expect(checked()).toEqual([false, true, false, false]);
  });
  it('QA-R18 web: no wrap: ArrowUp on the first and ArrowDown on the last move nothing and are not swallowed', () => {
    scale('web');
    expect(kd('a', 'ArrowUp')).not.toHaveBeenCalled();
    expect(kd('d', 'ArrowDown')).not.toHaveBeenCalled();
    expect(focusInto).not.toHaveBeenCalled();
  });
  it.each(PHONES)('QA-R18 %s: read-only rows stay plain rows: no tab index, no key handler, no role', (os) => {
    scale(os);
    for (const k of KEYS) {
      expect(rowOf(k)).not.toHaveProperty('tabIndex');
      expect(rowOf(k).onKeyDown).toBeUndefined();
      expect(rowOf(k).accessibilityRole).toBeUndefined();
    }
  });
});

describe('QA-R18 post: the Tab stop follows the props, and edge cases', () => {
  it('QA-R18 post web: a new value moves the Tab stop with it (no second stop left behind)', () => {
    const view = (value: string) => <P os="web"><StepScale label="Impact" steps={STEPS} value={value} readOnly testID="s" /></P>;
    const t = render(view('b'));
    t.rerender(view('d'));
    expect(tabs()).toEqual(['-1', '-1', '-1', '0']);
  });
  it('QA-R18 post web: turning readOnly off brings back keys that pick; turning it on again stops them', () => {
    const onChange = jest.fn();
    const view = (readOnly: boolean) => <P os="web"><StepScale label="Impact" steps={STEPS} value="b" onChange={onChange} readOnly={readOnly} testID="s" /></P>;
    const t = render(view(true));
    kd('b', 'ArrowDown');
    expect(onChange).not.toHaveBeenCalled();
    t.rerender(view(false));
    kd('b', 'ArrowDown');
    expect(onChange).toHaveBeenLastCalledWith('c');
    t.rerender(view(true));
    kd('b', 'ArrowDown');
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it('QA-R18 post web: disabled wins over readOnly: rows take no keys', () => {
    const onChange = jest.fn();
    scale('web', { disabled: true, onChange });
    kd('b', 'ArrowDown');
    expect(focusInto).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('QA-R18 post web: an empty read-only scale draws no rows and does not throw', () => {
    expect(() => render(<P os="web"><StepScale label="Impact" steps={[]} readOnly testID="s" /></P>)).not.toThrow();
    expect(screen.queryByTestId('s-row-a')).toBeNull();
  });
  it('QA-R18 post web: a one-step read-only scale has its one row as the Tab stop, and every arrow is a no-op', () => {
    render(<P os="web"><StepScale label="Impact" steps={[{ key: 'a', label: 'Only' }]} readOnly testID="s" /></P>);
    expect(String(domOf(rowOf('a')).tabIndex)).toBe('0');
    for (const key of ['ArrowDown', 'ArrowUp']) expect(kd('a', key)).not.toHaveBeenCalled();
    expect(focusInto).not.toHaveBeenCalled();
  });
});
