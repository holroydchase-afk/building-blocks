// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R21 Button softDisabled on the web, server-rendered (filed by the QA-R12 run, docs/runs/2026-12-15-qa-tdd-a11y-decisions.md).
// Written first (red) by qa-tdd, 2026-12-19. QA-R12 made a softDisabled Button say aria-disabled="true" on the web, but
// the attribute is written on the DOM node in an effect after React's commit, so HTML rendered on a server or exported
// as a static page has no aria-disabled until the page hydrates. Chase's call (Dec 19): "R21: use a different element,
// don't patch react-native-web." So the soft state must be in the element React renders, not added afterwards.
// These tests render the kit Button through react-native-web (react-native swapped for it in an isolated module
// registry): to a string with react-dom/server, and into a jsdom document with react-dom, and read what the browser gets.
import { fireEvent, render, screen } from '@testing-library/react-native';
import { JSDOM } from 'jsdom';
import React from 'react';
import { Button, ThemeProvider } from '..';

type Props = Record<string, unknown>;

type WebKit = { R: typeof React; Button: React.ComponentType<Props>; TP: React.ComponentType<Props & { children?: React.ReactNode }> };

/** Loads the kit through react-native-web in a fresh module registry and runs `use` inside that registry with React,
 *  the kit Button and the ThemeProvider from it (anything else `use` requires comes from the same registry). */
function withWebKit(use: (k: WebKit) => void): void {
  jest.isolateModules(() => {
    jest.doMock('react-native', () => jest.requireActual('react-native-web'));
    jest.doMock('expo-symbols', () => ({ SymbolView: () => null }));
    jest.doMock('react-native-safe-area-context', () => {
      const RNW = jest.requireActual('react-native-web');
      return { SafeAreaView: RNW.View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaProvider: ({ children }: { children: unknown }) => children };
    });
    const R = require('react') as typeof React;
    const kit = require('../kit') as { Button: React.ComponentType<Props> };
    const { ThemeProvider: TP } = require('../ThemeProvider') as { ThemeProvider: React.ComponentType<Props & { children?: React.ReactNode }> };
    use({ R, Button: kit.Button, TP });
  });
}

/** Server-renders kit Buttons (os 'web') to static HTML, as a static export or a server would, with no DOM present. */
function serverHtml(list: Props[]): string {
  let html = '';
  withWebKit(({ R, Button, TP }) => {
    const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (n: unknown) => string };
    html = renderToStaticMarkup(R.createElement(TP, { os: 'web' }, list.map((p, i) => R.createElement(Button, { key: i, ...p }))));
  });
  return html;
}

/** The opening tags of every <button> in an HTML string, parsed by jsdom so attributes are read, not regex-matched. */
function buttonsIn(html: string) {
  const doc = new JSDOM(`<!doctype html><html><body>${html}</body></html>`).window.document;
  return Array.from(doc.querySelectorAll('button'));
}

/** Renders kit Buttons on the web for real: react-native-web and react-dom in a jsdom document (same harness as
 *  a11yDecisionSoftDisabled.test.tsx). */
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
  let act: (fn: () => void) => void = (fn) => fn();
  withWebKit(({ R, Button, TP }) => {
    act = (fn) => R.act(fn);
    const { createRoot } = require('react-dom/client') as { createRoot: (el: unknown) => { render: (n: unknown) => void; unmount: () => void } };
    const host = dom.window.document.createElement('div');
    dom.window.document.body.appendChild(host);
    const root = createRoot(host);
    draw = (list) => R.act(() => { root.render(R.createElement(TP, { os: 'web' }, list.map((p, i) => R.createElement(Button, { key: i, ...p })))); });
    unmount = () => R.act(() => root.unmount());
  });
  draw(first);
  const buttons = () => Array.from(dom.window.document.querySelectorAll('button'));
  const cleanup = () => {
    unmount();
    // Close the window so a pending jsdom selectionchange (from focus()) can't fire after the globals are put back.
    dom.window.close();
    for (const [k, d] of saved) { if (d) Object.defineProperty(g, k, d); else delete g[k]; }
  };
  return { buttons, draw, act, cleanup, window: dom.window };
}

