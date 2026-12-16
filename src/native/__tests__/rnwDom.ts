// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R15: one shared model of what react-native-web puts on the DOM for the props a kit component hands its Pressable or
// View, for the a11y web tests (they render with react-native, so the DOM is modelled with react-native-web's own code).
// Not a test file; imported by tests.
import type React from 'react';

type Props = Record<string, unknown>;

/** A modelled DOM element: its tag and its attributes. */
export interface DomElement { tag: string; attrs: Record<string, unknown> }

const RNW = 'react-native-web/dist/cjs/modules/';

/** What react-native-web's View renders for these props, read from its own code: View keeps only the props in its forward
 *  list (accessibility, aria-*, role, tabIndex, testID and the like; `disabled`, `accessibilityState` and handlers never reach
 *  the DOM), createElement picks the native element for the role (button becomes <button>, list <ul>, heading <hN> ...;
 *  everything else stays the View's <div>, or <a> with an href), and createDOMProps writes the attributes for that element
 *  (so a disabled <button> also gets the native disabled attribute, and a native <button> gets no tab index of its own). */
export function viewElement(props: Props): DomElement {
  const createDOMProps = require(`${RNW}createDOMProps`) as (e: string, p: Props) => Record<string, unknown>;
  const fwd = require(`${RNW}forwardedProps`) as Record<string, Record<string, boolean>>;
  const pick = require(`${RNW}pick`) as (o: Props, l: Record<string, boolean>) => Props;
  const a11y = require(`${RNW}AccessibilityUtil`) as { propsToAccessibilityComponent: (p: Props) => string | undefined };
  const list: Record<string, boolean> = { href: true, lang: true, pointerEvents: true };
  for (const k of ['defaultProps', 'accessibilityProps', 'clickProps', 'focusProps', 'keyboardProps', 'mouseProps', 'touchProps', 'styleProps']) Object.assign(list, fwd[k]);
  const picked: Props = {};
  for (const [k, v] of Object.entries(pick(props, list))) if (k !== 'style' && k !== 'children' && typeof v !== 'function') picked[k] = v;
  const tag = a11y.propsToAccessibilityComponent(picked) ?? (picked.href != null ? 'a' : 'div');
  return { tag, attrs: createDOMProps(tag, picked) };
}

/** What react-native-web's Pressable hands its View: every prop but its own (`disabled`, `tabIndex`, the handlers), then
 *  `aria-disabled` set from `disabled` (it overwrites any aria-disabled passed in) and the tab index: the one passed, else
 *  -1 when disabled and 0 otherwise. Then the View above. */
export function pressableElement(props: Props): DomElement {
  const { disabled, tabIndex, ...rest } = props;
  return viewElement({ ...rest, 'aria-disabled': disabled, tabIndex: tabIndex !== undefined ? tabIndex : disabled ? -1 : 0 });
}

/** Props handed to a Pressable (a press handler, a `disabled` or a style function), not to a plain View. */
export const looksPressable = (p: Props): boolean => typeof p.onPress === 'function' || typeof p.style === 'function' || 'disabled' in p;
/** The element for these props: the Pressable model when they were handed to a Pressable, else the View model. */
export const elementOf = (props: Props): DomElement => (looksPressable(props) ? pressableElement(props) : viewElement(props));

/** The attributes only (the shape the a11y web tests read). */
export const domOf = (props: Props): Record<string, unknown> => elementOf(props).attrs;
export const pressableDom = (props: Props): Record<string, unknown> => pressableElement(props).attrs;

/** The kit as the web gets it: the /native entry loaded with react-native swapped for react-native-web. */
type Piece = React.ComponentType<Props & { children?: React.ReactNode }>;
export type WebKit = Record<'Button' | 'Chip' | 'DatePicker' | 'FAB' | 'IconButton' | 'ListRow' | 'Screen' | 'Select' | 'StepScale' | 'ThemeProvider', Piece>;

/** Renders kit pieces on the web for real: react-native-web and react-dom in a jsdom document (react-native is swapped for
 *  react-native-web inside an isolated module registry). `build` gets the isolated kit and React and returns what to draw
 *  inside a web ThemeProvider. Returns the document, a way to draw again, act, settle (await it after a focus move) and a
 *  cleanup that puts the test globals back. */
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
  let act: (f: () => void) => void = (f) => f();
  let settle: () => Promise<void> = async () => {};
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
    draw = (b) => R.act(() => { root.render(R.createElement(kit.ThemeProvider, { os: 'web' }, b(kit, R))); });
    unmount = () => R.act(() => root.unmount());
    act = (f) => R.act(f);
    // A focus move makes jsdom queue a selectionchange (setTimeout 0) that react-native-web answers with
    // window.getSelection, and focus handlers set state: let both run, inside act, before the globals go back.
    settle = () => R.act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  });
  draw(build);
  const cleanup = () => {
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  /** The element react-native-web gave this testID (it writes testID as data-testid). */
  const byTestId = (id: string) => dom.window.document.querySelector(`[data-testid="${id}"]`);
  return { document: dom.window.document, window: dom.window, draw, act: (f: () => void) => act(f), settle: () => settle(), cleanup, byTestId };
}
