// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R15 (filed by the decisions run, docs/runs/2026-12-15-qa-tdd-a11y-decisions.md): the a11y web tests model the DOM with
// react-native-web's createDOMProps on a div, but react-native-web renders a role=button Pressable as a native <button>,
// puts the native disabled attribute on it when it is disabled, and its Pressable sets the tab index itself. A div model
// cannot see a control lose focus or the click. Written first (red) by qa-tdd, 2026-12-16: the shared model in rnwDom.ts
// must agree with the real thing (the kit rendered through react-native-web and react-dom into a jsdom document) on the
// tag, the native disabled attribute, the tab index, the role and the aria-* attributes, and a hard-disabled Button must be
// a native disabled <button> while a softDisabled one is not. The platform comes from the ThemeProvider `os` prop.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Button, Chip, IconButton, ListRow, StepScale, ThemeProvider } from '..';
import { pressableElement, renderWeb, viewElement, type DomElement } from './rnwDom';

type Props = Record<string, unknown>;
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
const noop = () => {};
const ICON = { sf: 'star', md: 'star' };
const STEPS = [{ key: 'a', label: 'Low' }, { key: 'b', label: 'High' }];

/** The props a component handed its Pressable or View: the outermost element with this testID that carries a role. */
const outer = (testID: string): Props =>
  screen.UNSAFE_getAllByProps({ testID }).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;
/** A Pressable's props carry a press handler or a `disabled`; a View's do not. */
const isPressable = (p: Props): boolean => typeof p.onPress === 'function' || 'disabled' in p || typeof p.style === 'function';
const model = (p: Props): DomElement => (isPressable(p) ? pressableElement(p) : viewElement(p));

interface Seen { tag: string; disabled: boolean; tabindex: string | null; role: string | null; aria: Record<string, string> }
const fromModel = (m: DomElement): Seen => {
  const aria: Record<string, string> = {};
  for (const [k, v] of Object.entries(m.attrs)) if (k.startsWith('aria-') && v != null) aria[k] = String(v);
  return {
    tag: m.tag, disabled: m.attrs.disabled === true, tabindex: m.attrs.tabIndex == null ? null : String(m.attrs.tabIndex),
    role: m.attrs.role == null ? null : String(m.attrs.role), aria,
  };
};
type El = { tagName: string; hasAttribute: (k: string) => boolean; getAttribute: (k: string) => string | null; getAttributeNames: () => string[] };
const fromDom = (el: El): Seen => {
  const aria: Record<string, string> = {};
  for (const k of el.getAttributeNames()) if (k.startsWith('aria-')) aria[k] = el.getAttribute(k)!;
  return { tag: el.tagName.toLowerCase(), disabled: el.hasAttribute('disabled'), tabindex: el.getAttribute('tabindex'), role: el.getAttribute('role'), aria };
};

/** Each case: what to draw (with testID `x`), the same in both renderers. */
const CASES: [string, (k: Record<string, React.ComponentType<Props>>) => React.ReactElement][] = [
  ['a plain Button', (k) => <k.Button label="Send" onPress={noop} testID="x" />],
  ['a hard-disabled Button', (k) => <k.Button label="Send" disabled onPress={noop} testID="x" />],
  ['a busy Button', (k) => <k.Button label="Send" busy onPress={noop} testID="x" />],
  ['a selected toggle Button', (k) => <k.Button label="Bold" selected onPress={noop} testID="x" />],
  ['a disabled IconButton', (k) => <k.IconButton label="Share" text="Share" icon={ICON} disabled onPress={noop} testID="x" />],
  ['a set Chip', (k) => <k.Chip icon={ICON} label="Unread" set onPress={noop} testID="x" />],
  ['a pressable ListRow', (k) => <k.ListRow title="Wi-Fi" onPress={noop} testID="x" />],
  ['a live StepScale row', (k) => <k.StepScale label="Level" steps={STEPS} value="b" onChange={noop} testID="s" />],
  ['a read-only StepScale row', (k) => <k.StepScale label="Level" steps={STEPS} value="b" readOnly testID="s" />],
];
const KIT = { Button, Chip, IconButton, ListRow, StepScale } as unknown as Record<string, React.ComponentType<Props>>;
const idOf = (name: string) => (name.includes('StepScale') ? 's-row-b' : 'x');

