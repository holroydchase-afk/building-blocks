// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R15: one shared model of what react-native-web puts on the DOM for the props a kit component hands its Pressable or
// View, for the a11y web tests (they render with react-native, so the DOM is modelled with react-native-web's own code).
// Not a test file; imported by tests.
import type React from 'react';

type Props = Record<string, unknown>;

/** A modelled DOM element: its tag and its attributes. */
export interface DomElement { tag: string; attrs: Record<string, unknown> }

/** react-native-web's createDOMProps on these props: the attributes its View would put on the DOM element. */
export function viewElement(props: Props): DomElement {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return { tag: 'div', attrs: createDOMProps('div', plain) };
}

/** What react-native-web's Pressable hands its View: every prop, then `aria-disabled` set from `disabled` (it overwrites any
 *  aria-disabled passed in). */
export function pressableElement(props: Props): DomElement {
  return viewElement({ ...props, 'aria-disabled': props.disabled });
}

/** The attributes only (the shape the a11y web tests read). */
export const domOf = (props: Props): Record<string, unknown> => viewElement(props).attrs;
export const pressableDom = (props: Props): Record<string, unknown> => pressableElement(props).attrs;

/** The kit as the web gets it: the /native entry loaded with react-native swapped for react-native-web. */
export type WebKit = Record<string, React.ComponentType<Props & { children?: React.ReactNode }>>;

/** Renders kit pieces on the web for real: react-native-web and react-dom in a jsdom document (react-native is swapped for
 *  react-native-web inside an isolated module registry). `build` gets the isolated kit and React and returns what to draw
 *  inside a web ThemeProvider. Returns the document, a way to draw again and a cleanup that puts the test globals back. */
export function renderWeb(build: (kit: WebKit, R: typeof React) => React.ReactNode) {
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
  let draw: (b: typeof build) => void = () => {};
  let unmount = () => {};
  jest.isolateModules(() => {
    jest.doMock('react-native', () => jest.requireActual('react-native-web'));
    jest.doMock('expo-symbols', () => ({ SymbolView: () => null }));
    jest.doMock('react-native-safe-area-context', () => {
      const RNW = jest.requireActual('react-native-web');
      return { SafeAreaView: RNW.View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaProvider: ({ children }: { children: unknown }) => children, SafeAreaInsetsContext: jest.requireActual('react').createContext(null) };
    });
    const R = require('react') as typeof React;
    const { createRoot } = require('react-dom/client') as { createRoot: (el: unknown) => { render: (n: unknown) => void; unmount: () => void } };
    const kit = require('..') as WebKit;
    const host = dom.window.document.createElement('div');
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    draw = (b) => R.act(() => { root.render(R.createElement(kit.ThemeProvider!, { os: 'web' }, b(kit, R))); });
    unmount = () => R.act(() => root.unmount());
  });
  draw(build);
  const cleanup = () => {
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  /** The element react-native-web gave this testID (it writes testID as data-testid). */
  const byTestId = (id: string) => dom.window.document.querySelector(`[data-testid="${id}"]`);
  return { document: dom.window.document, window: dom.window, draw, cleanup, byTestId };
}