describe('QA-R21 Button softDisabled on the web: aria-disabled is in the HTML a server or static export sends', () => {
  it('QA-R21-1 server HTML: a softDisabled Button is a <button type="button"> with aria-disabled="true", no native disabled, and stays a Tab stop', () => {
    const [b] = buttonsIn(serverHtml([{ label: 'Send', softDisabled: true, onPress: () => {} }]));
    expect(b).toBeDefined();
    expect(b!.getAttribute('aria-disabled')).toBe('true');
    expect(b!.hasAttribute('disabled')).toBe(false);
    expect(b!.getAttribute('type')).toBe('button');
    expect(b!.getAttribute('aria-label')).toBe('Send');
    expect(b!.getAttribute('tabindex')).not.toBe('-1');
  });
  it('QA-R21-1 server HTML guard: a hard disabled and a busy Button keep aria-disabled and the native disabled attribute; a plain one has neither', () => {
    const [off, busy, plain] = buttonsIn(serverHtml([
      { label: 'Off', disabled: true, onPress: () => {} },
      { label: 'Wait', busy: true, softDisabled: true, onPress: () => {} },
      { label: 'Plain', onPress: () => {} },
    ]));
    expect([off!.getAttribute('aria-disabled'), off!.hasAttribute('disabled')]).toEqual(['true', true]);
    expect([busy!.getAttribute('aria-disabled'), busy!.hasAttribute('disabled'), busy!.getAttribute('aria-busy')]).toEqual(['true', true, 'true']);
    expect([plain!.hasAttribute('aria-disabled'), plain!.hasAttribute('disabled')]).toEqual([false, false]);
  });
});

describe('QA-R21-2 Button softDisabled on the web, in a real DOM: the rendered element itself carries the soft state', () => {
  it('QA-R21-2 web (real DOM): a native <button type="button"> with its name, aria-disabled, focusable, and a click calls onPress', () => {
    const onPress = jest.fn();
    const t = webDom([{ label: 'Send', softDisabled: true, onPress, testID: 'send' }]);
    try {
      const b = t.buttons()[0]!;
      expect(b.tagName).toBe('BUTTON');
      expect(b.getAttribute('type')).toBe('button');
      expect(b.getAttribute('aria-label')).toBe('Send');
      expect(b.getAttribute('aria-disabled')).toBe('true');
      expect(b.hasAttribute('disabled')).toBe(false);
      expect(b.getAttribute('data-testid')).toBe('send');
      b.focus();
      expect(t.window.document.activeElement).toBe(b);
      b.click();
      expect(onPress).toHaveBeenCalledTimes(1);
    } finally { t.cleanup(); }
  });
  it('QA-R21-2 web (real DOM): hard disabled and busy still render as before (native disabled); toggling softDisabled off removes aria-disabled', () => {
    const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {} }]);
    try {
      const b = () => t.buttons()[0]!;
      const state = () => [b().getAttribute('aria-disabled'), b().hasAttribute('disabled')];
      expect(state()).toEqual(['true', false]);
      t.draw([{ label: 'Send', disabled: true, onPress: () => {} }]);
      expect(state()).toEqual(['true', true]);
      t.draw([{ label: 'Send', busy: true, onPress: () => {} }]);
      expect([...state(), b().getAttribute('aria-busy')]).toEqual(['true', true, 'true']);
      t.draw([{ label: 'Send', softDisabled: true, onPress: () => {} }]);
      expect(state()).toEqual(['true', false]);
      t.draw([{ label: 'Send', onPress: () => {} }]);
      expect(state()).toEqual([null, false]);
    } finally { t.cleanup(); }
  });
});