describe('QA-R15 the shared DOM model agrees with what react-native-web really renders', () => {
  it.each(CASES)('QA-R15 web: %s: tag, native disabled, tab index, role and aria-* match the real DOM', (name, draw) => {
    render(<P os="web">{draw(KIT)}</P>);
    const modelled = fromModel(model(outer(idOf(name))));
    const t = renderWeb((kit) => draw(kit as unknown as Record<string, React.ComponentType<Props>>));
    try {
      expect(modelled).toEqual(fromDom(t.byTestId(idOf(name)) as unknown as El));
    } finally { t.cleanup(); }
  });
  it('QA-R15 web: a softDisabled Button: the model matches the real DOM on everything but aria-disabled, which only the DOM node gets (QA-R12)', () => {
    render(<P os="web"><Button label="Send" softDisabled onPress={noop} testID="x" /></P>);
    const { aria: modelAria, ...modelled } = fromModel(pressableElement(outer('x')));
    const t = renderWeb((kit) => <kit.Button label="Send" softDisabled onPress={noop} testID="x" />);
    try {
      const { aria: realAria, ...real } = fromDom(t.byTestId('x') as unknown as El);
      expect(modelled).toEqual(real);
      expect(realAria['aria-disabled']).toBe('true');
      expect(modelAria).not.toHaveProperty('aria-disabled');
    } finally { t.cleanup(); }
  });
});

describe('QA-R15 a hard-disabled Button is a native disabled button; a softDisabled one is not', () => {
  it('QA-R15 web (model): a hard-disabled Button is a <button> with the native disabled attribute, out of the Tab order', () => {
    render(<P os="web"><Button label="Send" disabled onPress={noop} testID="x" /></P>);
    const m = pressableElement(outer('x'));
    expect(m.tag).toBe('button');
    expect(m.attrs.disabled).toBe(true);
    expect(m.attrs['aria-disabled']).toBe(true);
    expect(String(m.attrs.tabIndex)).toBe('-1');
  });
  it('QA-R15 web (model): a softDisabled Button is a <button> with no native disabled attribute, still a Tab stop', () => {
    render(<P os="web"><Button label="Send" softDisabled onPress={noop} testID="x" /></P>);
    const m = pressableElement(outer('x'));
    expect(m.tag).toBe('button');
    expect(m.attrs).not.toHaveProperty('disabled');
    expect(String(m.attrs.tabIndex)).toBe('0');
  });
  // jsdom lets any element with a tabindex attribute take .focus(), even a disabled <button> (browsers do not: a disabled form
  // control is never focusable), so focus loss is read from the native disabled attribute and the -1 tab index here.
  it('QA-R15 web (real DOM): the hard-disabled <button> is out of the Tab order and takes no click; the softDisabled one takes both', () => {
    const hard = jest.fn();
    const soft = jest.fn();
    const t = renderWeb((kit) => (
      <>
        <kit.Button label="Off" disabled onPress={hard} testID="hard" />
        <kit.Button label="Send" softDisabled onPress={soft} testID="soft" />
      </>
    ));
    try {
      type B = { focus: () => void; click: () => void };
      const h = t.byTestId('hard') as unknown as B & El;
      const s = t.byTestId('soft') as unknown as B & El;
      expect([h.hasAttribute('disabled'), h.getAttribute('tabindex')]).toEqual([true, '-1']);
      h.click();
      expect(hard).not.toHaveBeenCalled();
      expect([s.hasAttribute('disabled'), s.getAttribute('tabindex')]).toEqual([false, '0']);
      s.focus();
      expect(t.document.activeElement).toBe(s);
      s.click();
      expect(soft).toHaveBeenCalledTimes(1);
    } finally { t.cleanup(); }
  });
});
