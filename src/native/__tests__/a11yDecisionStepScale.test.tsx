// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-3 StepScale readOnly (docs/product/A11Y-CODE-FOLLOWUPS.md, P2). Written first (red) by qa-tdd, 2026-12-16.
// The read-only scale today is a radiogroup that owns no radios (each row is a plain item that keeps `selected` in
// accessibilityState, which react-native-web drops), so on the web the group is an invalid radiogroup and the chosen row
// is never spoken. The standard read-only shape (WAI-ARIA 1.2 radiogroup, which supports aria-readonly; radio with
// aria-checked) is: the group says aria-readonly="true", each row is a radio with aria-checked, true only on the chosen
// row. Rows stay out of the tab order and are not pressable (PP-3.5 keeps that part). Web only: phones keep today's rows.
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
  it('A11Y-P2-3 web: read-only radios are not Tab stops (react-native-web would make a radio one by default) and a press changes nothing', () => {
    const onChange = jest.fn();
    scale('web', { onChange });
    for (const k of ['a', 'b', 'c']) {
      const dom = domOf(rowOf(k));
      expect(dom.role).toBe('radio');
      expect(String(dom.tabIndex ?? '-1')).toBe('-1');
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
