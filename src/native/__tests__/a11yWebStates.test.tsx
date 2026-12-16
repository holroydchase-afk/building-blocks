// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R8-1..QA-R8-7 (follow-up from the A11Y-P2 semantics run): react-native-web drops accessibilityState, so an open/closed,
// busy or selected state never reaches the DOM unless the aria-* prop is passed itself. Written first (red) by qa-tdd,
// 2026-12-15, in the A11Y-P2-2 pattern (a11yP2Semantics.test.tsx): the platform comes from the ThemeProvider `os` prop, and
// "what reaches the DOM" is proven two ways: the props a component hands its Pressable, and react-native-web's own
// createDOMProps run on those props. Conventions: web only; aria-busy only while busy (absent otherwise); phones unchanged.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { Accordion, Button, DatePicker, DemoBar, FAB, IconButton, Menu, Popover, Select, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <P os={os}>{children}</P>;
type Props = Record<string, unknown>;
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;
const PHONES = ['ios', 'android'] as const;
const noop = () => {};

/** The props a component handed to its Pressable: the outermost element with this testID that carries a role. */
const outer = (testID: string): Props =>
  screen.UNSAFE_getAllByProps({ testID }).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;

/** react-native-web's createDOMProps on these props: the attributes its View would put on the DOM element. */
function domOf(props: Props, element = 'div'): Record<string, unknown> {
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps(element, plain);
}

/** What react-native-web's Pressable hands its View: every prop, then `aria-disabled` set from `disabled` (it overwrites any
 *  aria-disabled passed in). Run through createDOMProps, this is the DOM a Pressable with these props gets. */
const pressableDom = (props: Props): Record<string, unknown> => domOf({ ...props, 'aria-disabled': props.disabled });

// ---------- QA-R8-1 Accordion header ----------
const ITEMS = [
  { key: 'a', title: 'First', children: <Text>Body of first</Text> },
  { key: 'b', title: 'Second', children: <Text>Body of second</Text> },
];
describe('QA-R8-1 Accordion header: aria-expanded on the web', () => {
  const acc = (os: OS) => render(<In os={os}><Accordion items={ITEMS} testID="a" /></In>);
  it('QA-R8-1 web: a header says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    acc('web');
    expect(outer('a-header-a')['aria-expanded']).toBe(false);
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(outer('a-header-a')['aria-expanded']).toBe(true);
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(true);
    expect(domOf(outer('a-header-b'))['aria-expanded']).toBe(false);
  });
  it.each(PHONES)('QA-R8-1 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    acc(os);
    expect(outer('a-header-a')).not.toHaveProperty('aria-expanded');
    expect(outer('a-header-a').accessibilityState).toEqual({ expanded: false });
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(outer('a-header-a').accessibilityState).toEqual({ expanded: true });
  });
});

// ---------- QA-R8-2 Menu trigger ----------
const MENU_ITEMS = [{ label: 'Rename', onPress: noop }, { label: 'Archive', onPress: noop, disabled: true }];
describe('QA-R8-2 Menu trigger: aria-expanded on the web', () => {
  const menu = (os: OS) => render(<In os={os}><Menu trigger={{ label: 'More actions' }} items={MENU_ITEMS} testID="menu" /></In>);
  it('QA-R8-2 web: the trigger says aria-expanded false while closed and true once open, next to aria-haspopup, and both reach the DOM', () => {
    menu('web');
    expect(outer('menu')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('menu'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('menu'));
    expect(outer('menu')['aria-expanded']).toBe(true);
    const dom = pressableDom(outer('menu'));
    expect(dom['aria-expanded']).toBe(true);
    expect(dom['aria-haspopup']).toBe('menu');
  });
  it.each(PHONES)('QA-R8-2 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    menu(os);
    expect(outer('menu')).not.toHaveProperty('aria-expanded');
    expect(outer('menu').accessibilityState).toEqual({ expanded: false, disabled: false });
    fireEvent.press(screen.getByTestId('menu'));
    expect(outer('menu').accessibilityState).toEqual({ expanded: true, disabled: false });
  });
});

