// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-1.1 to CG-1.6 Select (SPEC-COMPONENT-GAPS batch P3). Written first (red) by qa-tdd, 2026-12-01. Easy view is out of scope.
//
// ===== CONTRACT for the engineer (src/native/components/Select.tsx, exported from index.ts with SelectProps and SelectOption) =====
// Props: { label, value, options: { value, label, detail?, disabled? }[], onChange, placeholder? = 'Choose', error?, searchable? = false,
//          closeLabel? = 'Close', searchLabel? = 'Search', resultsLabel? = (n) => `${n} result(s)`, testID? = 'select' }.
// testIDs (id = testID): trigger `id`; phone sheet `${id}-sheet` (a BottomSheet, label = `label`); web/tablet anchored list `${id}-list`;
//   option rows `${id}-option-${value}`; its check mark `${id}-option-${value}-mark` (drawn only on the selected row, hidden from screen readers);
//   search Field `${id}-search`; results count `${id}-count` (polite live region); error text is an alert.
// Trigger: a visible label (Txt) above a field-looking button. accessibilityRole 'button' on phones, 'combobox' on the web; name
//   `${label}, ${current label or placeholder}, ${expanded ? 'expanded' : 'collapsed'}`; accessibilityState.expanded; minHeight >= theme.minTarget;
//   aria-invalid when `error`. Web: ArrowDown on the trigger opens it.
// Layer: phones (theme.os ios/android) get BottomSheet; theme.os 'web', or a window at least ANCHORED_MIN_WIDTH wide, get the anchored list
//   (listbox role on the web) in a transparent Modal with a scrim; it has its own visible Close button labelled `closeLabel`.
// Rows: accessibilityRole 'radio', accessibilityState { selected, disabled }, minHeight >= theme.minTarget, tabIndex roving (0 on the active row, -1 else).
//   A disabled row stays readable (not faded, no opacity below 1) and does nothing on press.
// Web keys on the list (onKeyDown, event.key): ArrowDown/ArrowUp/Home/End move the active row (listKeys.moveActive), Enter picks it, Escape closes,
//   letters type ahead (listKeys.typeAhead). Focus: on open anchor.focusNode(node, 'option') (or 'search' when searchable); on close anchor.focusNode(node, 'trigger').
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { contrast, Select, ThemeProvider, type Theme } from '..';
import * as anchor from '../components/_internal/anchor';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const OPTIONS = [
  { value: 'red', label: 'Red', detail: 'Warm' },
  { value: 'green', label: 'Green' },
  { value: 'gold', label: 'Gold', disabled: true },
  { value: 'blue', label: 'Blue' },
];
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const key = (k: string) => ({ key: k, preventDefault: jest.fn() });

function Host({ initial = '', onChange, ...rest }: { initial?: string; onChange?: (v: string) => void } & Record<string, unknown>) {
  const [v, setV] = useState(initial);
  return <Select label="Colour" value={v} options={OPTIONS} onChange={(x: string) => { onChange?.(x); setV(x); }} testID="sel" {...rest} />;
}
const ui = (props: Record<string, unknown> = {}) => () => <Host {...props} />;
/** The same Host on the web (os web) inside the test's own provider. */
const WebHost = ({ theme, ...p }: { theme: Theme } & Record<string, unknown>) => (
  <ThemeProvider theme={theme.theme} dark={theme.dark} highContrast={theme.highContrast} os="web"><Host {...p} /></ThemeProvider>
);
const open = () => fireEvent.press(screen.getByTestId('sel'));

