// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-AXE-50..57: the component bugs the first real-browser sweep found (scripts/site-axe-check.mjs on CI, Dec 16; the
// a11y-browser job's log lists each FAIL with the element's HTML). Written first (red), by hand, test-first. Each case
// renders the real web output: react-native-web and react-dom into a jsdom document (react-native swapped for
// react-native-web in an isolated module registry, as in a11yDecisionSoftDisabled.test.tsx), then reads the DOM the browser
// gets. Phones are untouched by these fixes and keep their own tests.
//   aria-progressbar-name  Spinner, Loading: the web ActivityIndicator is a second, unnamed progressbar
//   aria-hidden-focus, nested-interactive  Choice kind="switch": the web Switch is an <input> that stays a Tab stop
//   aria-required-children  Menu and Select open: the panel's Close button sits inside role="menu" / role="listbox"
//   aria-input-field-name, aria-required-attr  Select open: the listbox has no name; the combobox has no aria-controls
//   scrollable-region-focusable  StickySectionList: the scrolling list can't be reached with the keyboard
//   label text  AvatarTile: the member initials drawn in the dots are visible text outside the tile's name
import { JSDOM } from 'jsdom';
import React from 'react';

type Mods = { R: typeof React; n: Record<string, React.ComponentType<Record<string, unknown>>> };

