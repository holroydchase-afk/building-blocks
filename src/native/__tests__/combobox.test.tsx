// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CF-13 to CF-22, CF-25 (manual stub), CF-26 (sheet half), CF-23/CF-24/CF-27 (Combobox part). SPEC-COMPOUND-FIELDS. Written first (red) by qa-tdd, 2026-12-03.
//
// ===== CONTRACT for the engineer (src/native/components/Combobox.tsx, exported from index.ts with ComboboxProps and ComboboxOption) =====
// Spec props: { label, value, options: { value, label, detail?, disabled? }[], onChange, placeholder?, emptyText? = 'No results',
//   resultsLabel? = (n) => `${n} results`, closeLabel? = 'Close', error?, testID? }; also exports COMBOBOX_MAX_ROWS = 100 from the component file.
// ASSUMED (spec silent), id = testID (default 'combobox'):
//   The field is `${id}`: a TextInput, accessibilityRole 'combobox', accessibilityState.expanded, accessibilityLabel = `label`, value = the typed
//   query while editing, else the chosen option's label (or ''). Visible label Txt above, error as alert + aria-invalid like Field.
//   Web / wide window (useAnchored): the anchored list is `${id}-list` (inside AnchoredLayer). Typing (changeText), ArrowDown or ArrowUp on the
//   field opens it; merely focusing does NOT. Keys are onKeyDown on the field (event.key, preventDefault). Focus never moves to a row: the
//   field exposes the active row as `aria-activedescendant` = that row's nativeID. Active starts at the first enabled row when opened.
//   ArrowDown/ArrowUp move (skip disabled), Enter picks the active row, Escape closes (query kept), Escape again restores the chosen label.
//   Rows: `${id}-option-${value}`, nativeID the same, web role 'option' with aria-selected; phones accessibilityRole 'radio' (as Select),
//   accessibilityState { selected, disabled }, minHeight >= theme.minTarget. A disabled row stays readable (opacity 1) and does nothing.
//   Count: one polite live region `${id}-count` (accessibilityLiveRegion 'polite') whose text is resultsLabel(n), or emptyText when 0 matches.
//   Its text only changes when the count changes.
//   Phones (os ios/android and narrow window): pressing the field opens a BottomSheet `${id}-sheet` (label = label) that holds a visible Close
//   button (closeLabel), a search input `${id}-search` (label 'Search'... free) and the rows; typing goes into `${id}-search` (changeText).
//   Choosing a row calls onChange once and closes. Rows beyond COMBOBOX_MAX_ROWS are not drawn.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import React, { useState } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { Combobox, ThemeProvider } from '..';
import * as anchor from '../components/_internal/anchor';
import { COMBOBOX_MAX_ROWS } from '../components/Combobox';
import { buildTheme } from '../theme';
import { eachTheme, expectScalable } from './modes';

type A = Record<string, unknown>;
const CB = Combobox as unknown as React.ComponentType<A>;
const P = ThemeProvider as unknown as React.ComponentType<A & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const root = (p: string) => path.resolve(__dirname, '../../../', p);
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });
const OPTIONS = [
  { value: 'red', label: 'Red', detail: 'Warm' },
  { value: 'green', label: 'Green' },
  { value: 'gold', label: 'Gold', disabled: true },
  { value: 'blue', label: 'Blue' },
];
const th = buildTheme({ theme: 'paper', dark: false, highContrast: false });

function Host({ initial = '', options = OPTIONS, onChange, ...rest }: { initial?: string; options?: A[]; onChange?: (v: string) => void } & A) {
  const [v, setV] = useState(initial);
  return <CB label="Colour" value={v} options={options} onChange={(x: string) => { onChange?.(x); setV(x); }} testID="cb" {...rest} />;
}
const phone = (p: A = {}) => render(<P theme="paper" os="ios"><Host {...p} /></P>);
const web = (p: A = {}) => render(<P theme="paper" os="web"><Host {...p} /></P>);
const field = () => screen.getByTestId('cb');
const rowIds = () => screen.queryAllByTestId(/^cb-option-[^-]+$/).map((n) => String(n.props.testID).replace('cb-option-', ''));
const textOf = (n: { findAll: (f: (x: { type: unknown }) => boolean) => Array<{ children: unknown[] }> }) =>
  n.findAll((x) => x.type === 'Text').map((t) => t.children.join('')).join('');