describe('CG-1.1 trigger', () => {
  eachTheme('CG-1.1 trigger has a visible label, a name with the current value, collapsed state and a target of at least minTarget', ui({ initial: 'green' }), (tree, theme) => {
    expect(tree.getByText('Colour')).toBeTruthy();
    const t = tree.getByTestId('sel');
    expect(t.props.accessibilityLabel).toBe('Colour, Green, collapsed');
    expect(t.props.accessibilityState?.expanded).toBe(false);
    expect(Number(flat(t.props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    expectLabelled(tree); expectTargets(tree, theme.minTarget); expectScalable(tree);
    fireEvent.press(t);
    expect(tree.getByTestId('sel').props.accessibilityState?.expanded).toBe(true);
    expect(tree.getByTestId('sel').props.accessibilityLabel).toBe('Colour, Green, expanded');
  });
  it('CG-1.1 shows the placeholder when nothing is chosen, with plain defaults and its own words', () => {
    render(<Host />);
    expect(screen.getByTestId('sel').props.accessibilityLabel).toBe('Colour, Choose, collapsed');
    screen.unmount();
    render(<Host placeholder="Pick a colour" />);
    expect(screen.getByText('Pick a colour')).toBeTruthy();
  });
  it('CG-1.1 is a button on phones and a combobox on the web', () => {
    render(<Host />);
    expect(screen.getByTestId('sel').props.accessibilityRole).toBe('button');
    screen.unmount();
    render(<WebHost theme={{ theme: 'paper', dark: false, highContrast: false } as Theme} />);
    expect(screen.getByTestId('sel').props.accessibilityRole).toBe('combobox');
  });
});

describe('CG-1.2 opening and picking', () => {
  eachTheme('CG-1.2 opening shows every option; picking calls onChange once and closes', ui({ onChange: undefined }), (tree) => {
    fireEvent.press(tree.getByTestId('sel'));
    for (const o of OPTIONS) expect(tree.getByText(o.label)).toBeTruthy();
    expect(tree.getByText('Warm')).toBeTruthy();
    fireEvent.press(tree.getByTestId('sel-option-blue'));
    expect(tree.queryByTestId('sel-option-red')).toBeNull();
    expect(tree.getByTestId('sel').props.accessibilityLabel).toBe('Colour, Blue, collapsed');
  });
  it('CG-1.2 onChange gets the value exactly once', () => {
    const onChange = jest.fn();
    render(<Host onChange={onChange} />);
    open();
    fireEvent.press(screen.getByTestId('sel-option-green'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('green');
  });
  it('CG-1.2 a disabled option cannot be picked, stays readable and is marked disabled, not faded', () => {
    const onChange = jest.fn();
    render(<Host onChange={onChange} />);
    open();
    const row = screen.getByTestId('sel-option-gold');
    fireEvent.press(row);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('sel-option-gold')).toBeTruthy(); // still open
    expect(row.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByText('Gold')).toBeTruthy();
    expect(Number(flat(row.props.style).opacity ?? 1)).toBe(1);
  });
});

describe('CG-1.3 phone sheet and web list', () => {
  it('CG-1.3 a phone opens a BottomSheet named by the label, with its Close button', () => {
    render(<Host />);
    open();
    expect(screen.getByTestId('sel-sheet')).toBeTruthy();
    expect(screen.getByTestId('sel-sheet').props.accessibilityLabel).toBe('Colour');
    expect(screen.queryByTestId('sel-list')).toBeNull();
    fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByTestId('sel-option-red')).toBeNull();
  });
  it('CG-1.3 closeLabel renames the Close button', () => {
    render(<Host closeLabel="Done" />);
    open();
    expect(screen.getByLabelText('Done')).toBeTruthy();
  });
  it('CG-1.3 the web opens an anchored list (no sheet) that has its own visible Close, and Escape closes it', () => {
    render(<WebHost theme={{ theme: 'paper', dark: false, highContrast: false } as Theme} />);
    open();
    expect(screen.queryByTestId('sel-sheet')).toBeNull();
    expect(screen.getByTestId('sel-list')).toBeTruthy();
    expect(screen.getByLabelText('Close')).toBeTruthy();
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('Escape'));
    expect(screen.queryByTestId('sel-list')).toBeNull();
  });
  it('CG-1.3 a tablet-wide window gets the anchored list even on a phone os', () => {
    const real = Dimensions.get('window');
    Dimensions.set({ window: { ...real, width: anchor.ANCHORED_MIN_WIDTH + 100 } });
    try {
      render(<Host />);
      open();
      expect(screen.getByTestId('sel-list')).toBeTruthy();
      expect(screen.queryByTestId('sel-sheet')).toBeNull();
    } finally { act(() => { Dimensions.set({ window: real }); }); }
  });
});

describe('CG-1.4 keyboard and focus (web)', () => {
  const web = () => render(<WebHost theme={{ theme: 'paper', dark: false, highContrast: false } as Theme} initial="red" />);
  afterEach(() => jest.restoreAllMocks());
  const roving = () => OPTIONS.filter((o) => screen.getByTestId(`sel-option-${o.value}`).props.tabIndex === 0).map((o) => o.value);
  it('CG-1.4 focus enters the list on open (on the chosen row) and returns to the trigger on close', () => {
    const spy = jest.spyOn(anchor, 'focusNode');
    web(); open();
    expect(spy.mock.calls.map((c) => c[1])).toContain('option');
    expect(roving()).toEqual(['red']);
    spy.mockClear();
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('Escape'));
    expect(spy.mock.calls.map((c) => c[1])).toEqual(['trigger']);
  });
  it('CG-1.4 arrows, Home and End move the active row, skipping the disabled one; only the active row is in the tab order', () => {
    web(); open();
    const list = screen.getByTestId('sel-list');
    fireEvent(list, 'keyDown', key('ArrowDown'));
    expect(roving()).toEqual(['green']);
    fireEvent(list, 'keyDown', key('ArrowDown'));
    expect(roving()).toEqual(['blue']); // gold is disabled
    fireEvent(list, 'keyDown', key('Home'));
    expect(roving()).toEqual(['red']);
    fireEvent(list, 'keyDown', key('End'));
    expect(roving()).toEqual(['blue']);
    fireEvent(list, 'keyDown', key('ArrowUp'));
    expect(roving()).toEqual(['green']);
  });
  it('CG-1.4 Enter picks the active row once and closes', () => {
    const onChange = jest.fn();
    render(<WebHost theme={{ theme: 'paper', dark: false, highContrast: false } as Theme} initial="red" onChange={onChange} />);
    open();
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('ArrowDown'));
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('Enter'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('green');
    expect(screen.queryByTestId('sel-list')).toBeNull();
  });
  it('CG-1.4 typing a letter jumps to the row that starts with it', () => {
    web(); open();
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('b'));
    expect(roving()).toEqual(['blue']);
  });
  it('CG-1.4 ArrowDown on the closed trigger opens the list', () => {
    web();
    fireEvent(screen.getByTestId('sel'), 'keyDown', key('ArrowDown'));
    expect(screen.getByTestId('sel-list')).toBeTruthy();
  });
});

