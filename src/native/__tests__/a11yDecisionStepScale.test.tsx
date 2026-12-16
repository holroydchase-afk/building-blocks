// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-3 StepScale readOnly (docs/product/A11Y-CODE-FOLLOWUPS.md, P2). Written first (red) by qa-tdd, 2026-12-16.
// The read-only scale today is a radiogroup that owns no radios (each row is a plain item that keeps `selected` in
// accessibilityState, which react-native-web drops), so on the web the group is an invalid radiogroup and the chosen row
// is never spoken. The standard read-only shape (WAI-ARIA 1.2 radiogroup, which supports aria-readonly; radio with
// aria-checked) is: the group says aria-readonly="true", each row is a radio with aria-checked, true only on the chosen
// row. Rows are not pressable (PP-3.5 keeps that part); QA-R18 later made the checked radio the group's one Tab stop.
// Web only: phones keep today's rows.
// The platform comes from the ThemeProvider `os` prop; "what reaches the DOM" is react-native-web's createDOMProps.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StepScale, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <P os={os}>{children}</P>;
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
const ariaKeys = (p: Props): string[] => Object.keys(p).filter((k) => k.startsWith('aria-')).sort();
const PHONES = ['ios', 'android'] as const;
const STEPS = [{ key: 'a', label: 'Low' }, { key: 'b', label: 'Medium', description: 'Some effect' }, { key: 'c', label: 'High' }];

/** react-native-web's createDOMProps on these props: the attributes its View would put on the DOM element. */
function domOf(props: Props): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps('div', plain);
}
const scale = (os: OS, props: Props = {}) =>
  render(<In os={os}><StepScale label="Impact" steps={STEPS} value="b" readOnly testID="s" {...props} /></In>);
const rowOf = (k: string): Props => screen.getByTestId(`s-row-${k}`).props as Props;
const rootOf = (): Props => screen.getByTestId('s').props as Props;

