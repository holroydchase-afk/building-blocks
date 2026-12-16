// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R9 CalendarGrid chosen day (filed by the QA-R8 run, a11yWebStates.test.tsx). Written first (red) by qa-tdd, 2026-12-16.
// On the web each day is a role=button and its selected state is only in accessibilityState, which react-native-web drops,
// and aria-selected is not allowed on a button. The markup can carry the APG Date Picker Dialog grid without a rewrite (the
// grid View, one View per week, one Pressable per day), so on the web: the grid View is role=grid named by the month title,
// each week is role=row, each day is role=gridcell with aria-selected="true" on the chosen day only (APG puts it on the
// selected date alone), disabled days keep aria-disabled, and the blank cells before the 1st and after the last day are
// empty gridcells (as APG's empty td), so every row has seven cells and a column means the same weekday in every row. The
// weekday initials stayed hidden here (each day's name says its weekday); QA-R20 later made them the grid's columnheader
// row on the web (a11yCalendarGridHeaders.test.tsx). Phones keep buttons that say selected.
// The platform comes from the ThemeProvider `os` prop; "what reaches the DOM" is react-native-web's createDOMProps, with its
// Pressable's aria-disabled step copied in.
import { fireEvent, render, screen } from '@testing-library/react-native';
import { JSDOM } from 'jsdom';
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
/** [contract QA-R20] The week rows: the grid's rows that hold gridcells. QA-R20 added a header row of columnheaders as the
 *  grid's first row, so "every row" (the QA-R9 counts) became "every week row". */
const weekRows = (): N[] => hostsWithRole(grid(), 'row').filter((r) => hostsWithRole(r, 'gridcell').length > 0);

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
    const rows = weekRows();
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

describe('QA-R9 post: the web grid follows keys, months and the edges of the month', () => {
  const key = (k: string, extra: object = {}) => {
    const preventDefault = jest.fn();
    fireEvent(screen.getByTestId('d-grid'), 'keyDown', { key: k, preventDefault, ...extra });
    return preventDefault;
  };
  /** Day cells whose props (as handed to their Pressable) say aria-selected true: one element per day. */
  const selectedDays = () => screen.UNSAFE_queryAllByProps({ 'aria-selected': true })
    .filter((n) => String((n.props as Props).testID ?? '').startsWith('d-day-') && roleOf(n.props as Props) !== undefined)
    .map((n) => (n.props as Props).testID)
    .filter((id, i, all) => all.indexOf(id) === i);
  it('QA-R9 post web: Space on the grid picks the active day (a gridcell is not a button to react-native-web), with no stale aria-selected', () => {
    mount('web');
    key('ArrowRight');
    const pd = key(' ');
    expect(pd).toHaveBeenCalled();
    expect(pressableDom(day('2026-03-11'))['aria-selected']).toBe(true);
    expect(pressableDom(day('2026-03-10'))).not.toHaveProperty('aria-selected');
    expect(selectedDays()).toHaveLength(1);
  });
  it('QA-R9 post web: pressing a day (Enter or a click) still picks it', () => {
    mount('web');
    fireEvent.press(screen.getByTestId('d-day-2026-03-20'));
    expect(pressableDom(day('2026-03-20'))['aria-selected']).toBe(true);
  });
  it.each(PHONES)('QA-R9 post %s: Space on the grid does nothing on phones (the key handler is unchanged there)', (os) => {
    mount(os);
    key('ArrowRight');
    const pd = key(' ');
    expect(pd).not.toHaveBeenCalled();
    expect(day('2026-03-10').accessibilityState).toEqual({ selected: true, disabled: false });
  });
  it('QA-R9 post web: the next month renames the grid, and with the chosen day not in it no cell says aria-selected', () => {
    mount('web');
    key('PageDown');
    expect(domOf(grid().props)['aria-label']).toBe('April 2026');
    expect(selectedDays()).toHaveLength(0);
  });
  it('QA-R9 post web: first and last day of a month with blanks at both ends (April 2026: Wednesday 1st, Thursday 30th) sit in the right column', () => {
    mount('web');
    key('PageDown');
    const rows = weekRows();
    expect(rows).toHaveLength(5);
    const cells = (r: N) => hostsWithRole(r, 'gridcell');
    const first = cells(rows[0]!);
    const last = cells(rows[4]!);
    expect(first.slice(0, 3).map((n) => n.props.testID)).toEqual([undefined, undefined, undefined]);
    expect(first[3]!.props.testID).toBe('d-day-2026-04-01');
    expect(last[4]!.props.testID).toBe('d-day-2026-04-30');
    expect(last.slice(5).map((n) => n.props.testID)).toEqual([undefined, undefined]);
    for (const blank of [...first.slice(0, 3), ...last.slice(5)]) {
      expect(blank.props).not.toHaveProperty('aria-hidden');
      expect(blank.props).not.toHaveProperty('aria-label');
    }
  });
  it('QA-R9 post web: a six-week month (May 2026) has six rows of seven gridcells', () => {
    mount('web');
    key('PageDown');
    key('PageDown');
    expect(domOf(grid().props)['aria-label']).toBe('May 2026');
    const rows = weekRows();
    expect(rows).toHaveLength(6);
    for (const r of rows) expect(hostsWithRole(r, 'gridcell')).toHaveLength(7);
  });
  it('QA-R9 post web: today keeps ", today" in its gridcell name, the active day keeps the one tab stop, and Escape still cancels', () => {
    mount('web', { min: null });
    expect(pressableDom(day('2026-03-03'))['aria-label']).toBe('Tuesday 3 March 2026, today');
    expect(String(pressableDom(day('2026-03-10')).tabIndex)).toBe('0');
    expect(String(pressableDom(day('2026-03-11')).tabIndex)).toBe('-1');
    key('Escape');
    expect(screen.queryByTestId('d-grid')).toBeNull();
  });
});