const count = () => textOf(screen.getByTestId('cb-count') as never);
const typeWeb = (q: string) => act(() => { fireEvent.changeText(field(), q); });
const typePhone = (q: string) => act(() => { fireEvent.changeText(screen.getByTestId('cb-search'), q); });
const openPhone = () => fireEvent.press(field());
const setWidth = (width: number, height = 844) => {
  const dims = require('react-native/Libraries/Utilities/useWindowDimensions') as { default: () => unknown };
  jest.spyOn(dims, 'default').mockReturnValue({ width, height, scale: 3, fontScale: 1 });
};
afterEach(() => { jest.restoreAllMocks(); });

describe('CF-13 filter by label', () => {
  it('CF-13 web: typing "g" lists Green and Gold, not Red or Blue; Gold is readable, marked disabled and cannot be picked', () => {
    const onChange = jest.fn();
    web({ onChange });
    typeWeb('g');
    expect(rowIds()).toEqual(['green', 'gold']);
    const gold = screen.getByTestId('cb-option-gold');
    expect(gold.props.accessibilityState?.disabled).toBe(true);
    expect(Number(flat(gold.props.style).opacity ?? 1)).toBe(1);
    expect(screen.getByText('Gold')).toBeTruthy();
    fireEvent.press(gold);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CF-13 phone: the same filter works in the sheet search input', () => {
    phone(); openPhone();
    typePhone('g');
    expect(rowIds()).toEqual(['green', 'gold']);
  });
  it('CF-13 pressing a row picks it once (phone) and closes the sheet', () => {
    const onChange = jest.fn();
    phone({ onChange }); openPhone();
    fireEvent.press(screen.getByTestId('cb-option-blue'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('blue');
    expect(screen.queryByTestId('cb-sheet')).toBeNull();
    expect(field().props.value).toBe('Blue');
  });
});

describe('CF-14 query handling', () => {
  it.each([[' RE ', ['red', 'green']], [' ED ', ['red']], ['GREEN', ['green']], ['a.(', []], ['   ', ['red', 'green', 'gold', 'blue']], ['', ['red', 'green', 'gold', 'blue']], ['.*', []], ['[', []]])('CF-14 query %j lists %j', (q, ids) => {
    web();
    typeWeb(q);
    expect(rowIds()).toEqual(ids);
    if (ids.length === 0) expect(screen.getByText('No results')).toBeTruthy();
  });
  it('CF-14 emptyText renames the empty word', () => {
    web({ emptyText: 'Nothing found' });
    typeWeb('zzz');
    expect(screen.getByText('Nothing found')).toBeTruthy();
  });
});

describe('CF-15 live region', () => {
  it('CF-15 one polite region says the count once per change of count; an unchanged count says nothing new', () => {
    web();
    const region = screen.getByTestId('cb-count');
    expect(region.props.accessibilityLiveRegion).toBe('polite');
    expect(screen.UNSAFE_root.findAll((n: { type: unknown; props: A }) => typeof n.type === 'string' && n.props.accessibilityLiveRegion === 'polite' && n.props.testID !== 'cb-count').filter((n) => String(n.props.testID ?? '').startsWith('cb')))
      .toHaveLength(0);
    const said: string[] = [];
    for (const q of ['g', 'gr', 'gre']) { typeWeb(q); said.push(count()); }
    expect(said).toEqual(['2 results', '1 result', '1 result']); // QA-R7: spec wording bug, singular for 1 (UXR-9)
    expect(screen.getByTestId('cb-count')).toBe(region); // same node, text only changes with the count
    typeWeb('zz');
    expect(count()).toBe('No results');
  });
  it('CF-15 resultsLabel renames the words', () => {
    web({ resultsLabel: (n: number) => `${n} found` });
    typeWeb('g');
    expect(count()).toBe('2 found');
  });
});

describe('CF-16 keyboard (web)', () => {
  it('CF-16 ArrowDown opens, ArrowDown moves to the second row, Enter picks it once and closes; focus stays in the input', () => {
    const onChange = jest.fn();
    const spy = jest.spyOn(anchor, 'focusNode');
    web({ onChange });
    expect(screen.queryByTestId('cb-list')).toBeNull();
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(screen.getByTestId('cb-list')).toBeTruthy();
    expect(field().props.accessibilityState?.expanded).toBe(true);
    expect(field().props['aria-activedescendant']).toBe('cb-option-red');
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(field().props['aria-activedescendant']).toBe('cb-option-green');
    expect(screen.getByTestId('cb-option-green').props.nativeID).toBe('cb-option-green');
    fireEvent(field(), 'keyDown', key('Enter'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('green');
    expect(screen.queryByTestId('cb-list')).toBeNull();
    expect(spy.mock.calls.map((c) => c[1])).not.toContain('option');
    expect(field().props.value).toBe('Green');
  });
  it('CF-16 arrows skip the disabled row; ArrowUp from the first row stays or wraps without crashing', () => {
    web();
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(field().props['aria-activedescendant']).toBe('cb-option-blue'); // gold skipped
    expect(() => { for (let i = 0; i < 6; i++) fireEvent(field(), 'keyDown', key('ArrowUp')); }).not.toThrow();
  });
  it('CF-16 picking the already chosen value calls onChange 0 times and closes', () => {
    const onChange = jest.fn();
    web({ initial: 'green', onChange });
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    fireEvent.press(screen.getByTestId('cb-option-green'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('cb-list')).toBeNull();
  });
  it('CF-16 Enter with the list closed picks nothing', () => {
    const onChange = jest.fn();
    web({ onChange });
    fireEvent(field(), 'keyDown', key('Enter'));
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CF-16 typing filters and the active row follows the filter, so Enter picks the first match', () => {
    const onChange = jest.fn();
    web({ onChange });
    typeWeb('bl');
    fireEvent(field(), 'keyDown', key('Enter'));
    expect(onChange).toHaveBeenCalledWith('blue');
  });
});

describe('CF-17 Escape (web)', () => {
  it('CF-17 first Escape closes the list and keeps the typed text; the second restores the chosen label', () => {
    web({ initial: 'blue' });
    typeWeb('gr');
    expect(screen.getByTestId('cb-list')).toBeTruthy();
    fireEvent(field(), 'keyDown', key('Escape'));
    expect(screen.queryByTestId('cb-list')).toBeNull();
    expect(field().props.value).toBe('gr');
    fireEvent(field(), 'keyDown', key('Escape'));
    expect(field().props.value).toBe('Blue');
    fireEvent(field(), 'keyDown', key('ArrowDown')); // query is empty again after restore: opening lists all
    expect(rowIds()).toEqual(['red', 'green', 'gold', 'blue']);
  });
  it('CF-17 Escape with nothing chosen restores an empty field', () => {
    web();
    typeWeb('gr');
    fireEvent(field(), 'keyDown', key('Escape'));
    fireEvent(field(), 'keyDown', key('Escape'));
    expect(field().props.value).toBe('');
  });
});

describe('CF-18 blur never accepts free text', () => {
  it('CF-18 typed "gre" and blur: the text returns to the chosen label and onChange is called 0 times', () => {
    const onChange = jest.fn();
    web({ initial: 'blue', onChange });
    typeWeb('gre');
    fireEvent(field(), 'blur');
    expect(field().props.value).toBe('Blue');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CF-18 with no choice, blur returns an empty field', () => {
    const onChange = jest.fn();
    web({ onChange });
    typeWeb('gre'); fireEvent(field(), 'blur');
    expect(field().props.value).toBe('');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CF-18 a value that is not in the options shows an empty field (not the raw value)', () => {
    web({ initial: 'purple' });
    expect(field().props.value).toBe('');
  });
});

describe('CF-19 sheet or anchored list', () => {
  it('CF-19 ios at width 390: a BottomSheet named by the label, with a visible Close and the search input; no anchored list', () => {
    setWidth(390);
    phone(); openPhone();
    expect(screen.getByTestId('cb-sheet').props.accessibilityLabel).toBe('Colour');
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(screen.getByTestId('cb-search')).toBeTruthy();
    expect(screen.queryByTestId('cb-list')).toBeNull();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByTestId('cb-sheet')).toBeNull();
  });
  it('CF-19 closeLabel renames Close', () => {
    phone({ closeLabel: 'Done' }); openPhone();
    expect(screen.getByLabelText('Done')).toBeTruthy();
  });
  it('CF-19 web: the anchored list, no sheet', () => {
    web();
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(screen.getByTestId('cb-list')).toBeTruthy();
    expect(screen.queryByTestId('cb-sheet')).toBeNull();
  });
  it('CF-19 a phone os at width 768 gets the anchored list', () => {
    const real = Dimensions.get('window');
    Dimensions.set({ window: { ...real, width: 768 } });
    try {
      phone();
      act(() => { fireEvent.changeText(field(), 'g'); });
      expect(screen.getByTestId('cb-list')).toBeTruthy();
      expect(screen.queryByTestId('cb-sheet')).toBeNull();
    } finally { act(() => { Dimensions.set({ window: real }); }); }
  });
});

describe('CF-20 many options', () => {
  const MANY = Array.from({ length: 120 }, (_, i) => ({ value: `o${i}`, label: `Item ${i}` }));
  it('CF-20 120 matches: COMBOBOX_MAX_ROWS (100) rows drawn, the count still says 120, every row at least minTarget tall', () => {
    expect(COMBOBOX_MAX_ROWS).toBe(100);
    web({ options: MANY });
    typeWeb('item');
    expect(rowIds()).toHaveLength(100);
    expect(count()).toBe('120 results');
    for (const id of rowIds()) expect(Number(flat(screen.getByTestId(`cb-option-${id}`).props.style).minHeight)).toBeGreaterThanOrEqual(th.minTarget);
  });
  it('CF-20 exactly 100 and 101 options (the cap boundary)', () => {
    web({ options: MANY.slice(0, 100) }); fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(rowIds()).toHaveLength(100);
    expect(count()).toBe('100 results');
    screen.unmount();
    web({ options: MANY.slice(0, 101) }); fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(rowIds()).toHaveLength(100);
    expect(count()).toBe('101 results');
  });
  it('CF-20 a chosen option beyond the cap is still shown in the field', () => {
    web({ options: MANY, initial: 'o119' });
    expect(field().props.value).toBe('Item 119');
  });
});

describe('CF-21 empty and changing options', () => {
  it('CF-21 empty options: the list says "No results" and Enter picks nothing, without crashing', () => {
    const onChange = jest.fn();
    web({ options: [], onChange });
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(screen.getByText('No results')).toBeTruthy();
    expect(() => fireEvent(field(), 'keyDown', key('Enter'))).not.toThrow();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CF-21 options changing while open: the active row resets to the first row and no stale row is selected', () => {
    const tree = (options: A[]) => <P theme="paper" os="web"><Host initial="green" options={options} /></P>;
    const view = render(tree(OPTIONS));
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(field().props['aria-activedescendant']).not.toBe('cb-option-red');
    view.rerender(tree([{ value: 'teal', label: 'Teal' }, { value: 'plum', label: 'Plum' }]));
    expect(rowIds()).toEqual(['teal', 'plum']);
    expect(field().props['aria-activedescendant']).toBe('cb-option-teal');
    for (const id of rowIds()) expect(screen.getByTestId(`cb-option-${id}`).props.accessibilityState?.selected).toBeFalsy();
  });
});

eachTheme('CF-22 field is a combobox with expanded state; rows are options with selected and disabled state; no font scaling is switched off', () => <Host initial="green" error="Pick one" />, (tree) => {
  const f = tree.getByTestId('cb');
  expect(f.props.accessibilityRole).toBe('combobox');
  expect(f.props.accessibilityState?.expanded).toBe(false);
  expect(f.props.accessibilityLabel).toBe('Colour');
  expect(tree.getByRole('alert')).toBeTruthy();
  expect(f.props['aria-invalid']).toBe(true);
  fireEvent.press(f);
  expect(tree.getByTestId('cb').props.accessibilityState?.expanded).toBe(true);
  for (const o of OPTIONS) {
    const row = tree.getByTestId(`cb-option-${o.value}`);
    expect(row.props.accessibilityState?.selected).toBe(o.value === 'green');
    expect(row.props.accessibilityState?.disabled).toBe(!!o.disabled);
    expect(String(row.props.accessibilityLabel)).toContain(o.label);
  }
  expectScalable(tree);
});
describe('CF-22 web roles', () => {
  it('CF-22 on the web rows have role option and aria-selected, and the list is a listbox', () => {
    web({ initial: 'green' });
    fireEvent(field(), 'keyDown', key('ArrowDown'));
    expect(screen.getByTestId('cb-option-green').props.role).toBe('option');
    expect(screen.getByTestId('cb-option-green').props.accessibilityState?.selected).toBe(true);
    expect(screen.getByTestId('cb-option-red').props.accessibilityState?.selected).toBe(false);
    expect(screen.getByTestId('cb-list').props.role ?? screen.getByTestId('cb-list').props.accessibilityRole).toBe('listbox');
  });
  it('CF-22 without an error there is no alert and the field is not invalid', () => {
    phone();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    expect(field().props['aria-invalid']).toBeFalsy();
  });
});

describe('CF-25 manual (owed, not verified here)', () => {
  it.todo('CF-25 MANUAL: on a real iPhone (VoiceOver) and an Android phone (TalkBack), type into the Combobox; "3 results" is spoken and the sheet closes with focus back on the field');
});

describe('CF-26 phone height', () => {
  it('CF-26 360 by 640 with 5 options: the sheet is at most 576 tall (90 percent of 640)', () => {
    setWidth(360, 640);
    const five = ['a', 'b', 'c', 'd', 'e'].map((v) => ({ value: v, label: v.toUpperCase() }));
    phone({ options: five }); openPhone();
    const max = flat(screen.getByTestId('cb-sheet').props.style).maxHeight;
    const px = typeof max === 'string' && max.endsWith('%') ? (parseFloat(max) / 100) * 640 : Number(max);
    expect(px).toBeLessThanOrEqual(576);
    expect(rowIds()).toHaveLength(5);
  });
});

describe('CF-23 / CF-24 / CF-27 Combobox package parts', () => {
  const src = fs.readFileSync(root('src/native/index.ts'), 'utf8');
  it('CF-23 one index line with its prop types, and the three new lines are alphabetical', () => {
    const lines = src.split('\n').filter((l) => l.includes("from './components/"));
    const mine = lines.filter((l) => l.includes("from './components/Combobox'"));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatch(/type ComboboxProps/);
    expect(mine[0]).toMatch(/ComboboxOption/);
    const names = lines.map((l) => /export \{ (\w+)/.exec(l)?.[1] ?? '');
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    for (const n of ['InputGroup', 'ButtonGroup']) expect(names).toContain(n);
  });
  it('CF-24 two stories (Light, Dark), a docs page, and no product words', () => {
    const story = fs.readFileSync(root('src/native/stories/Combobox.stories.tsx'), 'utf8');
    expect(story).toMatch(/export const Light\b/);
    expect(story).toMatch(/export const Dark\b/);
    for (const f of ['src/native/components/Combobox.tsx', 'src/native/stories/Combobox.stories.tsx', 'docs/components/Combobox.md']) {
      expect([f, /hearth|famil(y|ies)|photo|grandparent/i.test(fs.readFileSync(root(f), 'utf8'))]).toEqual([f, false]);
    }
  });
  it('CF-27 README lines about the three components and all three docs pages never claim device proof (CF-25 is owed)', () => {
    const claim = /verified on a phone|tested with VoiceOver/i;
    const readme = fs.readFileSync(root('README.md'), 'utf8').split('\n').filter((l) => /InputGroup|ButtonGroup|Combobox/.test(l));
    expect(readme.filter((l) => claim.test(l))).toEqual([]);
    for (const n of ['InputGroup', 'ButtonGroup', 'Combobox']) expect(claim.test(fs.readFileSync(root(`docs/components/${n}.md`), 'utf8'))).toBe(false);
  });
});