/** Renders `draw(mods)` on the web for real and returns the jsdom document plus a cleanup that restores the globals. */
function webRender(draw: (m: Mods) => React.ReactNode) {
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
  let act: (fn: () => void) => void = (fn) => fn();
  let unmount = () => {};
  jest.isolateModules(() => {
    jest.doMock('react-native', () => jest.requireActual('react-native-web'));
    jest.doMock('expo-symbols', () => ({ SymbolView: () => null }));
    jest.doMock('react-native-safe-area-context', () => {
      const RNW = jest.requireActual('react-native-web');
      return { SafeAreaView: RNW.View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaProvider: ({ children }: { children: unknown }) => children };
    });
    const R = require('react') as typeof React;
    const { createRoot } = require('react-dom/client') as { createRoot: (el: unknown) => { render: (n: unknown) => void; unmount: () => void } };
    const n = require('..') as Mods['n'];
    const host = dom.window.document.createElement('div');
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    act = (fn) => R.act(fn);
    act(() => root.render(R.createElement(n.ThemeProvider!, { os: 'web' }, draw({ R, n }))));
    unmount = () => R.act(() => root.unmount());
  });
  const doc = dom.window.document;
  const cleanup = () => {
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  return { doc, act, cleanup };
}

/** True when the element or an ancestor has aria-hidden="true" (hidden from screen readers). */
const inHidden = (el: Element) => el.closest('[aria-hidden="true"]') !== null;
/** Elements a keyboard reaches with Tab: native controls not disabled, and anything with tabindex >= 0. */
const tabbable = (root: Element) => Array.from(root.querySelectorAll('input,button,select,textarea,a[href],[tabindex]'))
  .filter((el) => !(el as HTMLInputElement).disabled && el.getAttribute('tabindex') !== '-1');
const noop = () => {};

describe('A11Y-AXE-50..51 busy indicators: one named progressbar, no unnamed second one', () => {
  it('A11Y-AXE-50 Spinner on the web: every progressbar a screen reader can reach has a name', () => {
    const t = webRender(({ R, n }) => R.createElement(n.Spinner!, { label: 'Loading messages' }));
    try {
      const bars = Array.from(t.doc.querySelectorAll('[role="progressbar"]')).filter((el) => !inHidden(el));
      expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual(['Loading messages']);
    } finally { t.cleanup(); }
  });

  it('A11Y-AXE-51 Loading on the web: no unnamed progressbar is left for a screen reader (its words are the visible text)', () => {
    const t = webRender(({ R, n }) => R.createElement(n.Loading!, { words: 'Loading your list' }));
    try {
      const unnamed = Array.from(t.doc.querySelectorAll('[role="progressbar"]')).filter((el) => !inHidden(el) && !el.getAttribute('aria-label'));
      expect(unnamed).toHaveLength(0);
      expect(t.doc.body.textContent).toContain('Loading your list');
    } finally { t.cleanup(); }
  });
});

describe('A11Y-AXE-52 Choice kind="switch" on the web: one Tab stop, nothing focusable inside the row', () => {
  it('A11Y-AXE-52 the switch row is the only Tab stop; its drawn track holds no <input>', () => {
    const t = webRender(({ R, n }) => R.createElement(n.Choice!, { kind: 'switch', label: 'Bigger text', title: 'Bigger text', checked: true, onPress: noop }));
    try {
      const row = t.doc.querySelector('[role="switch"][aria-label="Bigger text"]')!;
      expect(row).not.toBeNull();
      expect(row.querySelectorAll('input')).toHaveLength(0);
      expect(tabbable(row)).toHaveLength(0);
      expect(row.getAttribute('aria-checked')).toBe('true');
    } finally { t.cleanup(); }
  });
});

describe('A11Y-AXE-53..55 anchored panels: the list role holds only its options, the panel still has Close', () => {
  it('A11Y-AXE-53 Menu open on the web: role="menu" holds no button; the Close button is still in the panel', () => {
    const t = webRender(({ R, n }) => R.createElement(n.Menu!, {
      defaultOpen: true, testID: 'menu', trigger: { label: 'More actions' },
      items: [{ label: 'Edit', onPress: noop }, { label: 'Duplicate', onPress: noop }],
    }));
    try {
      const menu = t.doc.querySelector('[role="menu"]')!;
      expect(menu).not.toBeNull();
      expect(menu.querySelectorAll('[role="button"],button')).toHaveLength(0);
      expect(menu.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
      const close = Array.from(t.doc.querySelectorAll('[role="button"],button')).filter((b) => b.getAttribute('aria-label') === 'Close');
      expect(close).toHaveLength(1);
    } finally { t.cleanup(); }
  });

  it('A11Y-AXE-54 Select open on the web: the listbox is named by the label and holds no button', () => {
    const t = webRender(({ R, n }) => R.createElement(n.Select!, {
      label: 'Sort by', value: undefined, onChange: noop, testID: 'select',
      options: [{ value: 'new', label: 'Newest first' }, { value: 'old', label: 'Oldest first' }],
    }));
    try {
      const trigger = t.doc.querySelector('[role="combobox"]') as HTMLElement;
      t.act(() => { trigger.click(); });
      const list = t.doc.querySelector('[role="listbox"]')!;
      expect(list).not.toBeNull();
      expect(list.getAttribute('aria-label')).toBe('Sort by');
      expect(list.querySelectorAll('[role="button"],button')).toHaveLength(0);
      expect(list.querySelectorAll('[role="option"]')).toHaveLength(2);
    } finally { t.cleanup(); }
  });

  it('A11Y-AXE-55 Select open on the web: the combobox points at the listbox with aria-controls', () => {
    const t = webRender(({ R, n }) => R.createElement(n.Select!, {
      label: 'Sort by', value: undefined, onChange: noop, testID: 'select',
      options: [{ value: 'new', label: 'Newest first' }],
    }));
    try {
      const trigger = t.doc.querySelector('[role="combobox"]') as HTMLElement;
      t.act(() => { trigger.click(); });
      const id = t.doc.querySelector('[role="combobox"]')!.getAttribute('aria-controls');
      expect(id).toBeTruthy();
      expect(t.doc.getElementById(id!)?.getAttribute('role')).toBe('listbox');
    } finally { t.cleanup(); }
  });
});

describe('A11Y-AXE-56 StickySectionList on the web: the scrolling list is a Tab stop', () => {
  it('A11Y-AXE-56 the role="list" scroll container has tabindex="0" so the keyboard can scroll it', () => {
    const t = webRender(({ R, n }) => R.createElement(n.StickySectionList!, {
      sections: [{ title: 'Today', data: ['a', 'b'] }],
      renderItem: ({ item }: { item: string }) => R.createElement(n.Txt!, null, item),
      keyExtractor: (item: string) => item,
    }));
    try {
      const list = t.doc.querySelector('[role="list"]')!;
      expect(list).not.toBeNull();
      expect(list.getAttribute('tabindex')).toBe('0');
    } finally { t.cleanup(); }
  });
});

describe('A11Y-AXE-57 AvatarTile on the web: the member initials are decoration, hidden with the dots', () => {
  it('A11Y-AXE-57 every initial drawn in a tile dot is inside aria-hidden; the tile keeps its name', () => {
    const t = webRender(({ R, n }) => R.createElement(n.AvatarTile!, { name: 'Everyone', count: 8, avatars: ['Sam', 'Lee', 'Ray'], picked: true, onPress: noop, across: 2 }));
    try {
      const dots = Array.from(t.doc.querySelectorAll('[data-testid="tile-dot"]'));
      expect(dots).toHaveLength(3);
      expect(dots.every(inHidden)).toBe(true);
      expect(t.doc.querySelector('[aria-label^="Everyone"]')).not.toBeNull();
    } finally { t.cleanup(); }
  });
});
