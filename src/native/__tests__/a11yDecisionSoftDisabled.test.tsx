// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R12 Button softDisabled on the web (filed by the QA-R8 run, a11yWebStates.test.tsx). Written first (red) by qa-tdd,
// 2026-12-16. softDisabled looks and reads as off but still takes the tap, so the screen can say why ("Pick one above
// first."). The APG pattern for that (ARIA Authoring Practices, "Focusability of disabled controls"; WAI-ARIA 1.2
// aria-disabled) is aria-disabled="true" on a control that stays focusable and still gets the press. On the web nothing
// says it today: react-native-web's Pressable overwrites a passed aria-disabled with its own `disabled` prop, and its other
// route (accessibilityDisabled) also adds the native `disabled` attribute to the <button> it renders, which takes it out of
// the tab order and drops the click. So these tests render the real thing: the kit Button through react-native-web and
// react-dom into a jsdom document (react-native is swapped for react-native-web inside an isolated module registry), and
// read the <button> the browser would get. Phones are checked with the usual renderer and stay unchanged.
import { fireEvent, render, screen } from '@testing-library/react-native';
import { JSDOM } from 'jsdom';
import React from 'react';
import { Button, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
type Props = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const PHONES = ['ios', 'android'] as const;

/** Renders kit Buttons on the web for real: react-native-web and react-dom in a jsdom document. Returns the document's
 *  <button> elements, a way to re-render with new props, and a cleanup that puts the test globals back. */
function webDom(first: Props[]) {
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
  let draw: (list: Props[]) => void = () => {};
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
    const kit = require('../kit') as { Button: React.ComponentType<Props> };
    const { ThemeProvider: TP } = require('../ThemeProvider') as { ThemeProvider: React.ComponentType<Props & { children?: React.ReactNode }> };
    const host = dom.window.document.createElement('div');
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    draw = (list) => R.act(() => { root.render(R.createElement(TP, { os: 'web' }, list.map((p, i) => R.createElement(kit.Button, { key: i, ...p })))); });
    unmount = () => R.act(() => root.unmount());
  });
  draw(first);
  const buttons = () => Array.from(dom.window.document.querySelectorAll('button'));
  const cleanup = () => {
    unmount();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  return { buttons, draw, cleanup, window: dom.window };
}

describe('QA-R12 Button softDisabled on the web: aria-disabled on a button that stays focusable and still takes the tap', () => {
  it('QA-R12 web (real DOM): a softDisabled Button\'s <button> carries aria-disabled="true"', () => {
    const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {} }]);
    try {
      expect(t.buttons()[0]!.getAttribute('aria-disabled')).toBe('true');
    } finally { t.cleanup(); }
  });
});

describe('QA-R12 guards: what must not change', () => {
  it('QA-R12 web (real DOM): a softDisabled Button stays a Tab stop with no native disabled attribute, and a click still calls onPress', () => {
    const onPress = jest.fn();
    const t = webDom([{ label: 'Send', softDisabled: true, onPress }]);
    try {
      const b = t.buttons()[0]!;
      expect(b.hasAttribute('disabled')).toBe(false);
      expect(b.getAttribute('tabindex')).toBe('0');
      b.click();
      expect(onPress).toHaveBeenCalledTimes(1);
    } finally { t.cleanup(); }
  });
  it('QA-R12 web (real DOM): a plain Button has no aria-disabled; a disabled one keeps aria-disabled and the native disabled attribute', () => {
    const t = webDom([{ label: 'Plain', onPress: () => {} }, { label: 'Off', disabled: true, onPress: () => {} }]);
    try {
      const [plain, off] = t.buttons();
      expect(plain!.hasAttribute('aria-disabled')).toBe(false);
      expect(off!.getAttribute('aria-disabled')).toBe('true');
      expect(off!.hasAttribute('disabled')).toBe(true);
    } finally { t.cleanup(); }
  });
  it.each(PHONES)('QA-R12 %s: unchanged, softDisabled stays in accessibilityState, no aria-* or accessibilityDisabled, and the tap arrives', (os: OS) => {
    const onPress = jest.fn();
    render(<P os={os}><Button label="Send" softDisabled onPress={onPress} testID="b" /></P>);
    const props = screen.UNSAFE_getAllByProps({ testID: 'b' }).find((n) => (n.props as Props).accessibilityRole !== undefined)!.props as Props;
    expect(Object.keys(props).filter((k) => k.startsWith('aria-') || k === 'accessibilityDisabled')).toEqual([]);
    expect(props.accessibilityState).toEqual({ disabled: true, selected: false, busy: false });
    expect(props.disabled).toBeUndefined();
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('QA-R12 post: the web state follows the props in a real DOM', () => {
  it('QA-R12 post web: soft, then disabled, then soft again, then plain: aria-disabled and the native attribute are right at each step', () => {
    const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {} }]);
    try {
      const b = () => t.buttons()[0]!;
      const state = () => [b().getAttribute('aria-disabled'), b().hasAttribute('disabled')];
      expect(state()).toEqual(['true', false]);
      t.draw([{ label: 'Send', softDisabled: true, disabled: true, onPress: () => {} }]);
      expect(state()).toEqual(['true', true]);
      t.draw([{ label: 'Send', softDisabled: true, onPress: () => {} }]);
      expect(state()).toEqual(['true', false]);
      t.draw([{ label: 'Send', onPress: () => {} }]);
      expect(state()).toEqual([null, false]);
    } finally { t.cleanup(); }
  });
  it('QA-R12 post web: busy wins over softDisabled (aria-busy, aria-disabled, native disabled), and dropping busy leaves the soft state', () => {
    const t = webDom([{ label: 'Send', softDisabled: true, busy: true, onPress: () => {} }]);
    try {
      const b = () => t.buttons()[0]!;
      expect([b().getAttribute('aria-busy'), b().getAttribute('aria-disabled'), b().hasAttribute('disabled')]).toEqual(['true', 'true', true]);
      t.draw([{ label: 'Send', softDisabled: true, onPress: () => {} }]);
      expect([b().getAttribute('aria-busy'), b().getAttribute('aria-disabled'), b().hasAttribute('disabled')]).toEqual([null, 'true', false]);
    } finally { t.cleanup(); }
  });
  it('QA-R12 post web: a softDisabled toggle keeps aria-pressed beside aria-disabled, and only the soft button of three is marked', () => {
    const t = webDom([
      { label: 'Bold', softDisabled: true, selected: true, onPress: () => {} },
      { label: 'Plain', onPress: () => {} },
      { label: 'Italic', selected: false, onPress: () => {} },
    ]);
    try {
      const [bold, plain, italic] = t.buttons();
      expect([bold!.getAttribute('aria-pressed'), bold!.getAttribute('aria-disabled')]).toEqual(['true', 'true']);
      expect(plain!.hasAttribute('aria-disabled')).toBe(false);
      expect(italic!.hasAttribute('aria-disabled')).toBe(false);
    } finally { t.cleanup(); }
  });
  it('QA-R12 post web: a softDisabled link says aria-disabled too and still takes the click', () => {
    const onPress = jest.fn();
    const t = webDom([{ label: 'Terms', role: 'link', softDisabled: true, onPress }]);
    try {
      const a = t.window.document.querySelector('[role="link"], a') as unknown as { getAttribute: (k: string) => string | null; click: () => void };
      expect(a.getAttribute('aria-disabled')).toBe('true');
      a.click();
      expect(onPress).toHaveBeenCalledTimes(1);
    } finally { t.cleanup(); }
  });
});