/** Hydrates server HTML in a jsdom document with the same tree, the way a static export comes to life in a browser. */
function hydrated(list: Props[]) {
  const html = serverHtml(list);
  const t = webDom([]);
  const host = t.window.document.createElement('div');
  host.innerHTML = html;
  t.window.document.body.appendChild(host);
  let unmount = () => {};
  withWebKit(({ R, Button, TP }) => {
    const { hydrateRoot } = require('react-dom/client') as { hydrateRoot: (el: unknown, n: unknown, o?: unknown) => { unmount: () => void } };
    R.act(() => {
      const root = hydrateRoot(host, R.createElement(TP, { os: 'web' }, list.map((p, i) => R.createElement(Button, { key: i, ...p }))), {
        onRecoverableError: (e: unknown) => { throw e; },
      });
      unmount = () => R.act(() => root.unmount());
    });
  });
  return { host, cleanup: () => { unmount(); t.cleanup(); }, window: t.window };
}

const classes = (el: { className: string }) => el.className.split(/\s+/).filter(Boolean).sort();
/** react-native-web's atomic classes name their property (r-<prop>-<hash>); the cursor, touch and pointer-events
 *  classes are the only ones a hard-disabled Pressable and an active one differ by. */
const interaction = /^r-(cursor|touchAction|pointerEvents)-/;

