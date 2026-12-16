// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R9 CalendarGrid chosen day (filed by the QA-R8 run, a11yWebStates.test.tsx). Written first (red) by qa-tdd, 2026-12-16.
// On the web each day is a role=button and its selected state is only in accessibilityState, which react-native-web drops,
// and aria-selected is not allowed on a button. The markup can carry the APG Date Picker Dialog grid without a rewrite (the
// grid View, one View per week, one Pressable per day), so on the web: the grid View is role=grid named by the month title,
// each week is role=row, each day is role=gridcell with aria-selected="true" on the chosen day only (APG puts it on the
// selected date alone), disabled days keep aria-disabled, and the blank cells before the 1st and after the last day are
// empty gridcells (as APG's empty td), so every row has seven cells and a column means the same weekday in every row. The
// weekday initials stay hidden (each day's name already says its weekday). Phones keep buttons that say selected.
// The platform comes from the ThemeProvider `os` prop; "what reaches the DOM" is react-native-web's createDOMProps, with its
// Pressable's aria-disabled step copied in.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ThemeProvider } from '..';
import { DatePicker } from '../components/DatePicker';

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
type N = { props: Props; type: unknown; parent: N | null; children: unknown[]; findAll: (f: (n: N) => boolean) => N[] };
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const PHONES = ['ios', 'android'] as const;
const NOW = new Date(2026, 2, 3, 9, 30); // Tuesday 3 March 2026; 1 March 2026 is a Sunday, 31 March a Tuesday
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
const ariaKeys = (p: Props): string[] => Object.keys(p).filter((k) => k.startsWith('aria-')).sort();
function domOf(props: Props): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps('div', plain);
}
const pressableDom = (props: Props) => domOf({ ...props, 'aria-disabled': props.disabled });
const mount = (os: OS, props: Props = {}) => {
  render(<P os={os}><DatePicker label="Due date" value={new Date(2026, 2, 10, 12, 0)} onChange={() => {}} now={NOW}
    min={new Date(2026, 2, 5)} testID="d" {...props} /></P>);
  fireEvent.press(screen.getByTestId('d'));
};
/** The props a day cell handed its Pressable (the outermost element with the testID that carries a role). */
const day = (iso: string): Props =>
  screen.UNSAFE_getAllByProps({ testID: `d-day-${iso}` }).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;
const grid = (): N => screen.getByTestId('d-grid') as unknown as N;
/** Host Views under the grid that carry this role, outermost first. */
const hostsWithRole = (root: N, role: string): N[] => root.findAll((n) => typeof n.type === 'string' && roleOf(n.props) === role);

describe('QA-R9 CalendarGrid on the web: the APG date grid (grid, rows, gridcells, aria-selected on the chosen day)', () => {
  it('QA-R9 web: the chosen day is a gridcell with aria-selected true, and it reaches the DOM with its name', () => {
    mount('web');
    expect(roleOf(day('2026-03-10'))).toBe('gridcell');
    const dom = pressableDom(day('2026-03-10'));
    expect(dom.role).toBe('gridcell');
    expect(dom['aria-selected']).toBe(true);
    expect(dom['aria-label']).toBe('Tuesday 10 March 2026');
  });
  it('QA-R9 web: the grid is role grid named by the month, and each week is a row of seven gridcells (blank days included)', () => {
    mount('web');
    expect(domOf(grid().props)).toMatchObject({ role: 'grid', 'aria-label': 'March 2026' });
    const rows = hostsWithRole(grid(), 'row');
    expect(rows).toHaveLength(5);
    for (const r of rows) expect(hostsWithRole(r, 'gridcell')).toHaveLength(7);
  });
  it('QA-R9 web: other days are gridcells with no aria-selected, and a day before min keeps aria-disabled', () => {
    mount('web');
    expect(pressableDom(day('2026-03-12'))).not.toHaveProperty('aria-selected');
    expect(pressableDom(day('2026-03-12')).role).toBe('gridcell');
    const off = pressableDom(day('2026-03-02'));
    expect(off.role).toBe('gridcell');
    expect(off['aria-disabled']).toBe(true);
  });
});

describe('QA-R9 guards: phones unchanged', () => {
  it.each(PHONES)('QA-R9 %s: day cells stay buttons with selected and disabled in accessibilityState, no aria-* and no role prop; the grid has no role', (os) => {
    mount(os);
    expect(day('2026-03-10').accessibilityRole).toBe('button');
    expect(day('2026-03-10')).not.toHaveProperty('role');
    expect(ariaKeys(day('2026-03-10'))).toEqual([]);
    expect(day('2026-03-10').accessibilityState).toEqual({ selected: true, disabled: false });
    expect(day('2026-03-02').accessibilityState).toEqual({ selected: false, disabled: true });
    expect(roleOf(grid().props)).toBeUndefined();
    expect(hostsWithRole(grid(), 'row')).toHaveLength(0);
  });
});