// ---------- real DOM: react-native-web and react-dom in jsdom ----------
/** Renders the DatePicker on the web for real: react-native-web and react-dom in a jsdom document (react-native swapped
 *  for react-native-web in an isolated module registry). Returns the document, act, and a cleanup that puts the globals back. */
function webDom(first: Props) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
  const g = globalThis as unknown as Record<string, unknown>;
  const w = dom.window as unknown as Record<string, unknown>;
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const put = (k: string, v: unknown) => {
    if (!saved.has(k)) saved.set(k, Object.getOwnPropertyDescriptor(g, k));
    Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
  };
  for (const k of Object.getOwnPropertyNames(w)) if (!(k in g) && !k.startsWith('_')) put(k, w[k]);
  for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'Element', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) put(k, w[k]);
  put('IS_REACT_ACT_ENVIRONMENT', true);
  let draw: (p: Props) => void = () => {};
  let unmount = () => {};
  let act: (f: () => void) => void = (f) => f();
  jest.isolateModules(() => {
    jest.doMock('react-native', () => jest.requireActual('react-native-web'));
    jest.doMock('expo-symbols', () => ({ SymbolView: () => null }));
    jest.doMock('react-native-safe-area-context', () => {
      const RNW = jest.requireActual('react-native-web');
      return { SafeAreaView: RNW.View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaProvider: ({ children }: { children: unknown }) => children };
    });
    const R = require('react') as typeof React;
    const { createRoot } = require('react-dom/client') as { createRoot: (el: unknown) => { render: (n: unknown) => void; unmount: () => void } };
    const { DatePicker: DP } = require('../components/DatePicker') as { DatePicker: React.ComponentType<Props> };
    const { ThemeProvider: TP } = require('../ThemeProvider') as { ThemeProvider: React.ComponentType<Props & { children?: React.ReactNode }> };
    const host = dom.window.document.createElement('div');
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    draw = (p) => R.act(() => { root.render(R.createElement(TP, { os: 'web' }, R.createElement(DP, p))); });
    unmount = () => R.act(() => root.unmount());
    act = (f) => R.act(f);
  });
  draw(first);
  const cleanup = () => {
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  return { doc: dom.window.document, window: dom.window, cleanup, act: (f: () => void) => act(f) };
}

