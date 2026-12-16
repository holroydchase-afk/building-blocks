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
import { JSDOM } from 'jsdom';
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

// ---------- QA-R20 post (qa-tdd, 2026-12-16): other months, columns, tab stops and the real DOM ----------
describe('QA-R20 post: the header row in other months, lined up with its columns, and never a tab stop', () => {
  const key = (k: string) => fireEvent(screen.getByTestId('d-grid'), 'keyDown', { key: k, preventDefault: () => {} });
  const heads = (): N[] => hostsWithRole(hostsWithRole(grid(), 'row')[0]!, 'columnheader');
  const weeks = (): N[] => hostsWithRole(grid(), 'row').filter((r) => hostsWithRole(r, 'gridcell').length > 0);
  it.each([
    ['February 2026 (PageUp)', ['PageUp'], 4],
    ['April 2026 (blanks at both ends)', ['PageDown'], 5],
    ['May 2026 (six weeks)', ['PageDown', 'PageDown'], 6],
  ])('QA-R20 post web: in %s the header row stays first, with the same seven names', (_m, keys, n) => {
    mount('web');
    for (const k of keys) key(k);
    expect(heads().map((h) => domOf(h.props)['aria-label'])).toEqual(DAYS);
    expect(weeks()).toHaveLength(n);
    expect(hostsWithRole(grid(), 'columnheader')).toHaveLength(7);
  });
  it.each([['March', []], ['April', ['PageDown']], ['May', ['PageDown', 'PageDown']]] as const)(
    'QA-R20 post web: in %s every day sits under the header that names its weekday', (_m, keys) => {
      mount('web');
      for (const k of keys) key(k);
      const names = heads().map((h) => String(domOf(h.props)['aria-label']));
      let days = 0;
      for (const w of weeks()) {
        hostsWithRole(w, 'gridcell').forEach((cell, i) => {
          const label = cell.props.accessibilityLabel;
          if (typeof label === 'string') { days += 1; expect(label.split(' ')[0]).toBe(names[i]); }
        });
      }
      expect(days).toBeGreaterThanOrEqual(28);
    });
  it('QA-R20 post web: a columnheader is no tab stop and takes no press, and the active day keeps the one tab stop', () => {
    mount('web');
    for (const h of hostsWithRole(grid(), 'columnheader')) {
      const d = domOf(h.props);
      expect(d).not.toHaveProperty('tabIndex');
      expect(d).not.toHaveProperty('aria-selected');
      expect(Object.keys(h.props).filter((k) => /^on[A-Z]/.test(k))).toEqual([]);
    }
    const stops = grid().findAll((n) => typeof n.type === 'string' && String(n.props.tabIndex) === '0');
    expect(stops.map((n) => n.props.testID)).toEqual(['d-day-2026-03-10']);
  });
  it('QA-R20 post web: ArrowUp from the first week goes to the previous month\'s day, not to the header row', () => {
    mount('web');
    key('ArrowUp'); key('ArrowUp'); // 10 March -> 3 March -> 24 February
    expect(domOf(grid().props)['aria-label']).toBe('February 2026');
    const stops = grid().findAll((n) => typeof n.type === 'string' && String(n.props.tabIndex) === '0');
    expect(stops.map((n) => n.props.testID)).toEqual(['d-day-2026-02-24']);
    expect(heads().map((h) => domOf(h.props)['aria-label'])).toEqual(DAYS);
  });
});

/** The DatePicker on the web for real (react-native-web and react-dom in jsdom), as in a11yDecisionCalendarGrid.test.tsx. */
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
  let settle: () => Promise<void> = async () => {};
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
    settle = () => R.act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  });
  draw(first);
  const cleanup = async () => {
    await settle(); // let jsdom's selectionchange (after a focus move) and the theme's async reads run, inside act, while the globals are in place
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  return { doc: dom.window.document, window: dom.window, cleanup, act: (f: () => void) => act(f) };
}

describe('QA-R20 post (real DOM): the header row the browser gets', () => {
  type El = { getAttribute: (k: string) => string | null; textContent: string | null; click: () => void; dispatchEvent: (e: unknown) => boolean };
  it('QA-R20 post web (real DOM): the grid\'s first row is seven columnheaders named Sunday to Saturday, showing the initials, with no tabindex', async () => {
    const t = webDom({ label: 'Due date', value: new Date(2026, 2, 10, 12, 0), onChange: () => {}, now: NOW, testID: 'd' });
    try {
      const at = (sel: string) => t.doc.querySelector(sel) as unknown as El;
      const all = (sel: string) => Array.from(t.doc.querySelectorAll(sel)) as unknown as El[];
      t.act(() => at('[data-testid="d"]').click());
      const firstRow = all('[data-testid="d-grid"] > [role="row"]')[0]!;
      const heads = all('[data-testid="d-grid"] > [role="row"]:first-child > [role="columnheader"]');
      expect(heads).toHaveLength(7);
      expect(heads.map((h) => h.getAttribute('aria-label'))).toEqual(DAYS);
      expect(heads.map((h) => (h.textContent ?? '').trim())).toEqual(INITIALS);
      expect(heads.map((h) => h.getAttribute('tabindex'))).toEqual(Array(7).fill(null));
      expect(heads.map((h) => h.getAttribute('aria-hidden'))).toEqual(Array(7).fill(null));
      expect(firstRow.getAttribute('aria-hidden')).toBeNull();
      // Nothing outside the grid draws the initials again on the web.
      expect(all('[aria-hidden="true"]').filter((n) => /^SMTWTFS$/.test((n.textContent ?? '').replace(/\s/g, '')))).toHaveLength(0);
      // ArrowUp twice from 10 March reaches 24 February; the header row is still the first row, renamed months or not.
      const W = t.window as unknown as { KeyboardEvent: new (type: string, init: object) => unknown };
      const key = (id: string, k: string) => t.act(() => { at(`[data-testid="${id}"]`).dispatchEvent(new W.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
      key('d-day-2026-03-10', 'ArrowUp');
      key('d-day-2026-03-03', 'ArrowUp');
      expect(at('[data-testid="d-grid"]').getAttribute('aria-label')).toBe('February 2026');
      expect(all('[data-testid="d-grid"] > [role="row"]:first-child > [role="columnheader"]').map((h) => h.getAttribute('aria-label'))).toEqual(DAYS);
      expect(at('[data-testid="d-day-2026-02-24"]').getAttribute('tabindex')).toBe('0');
    } finally { await t.cleanup(); }
  });
});
