// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R18 post, in a real DOM: a read-only StepScale rendered through react-native-web and react-dom into a jsdom document
// (react-native swapped for react-native-web in an isolated module registry), so the tab index and the focus moves are
// the browser's, not a model's. Kept apart from a11yStepScaleReadOnlyFocus.test.tsx, whose focusInto is a mock.
import React from 'react';

type Props = Record<string, unknown>;
const STEPS = [{ key: 'a', label: 'Low' }, { key: 'b', label: 'Medium', description: 'Some effect' }, { key: 'c', label: 'High' }, { key: 'd', label: 'Severe' }];
const KEYS = ['a', 'b', 'c', 'd'];

/** Renders a read-only StepScale on the web for real: react-native-web and react-dom in a jsdom document (react-native is
 *  swapped for react-native-web in an isolated module registry). */
function webDom(value: string | undefined) {
  const { JSDOM } = require('jsdom') as typeof import('jsdom');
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
  let unmount = () => {};
  let act: (f: () => void) => void = (f) => f();
  let settle: () => Promise<void> = async () => {};
  const onChange = jest.fn();
  jest.isolateModules(() => {
    jest.doMock('react-native', () => jest.requireActual('react-native-web'));
    jest.doMock('expo-symbols', () => ({ SymbolView: () => null }));
    jest.doMock('react-native-safe-area-context', () => {
      const RNW = jest.requireActual('react-native-web');
      return { SafeAreaView: RNW.View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaProvider: ({ children }: { children: unknown }) => children };
    });
    const R = require('react') as typeof React;
    const { createRoot } = require('react-dom/client') as { createRoot: (el: unknown) => { render: (n: unknown) => void; unmount: () => void } };
    const { StepScale: S } = require('../components/StepScale') as { StepScale: React.ComponentType<Props> };
    const { ThemeProvider: TP } = require('../ThemeProvider') as { ThemeProvider: React.ComponentType<Props & { children?: React.ReactNode }> };
    const host = dom.window.document.createElement('div');
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    R.act(() => { root.render(R.createElement(TP, { os: 'web' }, R.createElement(S, { label: 'Impact', steps: STEPS, value, readOnly: true, onChange, testID: 's' }))); });
    unmount = () => R.act(() => root.unmount());
    act = (f) => R.act(f);
    settle = () => R.act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  });
  const doc = dom.window.document;
  const row = (k: string) => doc.querySelector(`[data-testid="s-row-${k}"]`) as unknown as { focus: () => void; getAttribute: (a: string) => string | null; dispatchEvent: (e: unknown) => boolean };
  const key = (k: string, keyName: string) => {
    const e = new dom.window.KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true });
    act(() => { row(k).dispatchEvent(e); });
    return e;
  };
  const focus = (k: string) => act(() => row(k).focus());
  // Focus moves make jsdom queue a selectionchange event (setTimeout 0) that react-dom's document listener answers with
  // window.getSelection, so wait for it (inside act, as the focus handlers set state) before the test globals go back.
  const cleanup = async () => {
    await settle();
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  return { doc, row, key, focus, cleanup, onChange };
}

describe('QA-R18 post: a read-only StepScale in a real DOM', () => {
  it('QA-R18 post web (real DOM): the checked row has tabindex 0 and the rest -1; ArrowDown and End move real focus, the value stays', async () => {
    const t = webDom('b');
    try {
      expect(KEYS.map((k) => t.row(k).getAttribute('tabindex'))).toEqual(['-1', '0', '-1', '-1']);
      t.focus('b');
      expect(t.doc.activeElement).toBe(t.row('b'));
      expect(t.key('b', 'ArrowDown').defaultPrevented).toBe(true);
      expect(t.doc.activeElement).toBe(t.row('c'));
      t.key('c', 'End');
      expect(t.doc.activeElement).toBe(t.row('d'));
      t.key('d', 'Home');
      expect(t.doc.activeElement).toBe(t.row('a'));
      expect(t.onChange).not.toHaveBeenCalled();
      expect(KEYS.map((k) => t.row(k).getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'false']);
    } finally { await t.cleanup(); }
  });
  it('QA-R18 post web (real DOM): with no value the first row is the Tab stop', async () => {
    const t = webDom(undefined);
    try {
      expect(KEYS.map((k) => t.row(k).getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
    } finally { await t.cleanup(); }
  });
});