describe('QA-R9 post (real DOM): what the browser gets, and the keys that pick a day', () => {
  it('QA-R9 post web (real DOM): grid, rows and gridcells with aria-selected on the chosen day; Space and Enter on a gridcell pick the active day', () => {
    const t = webDom({ label: 'Due date', value: new Date(2026, 2, 10, 12, 0), onChange: () => {}, now: NOW, min: new Date(2026, 2, 5), testID: 'd' });
    try {
      const at = (id: string) => t.doc.querySelector(`[data-testid="${id}"]`) as unknown as { click: () => void; dispatchEvent: (e: unknown) => boolean; getAttribute: (k: string) => string | null };
      const W = t.window as unknown as { KeyboardEvent: new (type: string, init: object) => unknown };
      const key = (id: string, type: string, k: string) => t.act(() => { at(id).dispatchEvent(new W.KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })); });
      const chosen = () => Array.from(t.doc.querySelectorAll('[aria-selected="true"]')).map((n) => (n as unknown as { getAttribute: (k: string) => string }).getAttribute('data-testid'));
      t.act(() => at('d').click());
      const grid = at('d-grid');
      expect([grid.getAttribute('role'), grid.getAttribute('aria-label')]).toEqual(['grid', 'March 2026']);
      // [contract QA-R20]: five week rows plus the header row of seven columnheaders (was: five rows).
      expect(t.doc.querySelectorAll('[data-testid="d-grid"] > [role="row"]')).toHaveLength(6);
      expect(t.doc.querySelectorAll('[role="row"] > [role="columnheader"]')).toHaveLength(7);
      expect(t.doc.querySelectorAll('[role="row"] > [role="gridcell"]')).toHaveLength(35);
      expect(t.doc.querySelectorAll('[data-testid="d-grid"] button')).toHaveLength(0);
      expect(chosen()).toEqual(['d-day-2026-03-10']);
      expect(at('d-day-2026-03-02').getAttribute('aria-disabled')).toBe('true');
      key('d-day-2026-03-10', 'keydown', 'ArrowRight');
      key('d-day-2026-03-11', 'keydown', ' ');
      expect(chosen()).toEqual(['d-day-2026-03-11']);
      key('d-day-2026-03-11', 'keydown', 'ArrowRight');
      key('d-day-2026-03-12', 'keydown', 'Enter');
      key('d-day-2026-03-12', 'keyup', 'Enter');
      expect(chosen()).toEqual(['d-day-2026-03-12']);
    } finally { t.cleanup(); }
  });
});

// ---------- BUG-1, found by the full run after the QA-R9 fix ----------
// The QA-R9 fix moved the day cell's role into a spread, so the source scan AX-5 (systemAccessibilityScan.test.ts: "every
// Pressable has accessibilityRole (or role)") no longer sees a role on that Pressable tag. This test reads the same thing.
describe('BUG-1 (QA-R9 fix) the day cell names its role on its Pressable tag, where the AX-5 source scan reads it', () => {
  it('BUG-1 CalendarGrid: the day Pressable tag says accessibilityRole= or role= in the source', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const text = fs.readFileSync(path.join(__dirname, '..', 'components', '_internal', 'CalendarGrid.tsx'), 'utf8');
    const at = text.indexOf('<Pressable');
    const tag = text.slice(at, text.indexOf('\n                >', at));
    expect(tag).toContain('testID={`${testID}-day-${iso}`}');
    expect(/accessibilityRole\s*=|\brole\s*=/.test(tag)).toBe(true);
  });
});