describe('A11Y-P2-3 StepScale readOnly on the web: a read-only radio group (aria-readonly, radios with aria-checked)', () => {
  it('A11Y-P2-3 web: the read-only group says aria-readonly true next to its radiogroup role and name, and it reaches the DOM', () => {
    scale('web');
    expect(rootOf()['aria-readonly']).toBe(true);
    const dom = domOf(rootOf());
    expect(dom.role).toBe('radiogroup');
    expect(dom['aria-readonly']).toBe(true);
    expect(dom['aria-label']).toBe('Impact');
  });
  it('A11Y-P2-3 web: every read-only row is a radio with aria-checked, true only on the chosen row, and it reaches the DOM with its name', () => {
    scale('web');
    for (const k of ['a', 'b', 'c']) {
      expect(roleOf(rowOf(k))).toBe('radio');
      const dom = domOf(rowOf(k));
      expect(dom.role).toBe('radio');
      expect(dom['aria-checked']).toBe(k === 'b');
    }
    expect(domOf(rowOf('b'))['aria-label']).toBe('2, Medium, Some effect');
  });
  // [contract QA-R18]: was "read-only radios are not Tab stops". APG keeps a read-only radio group focusable: the checked
  // radio is the one Tab stop (react-native-web would make every radio one by default, so the others say -1).
  it('A11Y-P2-3 web: only the checked read-only radio is a Tab stop (QA-R18), and a press changes nothing', () => {
    const onChange = jest.fn();
    scale('web', { onChange });
    for (const k of ['a', 'b', 'c']) {
      const dom = domOf(rowOf(k));
      expect(dom.role).toBe('radio');
      expect(String(dom.tabIndex ?? '-1')).toBe(k === 'b' ? '0' : '-1');
      expect(rowOf(k).onPress).toBeUndefined();
      fireEvent.press(screen.getByTestId(`s-row-${k}`));
    }
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('A11Y-P2-3 guards: what must not change', () => {
  it.each(PHONES)('A11Y-P2-3 %s: unchanged, read-only rows have no role and no aria-*, selected stays in accessibilityState, the group has no aria-readonly', (os) => {
    scale(os);
    for (const k of ['a', 'b', 'c']) {
      expect(roleOf(rowOf(k))).toBeUndefined();
      expect(ariaKeys(rowOf(k))).toEqual([]);
      expect(rowOf(k).accessibilityState).toEqual({ selected: k === 'b' });
      expect(rowOf(k).accessible).toBe(true);
    }
    expect(roleOf(rootOf())).toBe('radiogroup');
    expect(ariaKeys(rootOf())).toEqual([]);
  });
  it('A11Y-P2-3 web: a scale that can change has no aria-readonly (only readOnly says it)', () => {
    scale('web', { readOnly: false, onChange: () => {} });
    expect(rootOf()).not.toHaveProperty('aria-readonly');
    expect(domOf(rootOf())).not.toHaveProperty('aria-readonly');
  });
});

describe('A11Y-P2-3 post: the read-only web state follows the props', () => {
  it('A11Y-P2-3 post web: aria-checked follows a new value with no stale true', () => {
    const view = (value?: string) => <In os="web"><StepScale label="Impact" steps={STEPS} value={value} readOnly testID="s" /></In>;
    const t = render(view('b'));
    t.rerender(view('c'));
    expect(['a', 'b', 'c'].map((k) => domOf(rowOf(k))['aria-checked'])).toEqual([false, false, true]);
  });
  it('A11Y-P2-3 post web: no value, or a value not in the steps, leaves every radio unchecked', () => {
    const a = scale('web', { value: undefined });
    expect(['a', 'b', 'c'].map((k) => domOf(rowOf(k))['aria-checked'])).toEqual([false, false, false]);
    a.unmount();
    scale('web', { value: 'zzz' });
    expect(['a', 'b', 'c'].map((k) => domOf(rowOf(k))['aria-checked'])).toEqual([false, false, false]);
  });
  it('A11Y-P2-3 post web: disabled wins over readOnly, so the group says no aria-readonly and the rows are disabled radios', () => {
    scale('web', { disabled: true });
    expect(rootOf()).not.toHaveProperty('aria-readonly');
    const r = screen.UNSAFE_getAllByProps({ testID: 's-row-a' }).find((x) => typeof (x.props as Props).style === 'function')!.props as Props;
    expect(r.disabled).toBe(true);
    expect(roleOf(r)).toBe('radio');
  });
  it('A11Y-P2-3 post web: turning readOnly off brings back live radios with one Tab stop and drops aria-readonly', () => {
    const view = (readOnly: boolean) => <In os="web"><StepScale label="Impact" steps={STEPS} value="b" onChange={() => {}} readOnly={readOnly} testID="s" /></In>;
    const t = render(view(true));
    t.rerender(view(false));
    expect(rootOf()).not.toHaveProperty('aria-readonly');
    const live = (k: string) => screen.UNSAFE_getAllByProps({ testID: `s-row-${k}` }).find((x) => typeof (x.props as Props).style === 'function')!.props as Props;
    expect(['a', 'b', 'c'].map((k) => live(k).tabIndex)).toEqual([-1, 0, -1]);
    expect(['a', 'b', 'c'].map((k) => live(k)['aria-checked'])).toEqual([false, true, false]);
  });
  // [contract QA-R18]: was "takes no keys (no onKeyDown)". The arrows now move focus (APG read-only radio group); the value
  // still cannot change from the keyboard.
  it('A11Y-P2-3 post web: arrows on a read-only row move focus only; the value cannot change from the keyboard (QA-R18)', () => {
    const onChange = jest.fn();
    scale('web', { onChange });
    for (const k of ['a', 'b', 'c']) {
      for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', ' ', 'Enter']) {
        fireEvent(screen.getByTestId(`s-row-${k}`), 'keyDown', { key, nativeEvent: { key }, preventDefault: () => {} });
      }
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(['a', 'b', 'c'].map((k) => domOf(rowOf(k))['aria-checked'])).toEqual([false, true, false]);
  });
  it('A11Y-P2-3 post web: an empty read-only scale still names its group and says aria-readonly', () => {
    render(<In os="web"><StepScale label="Impact" steps={[]} readOnly testID="s" /></In>);
    expect(domOf(rootOf())).toMatchObject({ role: 'radiogroup', 'aria-readonly': true, 'aria-label': 'Impact' });
  });
});