// ---------- QA-R8-3 Select trigger ----------
const OPTIONS = [{ value: 'red', label: 'Red' }, { value: 'green', label: 'Green' }, { value: 'blue', label: 'Blue', disabled: true }];
describe('QA-R8-3 Select trigger: aria-expanded on the web', () => {
  const sel = (os: OS) => render(<In os={os}><Select label="Colour" value="green" options={OPTIONS} onChange={noop} testID="sel" /></In>);
  it('QA-R8-3 web: the combobox trigger says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    sel('web');
    expect(outer('sel')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('sel'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('sel'));
    expect(outer('sel')['aria-expanded']).toBe(true);
    const dom = pressableDom(outer('sel'));
    expect(dom['aria-expanded']).toBe(true);
    expect(dom.role).toBe('combobox');
  });
  it.each(PHONES)('QA-R8-3 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    sel(os);
    expect(outer('sel')).not.toHaveProperty('aria-expanded');
    expect(outer('sel').accessibilityState).toEqual({ expanded: false, disabled: false });
    fireEvent.press(screen.getByTestId('sel'));
    expect(outer('sel').accessibilityState).toEqual({ expanded: true, disabled: false });
  });
});

// ---------- QA-R8-4 Popover trigger ----------
describe('QA-R8-4 Popover trigger: aria-expanded on the web', () => {
  const pop = (os: OS) => render(<In os={os}><Popover trigger={{ label: 'Details' }} title="About this" testID="pop"><Text>Body</Text></Popover></In>);
  it('QA-R8-4 web: the trigger says aria-expanded false while closed and true once open, next to aria-haspopup, and both reach the DOM', () => {
    pop('web');
    expect(outer('pop')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('pop'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('pop'));
    expect(outer('pop')['aria-expanded']).toBe(true);
    const dom = pressableDom(outer('pop'));
    expect(dom['aria-expanded']).toBe(true);
    expect(dom['aria-haspopup']).toBe('dialog');
  });
  it.each(PHONES)('QA-R8-4 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    pop(os);
    expect(outer('pop')).not.toHaveProperty('aria-expanded');
    expect(outer('pop').accessibilityState).toEqual({ expanded: false, disabled: false });
    fireEvent.press(screen.getByTestId('pop'));
    expect(outer('pop').accessibilityState).toEqual({ expanded: true, disabled: false });
  });
});

