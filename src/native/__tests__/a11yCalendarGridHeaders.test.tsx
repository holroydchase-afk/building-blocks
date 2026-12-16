// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R20 (filed by the decisions run, docs/runs/2026-12-15-qa-tdd-a11y-decisions.md): on the web the DatePicker's calendar
// follows the APG date grid (grid, rows, gridcells; QA-R9) but has no column header row: the weekday initials sit in a
// hidden row outside the grid, so a screen reader moving down a column never hears which weekday it is in. The APG Date
// Picker Dialog puts a header row in the grid: one columnheader per weekday, the short form shown and the full name as its
// accessible name (abbr on a <th>; here aria-label, as react-native-web renders a View as a div). Written first (red) by
// qa-tdd, 2026-12-16. The day cells keep their names ("Tuesday 10 March 2026"). Phones keep the hidden initials row. The
// platform comes from the ThemeProvider `os` prop; "what reaches the DOM" is react-native-web's createDOMProps.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ThemeProvider } from '..';
import { DatePicker } from '../components/DatePicker';

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
type N = { props: Props; type: unknown; parent: N | null; children: unknown[]; findAll: (f: (n: N) => boolean) => N[] };
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const PHONES = ['ios', 'android'] as const;
const NOW = new Date(2026, 2, 3, 9, 30); // Tuesday 3 March 2026; 1 March 2026 is a Sunday
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
function domOf(props: Props): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps('div', plain);
}
const mount = (os: OS) => {
  render(<P os={os}><DatePicker label="Due date" value={new Date(2026, 2, 10, 12, 0)} onChange={() => {}} now={NOW} testID="d" /></P>);
  fireEvent.press(screen.getByTestId('d'));
};
const grid = (): N => screen.getByTestId('d-grid') as unknown as N;
/** Host elements under `root` that carry this role, outermost first. */
const hostsWithRole = (root: N, role: string): N[] => root.findAll((n) => typeof n.type === 'string' && roleOf(n.props) === role);
/** The text inside a host element. */
const textOf = (n: N): string => n.findAll((c) => typeof c.type === 'string' && typeof (c.children[0]) === 'string').map((c) => String(c.children[0])).join('');
/** Host elements anywhere in the calendar that draw one weekday initial and nothing else, with their nearest row. */
const initialCells = (): N[] => screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && n.children.length === 1 && typeof n.children[0] === 'string' && INITIALS.includes(n.children[0]) && String(n.props.testID ?? '') === '') as unknown as N[];

describe('QA-R20 CalendarGrid on the web: a column header row in the grid (APG date grid)', () => {
  it('QA-R20 web: the grid\'s first row holds seven columnheaders named Sunday to Saturday, showing S M T W T F S', () => {
    mount('web');
    const rows = hostsWithRole(grid(), 'row');
    const heads = hostsWithRole(rows[0]!, 'columnheader');
    expect(heads).toHaveLength(7);
    expect(heads.map((h) => domOf(h.props)['aria-label'])).toEqual(DAYS);
    expect(heads.map((h) => domOf(h.props).role)).toEqual(Array(7).fill('columnheader'));
    expect(heads.map(textOf)).toEqual(INITIALS);
  });
  it('QA-R20 web: every columnheader is inside the grid and none is hidden from a screen reader', () => {
    mount('web');
    const heads = hostsWithRole(grid(), 'columnheader');
    expect(heads).toHaveLength(7);
    for (const h of heads) {
      expect(domOf(h.props)).not.toHaveProperty('aria-hidden');
      let p: N | null = h.parent;
      while (p && p !== grid()) { expect(domOf(p.props)['aria-hidden']).not.toBe(true); p = p.parent; }
    }
  });
  it('QA-R20 web: the weekday initials are drawn once (in the header row), not again in a hidden row outside the grid', () => {
    mount('web');
    const inGrid = (n: N): boolean => { for (let p: N | null = n; p; p = p.parent) if (p === grid()) return true; return false; };
    expect(initialCells()).toHaveLength(7);
    expect(initialCells().filter(inGrid)).toHaveLength(7);
  });
});

describe('QA-R20 guards: day cells and phones unchanged', () => {
  it('QA-R20 web: the week rows still hold seven gridcells each, and a day keeps its full name', () => {
    mount('web');
    const weeks = hostsWithRole(grid(), 'row').filter((r) => hostsWithRole(r, 'gridcell').length > 0);
    expect(weeks).toHaveLength(5);
    for (const w of weeks) expect(hostsWithRole(w, 'gridcell')).toHaveLength(7);
    const day = screen.UNSAFE_getAllByProps({ testID: 'd-day-2026-03-10' }).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;
    expect(domOf(day)['aria-label']).toBe('Tuesday 10 March 2026');
  });
  it.each(PHONES)('QA-R20 %s: the initials row stays hidden from the screen reader, with no columnheader or row roles', (os) => {
    mount(os);
    expect(screen.UNSAFE_root.findAll((n) => typeof n.type === 'string' && roleOf(n.props as Props) === 'columnheader')).toHaveLength(0);
    const cells = initialCells();
    expect(cells).toHaveLength(7);
    const hiddenAbove = (n: N): boolean => {
      for (let p: N | null = n; p; p = p.parent) if (p.props.accessibilityElementsHidden === true) return true;
      return false;
    };
    expect(cells.every(hiddenAbove)).toBe(true);
  });
});