describe('CG-1.5 rows', () => {
  eachTheme('CG-1.5 option rows are at least minTarget tall; only the chosen row is selected and it has a mark besides colour', ui({ initial: 'green' }), (tree, theme) => {
    fireEvent.press(tree.getByTestId('sel'));
    for (const o of OPTIONS) {
      const row = tree.getByTestId(`sel-option-${o.value}`);
      expect(Number(flat(row.props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
      expect(row.props.accessibilityRole).toBe('radio');
      expect(row.props.accessibilityState?.selected).toBe(o.value === 'green');
      expect(!!tree.queryByTestId(`sel-option-${o.value}-mark`, { includeHiddenElements: true })).toBe(o.value === 'green');
    }
    // Not expectLabelled/expectTargets here: BottomSheet's own scrim is a pressable the helper counts (see QA-R1); rows are checked one by one above.
    for (const o of OPTIONS) expect(String(tree.getByTestId(`sel-option-${o.value}`).props.accessibilityLabel)).toContain(o.label);
    expect(Number(flat(tree.getByLabelText('Close').props.style).minHeight)).toBeGreaterThanOrEqual(theme.minTarget);
    expectScalable(tree);
  });
  eachTheme('CG-1.5 row words and the disabled word are readable (4.5:1 on the surface)', ui(), (tree, theme) => {
    fireEvent.press(tree.getByTestId('sel'));
    expect(contrast(theme.c.ink, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme.c.muted, theme.c.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('CG-1.6 error and search', () => {
  it('CG-1.6 error shows as an alert under the trigger and marks it invalid, like Field', () => {
    render(<Host error="Pick one" />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Pick one')).toBeTruthy();
    expect(screen.getByTestId('sel').props['aria-invalid']).toBe(true);
  });
  it('CG-1.6 without an error nothing is invalid and there is no alert', () => {
    render(<Host />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('sel').props['aria-invalid']).toBeFalsy();
  });
  it('CG-1.6 searchable shows a labelled search Field that filters by label and announces the count', () => {
    render(<Host searchable />);
    open();
    expect(screen.getByLabelText('Search')).toBeTruthy();
    expect(screen.getByTestId('sel-count').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByText('4 results')).toBeTruthy();
    act(() => { fireEvent.changeText(screen.getByTestId('sel-search'), 'bl'); });
    expect(screen.queryByTestId('sel-option-red')).toBeNull();
    expect(screen.getByTestId('sel-option-blue')).toBeTruthy();
    expect(screen.getByText('1 result')).toBeTruthy();
    act(() => { fireEvent.changeText(screen.getByTestId('sel-search'), 'zzz'); });
    expect(screen.getByText('0 results')).toBeTruthy();
  });
  it('CG-1.6 without searchable there is no search Field', () => {
    render(<Host />);
    open();
    expect(screen.queryByTestId('sel-search')).toBeNull();
  });
  it('CG-1.6 resultsLabel and searchLabel rename the words', () => {
    render(<Host searchable searchLabel="Find" resultsLabel={(n: number) => `${n} found`} />);
    open();
    expect(screen.getByLabelText('Find')).toBeTruthy();
    expect(screen.getByText('4 found')).toBeTruthy();
  });
});

describe('post-build: edges the build revealed', () => {
  const webOf = (props: Record<string, unknown> = {}) => render(<WebHost theme={{ theme: 'paper', dark: false, highContrast: false } as Theme} {...props} />);
  it('CG-1.2 no options: opens without crashing, shows only Close, picks nothing', () => {
    const onChange = jest.fn();
    render(<Select label="Colour" value="" options={[]} onChange={onChange} testID="sel" />);
    open();
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('CG-1.1 a value that is not in the options reads as the placeholder', () => {
    render(<Host initial="purple" />);
    expect(screen.getByTestId('sel').props.accessibilityLabel).toBe('Colour, Choose, collapsed');
  });
  it('CG-1.6 closing clears the search, so reopening shows every option again', () => {
    render(<Host searchable />);
    open();
    act(() => { fireEvent.changeText(screen.getByTestId('sel-search'), 'bl'); });
    fireEvent.press(screen.getByLabelText('Close'));
    open();
    for (const o of OPTIONS) expect(screen.getByTestId(`sel-option-${o.value}`)).toBeTruthy();
  });
  it('CG-1.4 BUG-1 on the web, after a search narrows the list, Enter picks the first enabled match (the active row follows the filter)', () => {
    const onChange = jest.fn();
    webOf({ initial: 'blue', searchable: true, onChange });
    open();
    act(() => { fireEvent.changeText(screen.getByTestId('sel-search'), 'gr'); });
    expect(screen.getAllByTestId(/^sel-option-/).length).toBe(1);
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('Enter'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('green');
  });
  it('CG-1.4 with a search field, letters are typed into it and do not jump rows', () => {
    webOf({ initial: 'red', searchable: true });
    open();
    fireEvent(screen.getByTestId('sel-list'), 'keyDown', key('b'));
    expect(screen.getByTestId('sel-option-red').props.tabIndex).toBe(0);
  });
});
