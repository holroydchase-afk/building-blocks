// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R14 static ListRow (no onPress) selected (filed by the QA-R10 run, a11yWebStates2.test.tsx). Written first (red) by
// qa-tdd, 2026-12-16. A static row is not a control and its parent is not a listbox, so aria-selected, aria-pressed and
// aria-checked do not apply (they need an option, a button or a checkbox-like role). WAI-ARIA 1.2 gives aria-current for
// exactly this case: "the current item within a container or set of related elements", a global state allowed on any role,
// and meant for sets that are not a widget with aria-selected. So on the web a selected static row says
// aria-current="true" (the screen reader says "current" in the user's own language; no new word, no visible change).
// A row that is not selected says nothing. Phones keep `selected` on the title. The platform comes from the ThemeProvider
// `os` prop; "what reaches the DOM" is react-native-web's createDOMProps.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { ListRow, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const PHONES = ['ios', 'android'] as const;
const ariaKeys = (p: Props): string[] => Object.keys(p).filter((k) => k.startsWith('aria-')).sort();
function domOf(props: Props): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps('div', plain);
}
const row = (os: OS, selected?: boolean) => render(<P os={os}><ListRow title="Red" subtitle="Warm" selected={selected} testID="row" /></P>);
const rowProps = (): Props => screen.getByTestId('row').props as Props;
const titleProps = (): Props =>
  screen.UNSAFE_getAllByProps({ children: 'Red' }).find((n) => (n.props as Props).accessibilityState !== undefined)!.props as Props;

describe('QA-R14 static ListRow on the web: a selected row says aria-current, the standard state for the current item of a set', () => {
  it('QA-R14 web: a selected static row carries aria-current true, and it reaches the DOM with no role added', () => {
    row('web', true);
    expect(rowProps()['aria-current']).toBe(true);
    const dom = domOf(rowProps());
    expect(dom['aria-current']).toBe(true);
    expect(dom).not.toHaveProperty('role');
    expect(dom).not.toHaveProperty('aria-selected');
    expect(dom).not.toHaveProperty('tabIndex');
  });
});

describe('QA-R14 guards: what must not change', () => {
  it('QA-R14 web: a static row that is not selected (false or left out) has no aria-current', () => {
    const a = row('web', false);
    expect(domOf(rowProps())).not.toHaveProperty('aria-current');
    a.unmount();
    row('web');
    expect(domOf(rowProps())).not.toHaveProperty('aria-current');
  });
  it.each(PHONES)('QA-R14 %s: unchanged, the row has no aria-* and selected stays on the title', (os) => {
    row(os, true);
    expect(ariaKeys(rowProps())).toEqual([]);
    expect(titleProps().accessibilityState).toEqual({ selected: true });
  });
});

describe('QA-R14 post: aria-current follows the row', () => {
  it('QA-R14 post web: aria-current goes away when the row stops being selected (no stale state)', () => {
    const view = (selected: boolean) => <P os="web"><ListRow title="Red" selected={selected} testID="row" /></P>;
    const t = render(view(true));
    expect(domOf(rowProps())['aria-current']).toBe(true);
    t.rerender(view(false));
    expect(domOf(rowProps())).not.toHaveProperty('aria-current');
  });
  it('QA-R14 post web: a pressable selected row keeps aria-pressed on its button and gets no aria-current', () => {
    render(<P os="web"><ListRow title="Red" onPress={() => {}} selected testID="row" /></P>);
    const btn = screen.UNSAFE_getAllByProps({ testID: 'row' }).find((n) => (n.props as Props).accessibilityRole === 'button')!.props as Props;
    expect(btn['aria-pressed']).toBe(true);
    expect(btn).not.toHaveProperty('aria-current');
  });
  it('QA-R14 post web: disabled means nothing without onPress, so a selected static row still says aria-current', () => {
    render(<P os="web"><ListRow title="Red" selected disabled testID="row" /></P>);
    expect(domOf(rowProps())['aria-current']).toBe(true);
  });
  it.each([{ dark: true }, { easyView: true }, { highContrast: true }])('QA-R14 post web: the state does not depend on the look (%o)', (look) => {
    render(<P os="web" {...look}><ListRow title="Red" selected testID="row" /></P>);
    expect(domOf(rowProps())['aria-current']).toBe(true);
  });
});
