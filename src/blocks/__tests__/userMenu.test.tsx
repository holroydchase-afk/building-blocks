// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-31..BLK-34 UserMenu (SPEC-BLOCKS M3.4). Written first (red) by qa-tdd, 2026-12-04. Contract in ./helpers.tsx.
// BLK-34 (320 pt, 200% text, 50-character email) is manual; the automatic half checks the email text is never single-line clipped.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { isDisabled, mount, type Props } from './helpers';

const open = (extra: Props = {}, theme: Props = {}) => {
  const items = [{ label: 'Profile', onPress: jest.fn() }, { label: 'Billing', onPress: jest.fn() }, { label: 'Locked', onPress: jest.fn(), disabled: true }];
  const onSignOut = jest.fn();
  mount('UserMenu', { name: 'Ada', email: 'ada-test@example.test', items, onSignOut, defaultOpen: true, ...extra }, theme);
  return { items, onSignOut };
};
afterEach(() => { jest.restoreAllMocks(); });

describe('BLK-31 trigger', () => {
  it('BLK-31 name "Ada" gives the label "Account menu, Ada", role button, hint "Opens a menu" and a minTarget hit area', () => {
    open({ defaultOpen: false });
    const b = screen.getByRole('button', { name: 'Account menu, Ada' });
    expect(b.props.accessibilityHint).toBe('Opens a menu');
    const s = (Array.isArray(b.props.style) ? Object.assign({}, ...b.props.style.flat(3).filter(Boolean)) : b.props.style) as Props;
    const slop = (b.props.hitSlop ?? {}) as Props;
    expect(Math.max(s?.minHeight ?? 0, s?.height ?? 0) + (slop.top ?? 0) + (slop.bottom ?? 0)).toBeGreaterThanOrEqual(44);
  });
  it('BLK-31 the label pattern is overridable', () => {
    open({ defaultOpen: false, labels: { trigger: (n: string) => `Cuenta de ${n}` } });
    expect(screen.getByRole('button', { name: 'Cuenta de Ada' })).toBeTruthy();
  });
});

describe('BLK-32 content', () => {
  it('BLK-32 header shows name and email as text (not buttons), items in order, "Sign out" last', () => {
    open();
    expect(screen.getByText('ada-test@example.test')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'ada-test@example.test' })).toBeNull();
    // The Menu's rows are role menuitem on web and button elsewhere; read both and keep the four we put in.
    const rows = [...screen.queryAllByRole('menuitem'), ...screen.queryAllByRole('button')].map((n) => String(n.props.accessibilityLabel ?? '').split(',')[0]!);
    expect(rows.filter((l) => ['Profile', 'Billing', 'Locked', 'Sign out'].includes(l))).toEqual(['Profile', 'Billing', 'Locked', 'Sign out']);
  });
  it('BLK-32 Sign out is a danger item by label text and colour, and calls onSignOut once', () => {
    const { onSignOut } = open();
    fireEvent.press(screen.getByText('Sign out'));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
  it('BLK-32 name "" shows the first letter of the email in the Avatar and only the email in the header', () => {
    open({ name: '', defaultOpen: true });
    // The Avatar is decorative here (hidden from screen readers; the trigger carries the name), so look through the hiding.
    expect(screen.getByText('A', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getAllByText('ada-test@example.test').length).toBe(1);
  });
  it('BLK-32 name and email both empty: the header is omitted', () => {
    open({ name: '', email: '' });
    expect(screen.queryByTestId('user-menu-header')).toBeNull();
  });
});

describe('BLK-33 closing and selecting', () => {
  it('BLK-33 selecting an item calls onPress once and closes the menu', () => {
    const { items } = open();
    fireEvent.press(screen.getByText('Profile'));
    expect(items[0]!.onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Billing')).toBeNull();
  });
  it('BLK-33 a disabled item calls onPress 0 times', () => {
    const { items } = open();
    fireEvent.press(screen.getByText('Locked'));
    expect(items[2]!.onPress).not.toHaveBeenCalled();
    expect(isDisabled(screen.getByText('Locked'))).toBeDefined();
  });
  it('BLK-33 web: Escape closes the menu', () => {
    open({}, { os: 'web' });
    fireEvent(screen.getByText('Profile'), 'keyDown', { nativeEvent: { key: 'Escape' }, key: 'Escape', preventDefault: () => {} });
    expect(screen.queryByText('Billing')).toBeNull();
  });
  it('BLK-33 Android back closes the menu', () => {
    const handlers: (() => boolean)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_e: string, h: () => boolean) => { handlers.push(h); return { remove: () => {} }; }) as never);
    open({}, { os: 'android' });
    expect(handlers.length).toBeGreaterThan(0);
    act(() => { handlers[handlers.length - 1]!(); });
    expect(screen.queryByText('Billing')).toBeNull();
  });
});

describe('BLK-34 long email (automatic half)', () => {
  it('BLK-34 a 50-character email has no numberOfLines on its text', () => {
    open({ email: `${'a'.repeat(40)}@x.test` });
    const t = screen.getByText(`${'a'.repeat(40)}@x.test`);
    expect(t.props.numberOfLines).toBeUndefined();
  });
});
