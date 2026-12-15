// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-1..A11Y-P2-6 (docs/product/A11Y-CODE-FOLLOWUPS.md, P2): role and state semantics that never reached a screen reader.
// Written first (red) by qa-tdd, 2026-12-15. Platform comes from the ThemeProvider `os` prop. The jest renderer is React Native's,
// not react-native-web's, so "what reaches the DOM" is proven two ways: the props a component hands its Pressable or View, and
// react-native-web's own createDOMProps run on those props (the function its View uses to build the DOM attributes).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { BottomSheet, StatusAction, Stepper, StepScale, StickySectionList, SwipeableRow, Switch, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <P os={os}>{children}</P>;
const noop = () => {};
type Props = Record<string, unknown>;
/** The role a screen reader is given: the ARIA `role` prop wins over accessibilityRole, as in react-native and react-native-web. */
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;

let say: jest.SpyInstance;
beforeEach(() => { say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); });
afterEach(() => { say.mockRestore(); });

// ---------- A11Y-P2-1 BottomSheet ----------
describe('A11Y-P2-1 BottomSheet is a named dialog', () => {
  const sheet = (os: OS) => render(<In os={os}><BottomSheet testID="sheet" label="Sort options" onClose={noop}><Text>Body</Text></BottomSheet></In>);
  it.each(['web', 'ios', 'android'] as const)('A11Y-P2-1 %s: the sheet container has role dialog, is modal and is named by label', (os) => {
    sheet(os);
    const el = screen.getByTestId('sheet');
    expect(roleOf(el.props)).toBe('dialog');
    expect(el.props.accessibilityLabel).toBe('Sort options');
    expect(el.props['aria-modal']).toBe(true);
    expect(el.props.accessibilityViewIsModal).toBe(true);
  });
  it('A11Y-P2-1 web: the dialog role and its name reach the DOM (react-native-web createDOMProps)', () => {
    sheet('web');
    const dom = domOf(screen.getByTestId('sheet').props);
    expect(dom.role).toBe('dialog');
    expect(dom['aria-label']).toBe('Sort options');
    expect(dom['aria-modal']).toBe(true);
  });
  it('A11Y-P2-1 iPhone: VoiceOver never reads a container label, so the sheet name is announced once when it opens', () => {
    const t = sheet('ios');
    t.rerender(<In os="ios"><BottomSheet testID="sheet" label="Sort options" onClose={noop}><Text>Body</Text></BottomSheet></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledWith('Sort options');
  });
  it('A11Y-P2-1 web and Android: no extra announcement (the web dialog is named; Android is left as it was)', () => {
    sheet('web');
    sheet('android');
    act(() => {});
    expect(say).not.toHaveBeenCalled();
  });
});

// ---------- A11Y-P2-2 expanded and busy on the web ----------
/** The props a component handed to its Pressable: the outermost element carrying the testID and a role (above it sits the
 *  component itself; below it the host View only gets what react-native's own Pressable passes down, which is not what
 *  react-native-web's Pressable passes down). */
const outer = (testID: string): Props =>
  screen.UNSAFE_getAllByProps({ testID }).find((n) => roleOf(n.props as Props) !== undefined)!.props as Props;
describe('A11Y-P2-2 SwipeableRow More: aria-expanded on the web', () => {
  const row = (os: OS) => render(<In os={os}><SwipeableRow actions={[{ label: 'Archive', onPress: noop }]} showMore testID="sw"><Text>Row</Text></SwipeableRow></In>);
  it('A11Y-P2-2 web: More says aria-expanded false while closed and true once open, and both reach the DOM', () => {
    row('web');
    expect(outer('sw-more')['aria-expanded']).toBe(false);
    expect(domOf(outer('sw-more'))['aria-expanded']).toBe(false);
    fireEvent.press(screen.getByTestId('sw-more'));
    expect(outer('sw-more')['aria-expanded']).toBe(true);
    expect(domOf(outer('sw-more'))['aria-expanded']).toBe(true);
  });
  it.each(['ios', 'android'] as const)('A11Y-P2-2 %s: unchanged, the expanded state stays in accessibilityState and no aria-expanded is added', (os) => {
    row(os);
    expect(outer('sw-more')).not.toHaveProperty('aria-expanded');
    expect(outer('sw-more').accessibilityState).toEqual({ expanded: false });
    fireEvent.press(screen.getByTestId('sw-more'));
    expect(outer('sw-more').accessibilityState).toEqual({ expanded: true });
  });
});

describe('A11Y-P2-2 StatusAction busy: aria-busy on the web', () => {
  const act1 = (os: OS, busy: boolean) =>
    render(<In os={os}><StatusAction label="Send" tone="neutral" onPress={noop} busy={busy} testID="sa" /></In>);
  it('A11Y-P2-2 web: a busy StatusAction says aria-busy true, and it reaches the DOM', () => {
    act1('web', true);
    expect(outer('sa')['aria-busy']).toBe(true);
    expect(domOf(outer('sa'))['aria-busy']).toBe(true);
  });
  it('A11Y-P2-2 web: a StatusAction that is not busy does not say busy', () => {
    act1('web', false);
    expect(outer('sa')['aria-busy']).not.toBe(true);
    expect(domOf(outer('sa'))['aria-busy']).not.toBe(true);
  });
  it.each(['ios', 'android'] as const)('A11Y-P2-2 %s: unchanged, busy stays in accessibilityState and no aria-busy is added', (os) => {
    act1(os, true);
    expect(outer('sa')).not.toHaveProperty('aria-busy');
    expect(outer('sa').accessibilityState).toEqual({ disabled: false, busy: true });
  });
});

describe('A11Y-P2-2 Switch busy: aria-busy on the web', () => {
  const sw = (os: OS, busy: boolean) => render(<In os={os}><Switch label="Alerts" value onValueChange={noop} busy={busy} testID="sx" /></In>);
  it('A11Y-P2-2 web: a busy Switch says aria-busy true next to aria-checked, and both reach the DOM', () => {
    sw('web', true);
    expect(outer('sx')['aria-busy']).toBe(true);
    const dom = domOf(outer('sx'));
    expect(dom['aria-busy']).toBe(true);
    expect(dom['aria-checked']).toBe(true);
    expect(dom.role).toBe('switch');
  });
  it('A11Y-P2-2 web: a Switch that is not busy does not say busy', () => {
    sw('web', false);
    expect(outer('sx')['aria-busy']).not.toBe(true);
    expect(domOf(outer('sx'))['aria-busy']).not.toBe(true);
  });
  it.each(['ios', 'android'] as const)('A11Y-P2-2 %s: unchanged, busy stays in accessibilityState and no aria-busy is added', (os) => {
    sw(os, true);
    expect(outer('sx')).not.toHaveProperty('aria-busy');
    expect(outer('sx').accessibilityState).toEqual({ checked: true, busy: true });
  });
});

// ---------- A11Y-P2-3 StepScale readOnly ----------
// OPEN, not fixed: the PP-3.5 contract in stepScale.test.tsx ("rows are not pressable, not radios or buttons", and the selected row
// says selected) is the opposite of this ticket, so the two cannot both pass. These tests are it.failing until Chase picks one: when
// the read-only rows become checked radios, they start passing and jest reports them, and PP-3.5 must be changed in the same PR.
describe('A11Y-P2-3 StepScale readOnly: radio semantics with a checked state, still not a control', () => {
  const STEPS = [{ key: 'a', label: 'Low' }, { key: 'b', label: 'Medium' }, { key: 'c', label: 'High' }];
  const ro = (os: OS) => render(<In os={os}><StepScale label="Impact" steps={STEPS} value="b" readOnly testID="s" /></In>);
  it.failing.each(['web', 'ios', 'android'] as const)('A11Y-P2-3 %s: every read-only row is a radio and only the selected one is checked', (os) => {
    ro(os);
    for (const k of ['a', 'b', 'c']) {
      const p = screen.getByTestId(`s-row-${k}`).props as Props;
      expect(roleOf(p)).toBe('radio');
      expect((p.accessibilityState as Props | undefined)?.checked ?? p['aria-checked']).toBe(k === 'b');
    }
  });
  it.failing('A11Y-P2-3 web: the read-only rows reach the DOM as role radio with aria-checked, and are not Tab stops', () => {
    ro('web');
    for (const k of ['a', 'b', 'c']) {
      const dom = domOf(screen.getByTestId(`s-row-${k}`).props);
      expect(dom.role).toBe('radio');
      expect(dom['aria-checked']).toBe(k === 'b');
      expect(String(dom.tabIndex ?? '-1')).toBe('-1');
    }
  });
});

// ---------- shared: what a role=list owns ----------
type N = { parent: N | null; props: Props; type: unknown; findAll: (f: (n: N) => boolean) => N[] };
const SKIP = new Set(['none', 'presentation']);
/** The nearest host ancestor (below `stop`, or `stop` itself) that carries a role a screen reader sees. Components above a host
 *  element repeat its props, so only host elements (string types) count. */
const roledParent = (n: N, stop: N): N | null => {
  for (let p = n.parent; p; p = p.parent) {
    if (p === stop) return p;
    const r = roleOf(p.props);
    if (typeof p.type === 'string' && r !== undefined && !SKIP.has(String(r))) return p;
  }
  return null;
};
/** Every element under `list` whose nearest roled ancestor is the list itself, with its role: these are what the list owns. */
const ownedRoles = (list: N): string[] =>
  list.findAll((n) => typeof n.type === 'string' && n !== list)
    .filter((n) => { const r = roleOf(n.props); return r !== undefined && !SKIP.has(String(r)) && roledParent(n, list) === list; })
    .map((n) => String(roleOf(n.props)));
/** True when `n` sits inside an element with role listitem that is itself owned by `list`. */
const inListItem = (n: N, list: N): boolean => {
  for (let p: N | null = n; p && p !== list; p = roledParent(p, list)) if (roleOf(p.props) === 'listitem' && roledParent(p, list) === list) return true;
  return false;
};

// ---------- A11Y-P2-4 Stepper with onStepPress ----------
describe('A11Y-P2-4 Stepper with onStepPress: the list owns only list items (web)', () => {
  const STEPS = ['Account', 'Profile', 'Review', 'Done'];
  const st = (os: OS, onStepPress?: (i: number) => void) => render(<In os={os}><Stepper steps={STEPS} current={2} onStepPress={onStepPress} testID="st" /></In>);
  it('A11Y-P2-4 web: every element the list owns is a listitem, and each finished-step button sits inside one', () => {
    st('web', noop);
    const list = screen.getByTestId('st') as unknown as N;
    expect(roleOf(list.props)).toBe('list');
    const owned = ownedRoles(list);
    expect(owned).toHaveLength(STEPS.length);
    expect(owned.filter((r) => r !== 'listitem')).toEqual([]);
    for (const i of [0, 1]) {
      const b = screen.getByTestId(`st-step-${i}`) as unknown as N;
      expect(roleOf(b.props)).toBe('button');
      expect(inListItem(b, list)).toBe(true);
    }
  });
  it('A11Y-P2-4 web: the finished-step buttons still press with their index and keep their names', () => {
    const onStepPress = jest.fn();
    st('web', onStepPress);
    fireEvent.press(screen.getByTestId('st-step-1'));
    expect(onStepPress).toHaveBeenCalledWith(1);
    expect(screen.getByTestId('st-step-0').props.accessibilityLabel).toBe('Step 1 of 4, Account, complete');
  });
});

// ---------- A11Y-P2-5 StickySectionList ----------
describe('A11Y-P2-5 StickySectionList: the list owns only list items (web)', () => {
  interface Row { id: string; name: string }
  const SECTIONS = [
    { key: 'a', title: 'Today', data: [{ id: '1', name: 'one' }, { id: '2', name: 'two' }] },
    { key: 'c', title: 'Earlier', data: [{ id: '3', name: 'three' }] },
  ];
  const ssl = (os: OS) => render(
    <In os={os}>
      <StickySectionList<Row> sections={SECTIONS} keyExtractor={(r) => r.id} testID="l"
        renderItem={({ item }) => <Text testID={`row-${item.id}`}>{item.name}</Text>} />
    </In>,
  );
  it('A11Y-P2-5 web: every element the list owns is a listitem, and every row and section header sits inside one', () => {
    ssl('web');
    const list = screen.getByTestId('l') as unknown as N;
    expect(roleOf(list.props)).toBe('list');
    expect(ownedRoles(list).filter((r) => r !== 'listitem')).toEqual([]);
    for (const id of ['1', '2', '3']) expect(inListItem(screen.getByTestId(`row-${id}`) as unknown as N, list)).toBe(true);
    for (const h of screen.getAllByRole('header')) expect(inListItem(h as unknown as N, list)).toBe(true);
  });
});

/** react-native-web's createDOMProps on these props: the attributes its View would put on the DOM element. */
function domOf(props: Props, element = 'div'): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps(element, plain);
}
void fireEvent;