describe('QA-R21 post: what the new element must keep', () => {
  // Contract (Dec 19): the soft button carries role="button", the same attribute react-native-web writes on every
  // Pressable-rendered kit button, so the soft and plain buttons read the same in the DOM (and PR 188's shared DOM model,
  // which compares the two, needs no special case for it).
  it('QA-R21 post server HTML: the soft button carries role="button" like every other kit button, a softDisabled link keeps role="link", a soft toggle keeps aria-pressed', () => {
    const [soft, link, toggle] = buttonsIn(serverHtml([
      { label: 'Send', softDisabled: true, onPress: () => {} },
      { label: 'Terms', role: 'link', softDisabled: true, onPress: () => {} },
      { label: 'Bold', softDisabled: true, selected: false, onPress: () => {} },
    ]));
    expect(soft!.getAttribute('role')).toBe('button');
    expect([link!.getAttribute('role'), link!.getAttribute('aria-disabled'), link!.hasAttribute('aria-pressed')]).toEqual(['link', 'true', false]);
    expect([toggle!.getAttribute('aria-pressed'), toggle!.getAttribute('aria-disabled')]).toEqual(['false', 'true']);
  });
  it('QA-R21 post server HTML: a softDisabled Button with a long, non-Latin or empty-looking label still names itself with the label', () => {
    const long = 'Send this message to everyone on the list right now please';
    const [a, b, c] = buttonsIn(serverHtml([
      { label: long, softDisabled: true, onPress: () => {} },
      { label: 'إرسال', softDisabled: true, onPress: () => {} },
      { label: 'Send message', text: 'Send', softDisabled: true, onPress: () => {} },
    ]));
    expect(a!.getAttribute('aria-label')).toBe(long);
    expect(b!.getAttribute('aria-label')).toBe('إرسال');
    expect(c!.getAttribute('aria-label')).toBe('Send message');
    expect(c!.textContent).toBe('Send');
  });
  it('QA-R21 post web (real DOM): the focus ring (an inline border colour) still shows on focus and clears on blur, like a plain button\'s', () => {
    const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {} }, { label: 'Plain', onPress: () => {} }]);
    try {
      const ring = (i: number) => {
        const b = () => t.buttons()[i]!;
        const rest = b().getAttribute('style');
        t.act(() => { b().focus(); });
        const focused = b().getAttribute('style');
        t.act(() => { b().blur(); });
        return [focused !== rest, b().getAttribute('style') === rest];
      };
      expect(ring(1)).toEqual([true, true]);
      expect(ring(0)).toEqual([true, true]);
    } finally { t.cleanup(); }
  });
  it('QA-R21 post hydration: server HTML of soft, hard, busy and plain Buttons hydrates with no mismatch, keeps each state, and the soft click works', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onPress = jest.fn();
    const list = [
      { label: 'Send', softDisabled: true, onPress },
      { label: 'Off', disabled: true, onPress: () => {} },
      { label: 'Wait', busy: true, onPress: () => {} },
      { label: 'Plain', onPress: () => {} },
    ];
    const before = buttonsIn(serverHtml(list)).map((b) => b.outerHTML);
    const t = hydrated(list);
    try {
      const after = Array.from(t.host.querySelectorAll('button'));
      expect(after.map((b) => [b.getAttribute('aria-disabled'), b.hasAttribute('disabled')])).toEqual([['true', false], ['true', true], ['true', true], [null, false]]);
      expect(after[0]!.outerHTML).toBe(before[0]);
      after[0]!.click();
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(errors.mock.calls.map((c) => String(c[0]))).toEqual([]);
    } finally { t.cleanup(); errors.mockRestore(); }
  });
  it('QA-R21 post web (real DOM): rendering soft buttons logs no React or style warnings', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const warns = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {} }, { label: 'Terms', role: 'link', softDisabled: true, onPress: () => {} }]);
    try {
      expect([...errors.mock.calls, ...warns.mock.calls].map((c) => String(c[0]))).toEqual([]);
    } finally { t.cleanup(); errors.mockRestore(); warns.mockRestore(); }
  });
  it('QA-R21 post web (real DOM): the soft button has the hard-disabled Pressable\'s classes, plus only the pointer cursor and touch action', () => {
    for (const extra of [{}, { variant: 'tinted' }, { variant: 'quiet' }, { variant: 'secondary', selected: true }, { icon: { sf: 'plus', md: 'add' } }]) {
      const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {}, ...extra }, { label: 'Send', disabled: true, onPress: () => {}, ...extra }]);
      try {
        const [soft, hard] = t.buttons();
        expect(classes(soft!).filter((k) => !interaction.test(k))).toEqual(classes(hard!).filter((k) => !interaction.test(k)));
        expect(classes(soft!).filter((k) => interaction.test(k)).map((k) => k.replace(/-[^-]+$/, ''))).toEqual(['r-cursor', 'r-touchAction']);
        expect(soft!.getAttribute('style')).toBe(hard!.getAttribute('style'));
        expect(soft!.innerHTML).toBe(hard!.innerHTML);
      } finally { t.cleanup(); }
    }
  });
  it('QA-R21 post web (real DOM): keyboard focus stays on the button when softDisabled turns off or on (soft and plain render different elements)', () => {
    const t = webDom([{ label: 'Send', softDisabled: true, onPress: () => {} }, { label: 'Other', onPress: () => {} }]);
    try {
      const doc = t.window.document;
      t.act(() => { t.buttons()[0]!.focus(); });
      expect(doc.activeElement).toBe(t.buttons()[0]);
      t.draw([{ label: 'Send', onPress: () => {} }, { label: 'Other', onPress: () => {} }]);
      expect([doc.activeElement === t.buttons()[0], t.buttons()[0]!.hasAttribute('aria-disabled')]).toEqual([true, false]);
      t.draw([{ label: 'Send', softDisabled: true, onPress: () => {} }, { label: 'Other', onPress: () => {} }]);
      expect([doc.activeElement === t.buttons()[0], t.buttons()[0]!.getAttribute('aria-disabled')]).toEqual([true, 'true']);
      // A button that did not have focus never takes it.
      t.act(() => { t.buttons()[1]!.focus(); });
      t.draw([{ label: 'Send', onPress: () => {} }, { label: 'Other', onPress: () => {} }]);
      expect(doc.activeElement).toBe(t.buttons()[1]);
      t.draw([{ label: 'Send', softDisabled: true, onPress: () => {} }, { label: 'Other', onPress: () => {} }]);
      expect(doc.activeElement).toBe(t.buttons()[1]);
    } finally { t.cleanup(); }
  });
  it('QA-R21 post plain renderer (no react-native-web): os web softDisabled keeps the Pressable, its accessibilityState and the tap', () => {
    const P = ThemeProvider as unknown as React.ComponentType<Props & { children?: React.ReactNode }>;
    const onPress = jest.fn();
    render(<P os="web"><Button label="Send" softDisabled onPress={onPress} testID="b" /></P>);
    const host = screen.UNSAFE_getAllByProps({ testID: 'b' }).find((n) => (n.props as Props).accessibilityRole !== undefined)!.props as Props;
    expect([host.accessibilityRole, host.accessibilityLabel]).toEqual(['button', 'Send']);
    expect(host.accessibilityState).toEqual({ disabled: true, selected: false, busy: false });
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