// ---------- QA-R8-5 DatePicker trigger ----------
const NOW = new Date(2026, 2, 3, 9, 30);
describe('QA-R8-5 DatePicker trigger: aria-expanded on the web', () => {
  const dp = (os: OS) => render(<In os={os}><DatePicker label="Due date" value={null} onChange={noop} now={NOW} testID="d" /></In>);
  it('QA-R8-5 web: the trigger says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    dp('web');
    expect(outer('d')['aria-expanded']).toBe(false);
    expect(pressableDom(outer('d'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('d'));
    expect(outer('d')['aria-expanded']).toBe(true);
    expect(pressableDom(outer('d'))['aria-expanded']).toBe(true);
  });
  it.each(PHONES)('QA-R8-5 %s: unchanged, expanded stays in accessibilityState and no aria-expanded is added', (os) => {
    dp(os);
    expect(outer('d')).not.toHaveProperty('aria-expanded');
    expect(outer('d').accessibilityState).toEqual({ expanded: false, disabled: false });
  });
});

// ---------- QA-R8-7 Button, IconButton and FAB busy; Button selected ----------
const ICON = { sf: 'plus', md: 'add' };
type Busy = (os: OS, busy: boolean) => void;
const BUSY: Array<[string, Busy, Props]> = [
  ['Button', (os, busy) => { render(<In os={os}><Button label="Save" onPress={noop} busy={busy} testID="x" /></In>); }, { disabled: false, selected: false }],
  ['IconButton', (os, busy) => { render(<In os={os}><IconButton label="Share" text="Share" icon={ICON} onPress={noop} busy={busy} testID="x" /></In>); }, { disabled: false }],
  ['FAB', (os, busy) => { render(<In os={os}><FAB label="Add" icon={ICON} onPress={noop} busy={busy} testID="x" /></In>); }, { disabled: false }],
];
describe.each(BUSY)('QA-R8-7 %s busy: aria-busy on the web', (_name, draw, phoneState) => {
  it('QA-R8-7 web: a busy one says aria-busy true, and it reaches the DOM', () => {
    draw('web', true);
    expect(outer('x')['aria-busy']).toBe(true);
    expect(pressableDom(outer('x'))['aria-busy']).toBe(true);
  });
  it('QA-R8-7 web: one that is not busy has no aria-busy at all', () => {
    draw('web', false);
    expect(outer('x')).not.toHaveProperty('aria-busy');
    expect(pressableDom(outer('x'))).not.toHaveProperty('aria-busy');
  });
  it.each(PHONES)('QA-R8-7 %s: unchanged, busy stays in accessibilityState and no aria-busy is added', (os) => {
    draw(os, true);
    expect(outer('x')).not.toHaveProperty('aria-busy');
    expect(outer('x').accessibilityState).toEqual({ ...phoneState, busy: true });
  });
});

describe('QA-R8-7 Button selected: aria-pressed on the web', () => {
  const btn = (os: OS, selected?: boolean) => render(<In os={os}><Button label="Grid" onPress={noop} selected={selected} testID="b" /></In>);
  it.each([true, false])('QA-R8-7 web: a Button given selected=%s says aria-pressed with that value, and it reaches the DOM', (selected) => {
    btn('web', selected);
    expect(outer('b')['aria-pressed']).toBe(selected);
    const dom = pressableDom(outer('b'));
    expect(dom['aria-pressed']).toBe(selected);
    expect(dom.role).toBe('button');
  });
  it('QA-R8-7 web: a Button with no selected prop is a plain button, with no aria-pressed', () => {
    btn('web');
    expect(outer('b')).not.toHaveProperty('aria-pressed');
    expect(pressableDom(outer('b'))).not.toHaveProperty('aria-pressed');
  });
  it.each(PHONES)('QA-R8-7 %s: unchanged, selected stays in accessibilityState and no aria-pressed is added', (os) => {
    btn(os, true);
    expect(outer('b')).not.toHaveProperty('aria-pressed');
    expect(outer('b').accessibilityState).toEqual({ disabled: false, selected: true, busy: false });
  });
});

// ---------- post-build (qa:post): closing, starting open, controlled, custom triggers, flips, and the parts that did not reproduce ----------
describe('QA-R8 post: aria-expanded goes back to false when the layer closes (web)', () => {
  it('QA-R8-1 web: with defaultOpen the header starts at true, and opening another (single mode) sets the first back to false', () => {
    render(<In os="web"><Accordion items={ITEMS} defaultOpen={['a']} testID="a" /></In>);
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(true);
    fireEvent.press(screen.getByTestId('a-header-b'));
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(false);
    expect(domOf(outer('a-header-b'))['aria-expanded']).toBe(true);
  });
  it('QA-R8-1 web: with multiple, two headers can both say true, and pressing an open one sets it back to false', () => {
    render(<In os="web"><Accordion items={ITEMS} multiple testID="a" /></In>);
    fireEvent.press(screen.getByTestId('a-header-a'));
    fireEvent.press(screen.getByTestId('a-header-b'));
    expect([domOf(outer('a-header-a'))['aria-expanded'], domOf(outer('a-header-b'))['aria-expanded']]).toEqual([true, true]);
    fireEvent.press(screen.getByTestId('a-header-a'));
    expect(domOf(outer('a-header-a'))['aria-expanded']).toBe(false);
  });
  it('QA-R8-2 web: choosing an item closes the menu and the trigger says false again', () => {
    render(<In os="web"><Menu trigger={{ label: 'More actions' }} items={MENU_ITEMS} testID="menu" /></In>);
    fireEvent.press(screen.getByTestId('menu'));
    fireEvent.press(screen.getByTestId('menu-item-0'));
    expect(pressableDom(outer('menu'))['aria-expanded']).toBe(false);
  });
  it('QA-R8-2 web: Close closes the menu and the trigger says false again', () => {
    render(<In os="web"><Menu trigger={{ label: 'More actions' }} items={MENU_ITEMS} testID="menu" /></In>);
    fireEvent.press(screen.getByTestId('menu'));
    fireEvent.press(screen.getByLabelText('Close'));
    expect(pressableDom(outer('menu'))['aria-expanded']).toBe(false);
  });
  it('QA-R8-2 web: a controlled menu says what `open` says, and a function trigger gets aria-expanded too', () => {
    const t = render(<In os="web"><Menu trigger={(o) => <Text>{o ? 'Hide' : 'Show'}</Text>} label="Row actions" items={MENU_ITEMS} open={false} onOpenChange={noop} testID="menu" /></In>);
    expect(pressableDom(outer('menu'))['aria-expanded']).toBe(false);
    t.rerender(<In os="web"><Menu trigger={(o) => <Text>{o ? 'Hide' : 'Show'}</Text>} label="Row actions" items={MENU_ITEMS} open onOpenChange={noop} testID="menu" /></In>);
    expect(pressableDom(outer('menu'))['aria-expanded']).toBe(true);
  });
  it('QA-R8-2 web: a disabled menu trigger says aria-disabled and aria-expanded false, and pressing it does not open it', () => {
    render(<In os="web"><Menu trigger={{ label: 'More actions' }} items={MENU_ITEMS} disabled testID="menu" /></In>);
    fireEvent.press(screen.getByTestId('menu'));
    const dom = pressableDom(outer('menu'));
    expect(dom['aria-disabled']).toBe(true);
    expect(dom['aria-expanded']).toBe(false);
  });
  it('QA-R8-3 web: picking an option closes the list and the trigger says false again', () => {
    render(<In os="web"><Select label="Colour" value="green" options={OPTIONS} onChange={noop} testID="sel" /></In>);
    fireEvent.press(screen.getByTestId('sel'));
    fireEvent.press(screen.getByTestId('sel-option-red'));
    expect(pressableDom(outer('sel'))['aria-expanded']).toBe(false);
  });
  it('QA-R8-4 web: Close closes the popover and the trigger says false again; a function trigger gets aria-expanded too', () => {
    render(<In os="web"><Popover trigger={(o) => <Text>{o ? 'Hide' : 'Show'}</Text>} label="Help" testID="pop"><Text>Body</Text></Popover></In>);
    expect(pressableDom(outer('pop'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('pop'));
    expect(pressableDom(outer('pop'))['aria-expanded']).toBe(true);
    fireEvent.press(screen.getByLabelText('Close'));
    expect(pressableDom(outer('pop'))['aria-expanded']).toBe(false);
  });
  it('QA-R8-5 web: a disabled DatePicker trigger says aria-disabled and aria-expanded false, and pressing it does not open it', () => {
    render(<In os="web"><DatePicker label="Due date" value={null} onChange={noop} now={NOW} disabled testID="d" /></In>);
    fireEvent.press(screen.getByTestId('d'));
    const dom = pressableDom(outer('d'));
    expect(dom['aria-disabled']).toBe(true);
    expect(dom['aria-expanded']).toBe(false);
  });
});

describe('QA-R8 post: the parts that did not reproduce (evidence, web)', () => {
  it('QA-R8-2 web: menu items are menuitems; a disabled item reaches the DOM as aria-disabled and an enabled one has none', () => {
    render(<In os="web"><Menu trigger={{ label: 'More actions' }} items={MENU_ITEMS} testID="menu" /></In>);
    fireEvent.press(screen.getByTestId('menu'));
    const on = pressableDom(outer('menu-item-0'));
    const off = pressableDom(outer('menu-item-1'));
    expect([on.role, off.role]).toEqual(['menuitem', 'menuitem']);
    expect(on['aria-disabled']).toBeUndefined();
    expect(off['aria-disabled']).toBe(true);
  });
  it('QA-R8-3 web: options are role option; only the chosen one says aria-selected true, and a disabled one says aria-disabled', () => {
    render(<In os="web"><Select label="Colour" value="green" options={OPTIONS} onChange={noop} testID="sel" /></In>);
    fireEvent.press(screen.getByTestId('sel'));
    const dom = (v: string) => pressableDom(outer(`sel-option-${v}`));
    expect(['red', 'green', 'blue'].map((v) => [dom(v).role, dom(v)['aria-selected']])).toEqual([['option', false], ['option', true], ['option', false]]);
    expect(dom('blue')['aria-disabled']).toBe(true);
    expect(dom('red')['aria-disabled']).toBeUndefined();
  });
  it('QA-R8-6 web: the DemoBar Details toggle already says aria-expanded (false, then true) and aria-controls, and both reach the DOM', () => {
    render(<In os="web"><DemoBar note="Sample data"><Text>Reset</Text></DemoBar></In>);
    const toggle = () => screen.UNSAFE_getAllByProps({ 'aria-label': 'Demo details' }).find((n) => roleOf(n.props as Props) === 'button')!.props as Props;
    expect(pressableDom(toggle())['aria-expanded']).toBe(false);
    expect(String(pressableDom(toggle())['aria-controls'])).toMatch(/-details$/);
    fireEvent.press(screen.UNSAFE_getAllByProps({ 'aria-label': 'Demo details' })[0]!);
    expect(pressableDom(toggle())['aria-expanded']).toBe(true);
  });
});

describe('QA-R8-7 post: busy and selected edges (web)', () => {
  it.each(['Button', 'IconButton', 'FAB'] as const)('QA-R8-7 web: %s that stops being busy drops aria-busy (no stale attribute)', (name) => {
    const ui = (busy: boolean) => (
      <In os="web">
        {name === 'Button' ? <Button label="Save" onPress={noop} busy={busy} testID="x" />
          : name === 'IconButton' ? <IconButton label="Share" text="Share" icon={ICON} onPress={noop} busy={busy} testID="x" />
          : <FAB label="Add" icon={ICON} onPress={noop} busy={busy} testID="x" />}
      </In>
    );
    const t = render(ui(true));
    expect(pressableDom(outer('x'))['aria-busy']).toBe(true);
    t.rerender(ui(false));
    expect(pressableDom(outer('x'))).not.toHaveProperty('aria-busy');
    expect(pressableDom(outer('x'))['aria-disabled']).toBeUndefined();
  });
  it.each(['Button', 'IconButton', 'FAB'] as const)('QA-R8-7 web: a busy %s is also aria-disabled and out of the tab order, and a press does nothing', (name) => {
    const onPress = jest.fn();
    render(
      <In os="web">
        {name === 'Button' ? <Button label="Save" onPress={onPress} busy testID="x" />
          : name === 'IconButton' ? <IconButton label="Share" text="Share" icon={ICON} onPress={onPress} busy testID="x" />
          : <FAB label="Add" icon={ICON} onPress={onPress} busy testID="x" />}
      </In>,
    );
    expect(pressableDom(outer('x'))['aria-disabled']).toBe(true);
    fireEvent.press(screen.getByTestId('x'));
    expect(onPress).not.toHaveBeenCalled();
  });
  it('QA-R8-7 web: a disabled FAB that is not busy says aria-disabled and no aria-busy', () => {
    render(<In os="web"><FAB label="Add" icon={ICON} onPress={noop} disabled testID="x" /></In>);
    const dom = pressableDom(outer('x'));
    expect(dom['aria-disabled']).toBe(true);
    expect(dom).not.toHaveProperty('aria-busy');
  });
  it('QA-R8-7 web: a Button with role link and selected gets no aria-pressed (not allowed on a link)', () => {
    render(<In os="web"><Button label="Docs" role="link" onPress={noop} selected testID="b" /></In>);
    expect(outer('b')).not.toHaveProperty('aria-pressed');
    expect(pressableDom(outer('b')).role).toBe('link');
  });
  it('QA-R8-7 web: a selected Button that is busy says both aria-pressed and aria-busy', () => {
    render(<In os="web"><Button label="Grid" onPress={noop} selected busy testID="b" /></In>);
    const dom = pressableDom(outer('b'));
    expect([dom['aria-pressed'], dom['aria-busy']]).toEqual([true, true]);
  });
  it('QA-R8-7 web: toggling selected flips aria-pressed', () => {
    const t = render(<In os="web"><Button label="Grid" onPress={noop} selected={false} testID="b" /></In>);
    expect(pressableDom(outer('b'))['aria-pressed']).toBe(false);
    t.rerender(<In os="web"><Button label="Grid" onPress={noop} selected testID="b" /></In>);
    expect(pressableDom(outer('b'))['aria-pressed']).toBe(true);
  });
  it.each(PHONES)('QA-R8-7 %s: a Button with no selected keeps selected false in accessibilityState and gets no aria-* state', (os) => {
    render(<In os={os}><Button label="Save" onPress={noop} testID="b" /></In>);
    const p = outer('b');
    expect(p.accessibilityState).toEqual({ disabled: false, selected: false, busy: false });
    for (const k of ['aria-pressed', 'aria-busy', 'aria-expanded']) expect(p).not.toHaveProperty(k);
  });
});
