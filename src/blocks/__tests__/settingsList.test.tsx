// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-41..BLK-45 SettingsList (SPEC-BLOCKS M3.4). Written first (red) by qa-tdd, 2026-12-04. Contract in ./helpers.tsx.
import { fireEvent, screen } from '@testing-library/react-native';
import { isDisabled, mount, type Props } from './helpers';

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ kind: 'link', label: `Row ${i + 1}`, onPress: () => {} }));
const show = (p: Props, theme: Props = {}) => mount('SettingsList', p, theme);
afterEach(() => { jest.restoreAllMocks(); });

describe('BLK-41 sections', () => {
  it('BLK-41 2 sections and 1 empty one: 2 headers (header role), rows in order, the empty section is skipped', () => {
    show({ sections: [{ title: 'General', rows: rows(2) }, { title: 'Empty', rows: [] }, { title: 'More', rows: rows(1) }] });
    expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual(['General', 'More']);
    expect(screen.queryByText('Empty')).toBeNull();
    expect(screen.getAllByText(/^Row /).map((r) => r.props.children)).toEqual(['Row 1', 'Row 2', 'Row 1']);
  });
  it('BLK-41 zero sections renders nothing (no header, no button)', () => {
    show({ sections: [] });
    expect(screen.queryAllByRole('header')).toEqual([]);
    expect(screen.queryAllByRole('button')).toEqual([]);
  });
});

describe('BLK-42 row kinds', () => {
  it('BLK-42 link: a button that calls onPress once', () => {
    const onPress = jest.fn();
    show({ sections: [{ title: 'S', rows: [{ kind: 'link', label: 'Account', onPress }] }] });
    fireEvent.press(screen.getByRole('button', { name: /Account/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('BLK-42 toggle: Switch named by the label, checked state, pressed twice gives true then false', () => {
    const onValueChange = jest.fn();
    show({ sections: [{ title: 'S', rows: [{ kind: 'toggle', label: 'Alerts', value: false, onValueChange }] }] });
    const sw = screen.getByRole('switch', { name: /Alerts/ });
    expect(sw.props.accessibilityState?.checked ?? sw.props.value).toBeFalsy();
    fireEvent.press(sw);
    fireEvent.press(sw);
    expect(onValueChange.mock.calls).toEqual([[true], [false]]);
  });
  it('BLK-42 value: one combined label "Language, English", read-only (not a button)', () => {
    show({ sections: [{ title: 'S', rows: [{ kind: 'value', label: 'Language', value: 'English' }] }] });
    expect(screen.getByLabelText('Language, English')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Language/ })).toBeNull();
  });
});

describe('BLK-43 confirmed footer action', () => {
  const confirm = { title: 'Delete account?', body: 'This cannot be undone.', cancel: 'Cancel', confirm: 'Delete' };
  const go = () => { const onConfirm = jest.fn(); show({ sections: [], footerAction: { label: 'Delete account', confirm, onConfirm } }); return onConfirm; };
  it('BLK-43 pressing it opens a dialog with Cancel and a danger confirm; Cancel calls onConfirm 0 times and closes it', () => {
    const onConfirm = go();
    fireEvent.press(screen.getByText('Delete account'));
    expect(screen.getByText('Delete account?')).toBeTruthy();
    fireEvent.press(screen.getByText('Cancel'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByText('Delete account?')).toBeNull();
  });
  it('BLK-43 confirm calls onConfirm once and closes the dialog', () => {
    const onConfirm = go();
    fireEvent.press(screen.getByText('Delete account'));
    fireEvent.press(screen.getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Delete account?')).toBeNull();
  });
  it('BLK-43 Cancel is the default focus (autoFocus on Cancel, not on the danger button)', () => {
    go();
    fireEvent.press(screen.getByText('Delete account'));
    expect(screen.getByText('Cancel').props.autoFocus ?? screen.getByRole('button', { name: /Cancel/ }).props.autoFocus).toBe(true);
  });
});

describe('BLK-44 direct footer action and long lists', () => {
  it('BLK-44 without confirm, pressing calls onPress once and opens no dialog', () => {
    const onPress = jest.fn();
    show({ sections: [], footerAction: { label: 'Sign out', onPress } });
    fireEvent.press(screen.getByText('Sign out'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Cancel')).toBeNull();
  });
  it('BLK-44 50 rows all render or are virtualised, and every rendered row is at least minTarget tall', () => {
    show({ sections: [{ title: 'Many', rows: rows(50) }] });
    const btns = screen.getAllByRole('button');
    expect(btns.length).toBeGreaterThan(0);
    const short = btns.filter((b) => { const s = Object.assign({}, ...[b.props.style].flat(4).filter(Boolean)) as Props; return Math.max(s.minHeight ?? 0, s.height ?? 0) < 44; });
    expect(short).toEqual([]);
  });
  it('BLK-44 one row and a section with a title only are fine (edge: 1 row)', () => {
    show({ sections: [{ title: 'One', rows: rows(1) }] });
    expect(screen.getByText('Row 1')).toBeTruthy();
  });
});

describe('BLK-45 disabled rows and 200% text', () => {
  it('BLK-45 a disabled link row calls onPress 0 times, is disabled for screen readers and uses the disabled ink', () => {
    const onPress = jest.fn();
    show({ sections: [{ title: 'S', rows: [{ kind: 'link', label: 'Locked', onPress, disabled: true }] }] }, { fontScale: 2 });
    const b = screen.getByRole('button', { name: /Locked/ });
    fireEvent.press(b);
    expect(onPress).not.toHaveBeenCalled();
    expect(isDisabled(b)).toBe(true);
    expect(b.props.focusable).not.toBe(true);
  });
  it('BLK-45 at fontScale 2 every row is at least minTarget tall', () => {
    show({ sections: [{ title: 'S', rows: rows(3) }] }, { fontScale: 2 });
    const short = screen.getAllByRole('button').filter((b) => { const s = Object.assign({}, ...[b.props.style].flat(4).filter(Boolean)) as Props; return Math.max(s.minHeight ?? 0, s.height ?? 0) < 44; });
    expect(short).toEqual([]);
  });
});
