// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// PP-1.1..PP-1.14 PinPad (SPEC-PORTED-PIECES). Written first (red) by qa-tdd, 2026-12-07.
//
// ===== CONTRACT for the engineer =====
// PinPad({ label, length? = 4, value, onChange, onComplete?, error?, disabled?, secure? = true, deleteLabel? = 'Delete', testID? }), controlled.
//   Pure helpers at src/native/components/_internal/pinMath.ts (not exported from the package), tested below as plain functions:
//     sanitizePin(value: unknown, length: number): string   non-string -> ''; drop non-digits; cut to length.
//     appendDigit(value: string, digit: string, length: number): string | null   null when value (sanitized) is already full.
//     deleteLast(value: string): string | null   null when empty.
//     pinStatus(label: string, typed: number, length: number): string   `${label}, ${typed} of ${length} digits typed`.
//     pinKeyAction(key: string): { type: 'digit'; digit: string } | { type: 'delete' } | null   "0".."9" -> digit, "Backspace" -> delete, else null.
//   Pressing a key: digit -> n = appendDigit(sanitizePin(value), d, length); if n !== null: onChange(n), and onComplete(n) when
//   n.length === length. Delete -> deleteLast(...); if not null onChange(it). onComplete fires on the PRESS only, never on render
//   (re-rendering with a full value never fires). The parent owns the value: two presses on a stale value both call onChange.
//   testIDs: root `${testID}`; keys `${testID}-key-${d}` (role button, accessibilityLabel d, state { disabled }); delete `${testID}-delete`
//   (role button, label AND visible word `deleteLabel`, disabled when value is empty or the pad is disabled); the empty grid cell
//   `${testID}-blank` (accessibilityElementsHidden, importantForAccessibility "no-hide-descendants", aria-hidden, NOT a button, no
//   accessibilityLabel). Grid order in reading order: 1..9, blank, 0, delete.
//   Dots row `${testID}-dots`: ONE accessible element, accessibilityLabel pinStatus(label, n, length), accessibilityLiveRegion "polite".
//   Dot i `${testID}-dot-${i}` (length of them): filled (i < n) style backgroundColor c.ink, hollow backgroundColor 'transparent'; all
//   borderColor c.tabLine borderWidth 1 (error: c.dangerText, borderWidth 2). With secure === false a filled dot draws its digit as
//   a Text (the test only checks that the digit is drawn); with secure true a dot has NO Text child and no
//   digit appears anywhere in the dots subtree's props. Children of the dots row are hidden from readers (the row is the one name).
//   error: Field-style alert, role alert, accessibilityLiveRegion polite, the words drawn under the dots. Keys stay pressable.
//   Key look: style backgroundColor c.fill, borderColor c.tabLine borderWidth 1, minWidth and minHeight 56 (a local KEY constant, >= theme.minTarget),
//   no fixed `height`; digit text color c.ink. Disabled look: backgroundColor extras.disabledFill, text extras.disabledInk.
//   Pressed look via pressedStyle (`opacity`). Web: onKeyDown on each key (see PP-1.11), focus ring via useWebFocusRing (CS-12 look).
//   STATE_COVERAGE row `PinPad` to add (the drift guards need it once exported): { pressed: 'CS-1 via pressedStyle',
//   disabled: 'CS-4', busy: 'n/a: never busy', focus: 'CS-12 via the shared web focus ring', error: 'CS-15' } (cells must cite a real CS test title).
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { contrast, PinPad, ThemeProvider } from '..';
import { appendDigit, deleteLast, pinKeyAction, pinStatus, sanitizePin } from '../components/_internal/pinMath';
import { focusInto } from '../components/_internal/focus';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

jest.mock('../components/_internal/focus', () => ({ ...jest.requireActual('../components/_internal/focus'), focusInto: jest.fn() }));

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, number | string | undefined>;
const H = { includeHiddenElements: true };
const noop = () => {};
const key = (d: string | number) => screen.getByTestId(`pin-key-${d}`);
const del = () => screen.getByTestId('pin-delete');
const pad = (props: Record<string, unknown> = {}) => <P><PinPad label="PIN" value="" onChange={noop} testID="pin" {...props} /></P>;

describe('PP-1 pure digit logic (pinMath)', () => {
  it('PP-1.5 sanitizePin drops non-digits and cuts to length; non-strings are empty', () => {
    expect(sanitizePin('12abc9', 4)).toBe('129');
    expect(sanitizePin('123456', 4)).toBe('1234');
    expect(sanitizePin(undefined, 4)).toBe('');
    expect(sanitizePin(null, 4)).toBe('');
    expect(sanitizePin(1234, 4)).toBe('');
    expect(sanitizePin('', 4)).toBe('');
  });
  it('PP-1.5 sanitizePin treats a bad length as no digits and never throws', () => {
    expect(sanitizePin('123', 0)).toBe('');
    expect(sanitizePin('123', -2)).toBe('');
    expect(sanitizePin('123', Number.NaN)).toBe('');
  });
  it('PP-1.1 appendDigit adds one digit; PP-1.3 returns null when full', () => {
    expect(appendDigit('12', '3', 4)).toBe('123');
    expect(appendDigit('', '0', 4)).toBe('0');
    expect(appendDigit('1234', '5', 4)).toBeNull();
    expect(appendDigit('123456', '5', 4)).toBeNull();
  });
  it('PP-1.3 deleteLast removes one digit; PP-1.4 returns null when empty', () => {
    expect(deleteLast('1234')).toBe('123');
    expect(deleteLast('1')).toBe('');
    expect(deleteLast('')).toBeNull();
  });
  it('PP-1.7 pinStatus is the one spoken name of the dots row', () => {
    expect(pinStatus('PIN', 2, 4)).toBe('PIN, 2 of 4 digits typed');
    expect(pinStatus('Code', 0, 6)).toBe('Code, 0 of 6 digits typed');
  });
  it('PP-1.11 pinKeyAction maps 0-9 to digits and Backspace to delete, nothing else', () => {
    expect(pinKeyAction('7')).toEqual({ type: 'digit', digit: '7' });
    expect(pinKeyAction('0')).toEqual({ type: 'digit', digit: '0' });
    expect(pinKeyAction('Backspace')).toEqual({ type: 'delete' });
    for (const k of ['a', '10', '', ' ', 'Enter', 'Delete', '-']) expect(pinKeyAction(k)).toBeNull();
  });
});

describe('PP-1.1 a digit press appends and fires onChange once, onComplete not yet', () => {
  it('PP-1.1 value 12 plus 3', () => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    render(pad({ value: '12', onChange, onComplete }));
    fireEvent.press(key(3));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('123');
    expect(onComplete).not.toHaveBeenCalled();
  });
  it('PP-1.1 all ten digits press their own digit (0 included) from empty', () => {
    for (const d of '0123456789') {
      const onChange = jest.fn();
      const { unmount } = render(pad({ onChange }));
      fireEvent.press(key(d));
      expect(onChange).toHaveBeenCalledWith(d);
      unmount();
    }
  });
  it('PP-1.1 a custom length of 6 does not complete at 4', () => {
    const onComplete = jest.fn();
    render(pad({ value: '123', length: 6, onComplete }));
    fireEvent.press(key(4));
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe('PP-1.2 onComplete fires on the press that fills the pad, once', () => {
  it('PP-1.2 value 123 plus 4: onChange and onComplete each once with 1234', () => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    render(pad({ value: '123', onChange, onComplete }));
    fireEvent.press(key(4));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('1234');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('1234');
  });
  it('PP-1.2 re-rendering with 1234, and again with 1234, fires no second onComplete', () => {
    const onComplete = jest.fn();
    const { rerender } = render(pad({ value: '123', onComplete }));
    fireEvent.press(key(4));
    rerender(pad({ value: '1234', onComplete }));
    rerender(pad({ value: '1234', onComplete }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
  it('PP-1.2 a pad that mounts already full never fires onComplete', () => {
    const onComplete = jest.fn();
    render(pad({ value: '1234', onComplete }));
    expect(onComplete).not.toHaveBeenCalled();
  });
  it('PP-1.2 deleting to 123 then pressing 4 fires it again', () => {
    const onComplete = jest.fn(); const onChange = jest.fn();
    const { rerender } = render(pad({ value: '123', onChange, onComplete }));
    fireEvent.press(key(4));
    rerender(pad({ value: '1234', onChange, onComplete }));
    fireEvent.press(del());
    expect(onChange).toHaveBeenLastCalledWith('123');
    rerender(pad({ value: '123', onChange, onComplete }));
    fireEvent.press(key(4));
    expect(onComplete).toHaveBeenCalledTimes(2);
  });
});

describe('PP-1.3 a full pad takes no more digits; Delete still works', () => {
  it('PP-1.3 value 1234: any digit key calls nothing', () => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    render(pad({ value: '1234', onChange, onComplete }));
    for (const d of '0123456789') fireEvent.press(key(d));
    expect(onChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });
  it('PP-1.3 value 1234: Delete calls onChange with 123 and not onComplete', () => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    render(pad({ value: '1234', onChange, onComplete }));
    fireEvent.press(del());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('123');
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe('PP-1.4 Delete on an empty value; the blank cell', () => {
  it('PP-1.4 Delete is disabled and calls nothing at ""', () => {
    const onChange = jest.fn();
    render(pad({ value: '', onChange }));
    expect(del().props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(del());
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-1.4 Delete is enabled once there is a digit', () => {
    render(pad({ value: '1' }));
    expect(del().props.accessibilityState?.disabled).toBeFalsy();
  });
  it('PP-1.4 the blank cell is hidden from readers, not a button, and has no name', () => {
    render(pad());
    const blank = screen.getByTestId('pin-blank', H);
    expect(blank.props.accessibilityElementsHidden).toBe(true);
    expect(blank.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(blank.props['aria-hidden']).toBe(true);
    expect(blank.props.accessibilityRole).toBeUndefined();
    expect(blank.props.accessibilityLabel).toBeUndefined();
    expect(blank.props.focusable).not.toBe(true);
    expect(screen.getAllByRole('button')).toHaveLength(11);
  });
});

describe('PP-1.5 odd values draw safely', () => {
  it.each([['12abc9', 3], ['123456', 4], ['', 0], [undefined, 0]])('PP-1.5 value %p draws %s filled dots with no crash', (value, filled) => {
    render(pad({ value }));
    const dots = [0, 1, 2, 3].map((i) => flat(screen.getByTestId(`pin-dot-${i}`, H).props.style).backgroundColor);
    expect(dots.filter((b) => b !== 'transparent')).toHaveLength(filled as number);
    expect(screen.getByTestId('pin-dots').props.accessibilityLabel).toBe(`PIN, ${filled} of 4 digits typed`);
  });
  it('PP-1.5 an odd value is sanitised before it is appended to', () => {
    const onChange = jest.fn();
    render(pad({ value: '1x2', onChange }));
    fireEvent.press(key(9));
    expect(onChange).toHaveBeenCalledWith('129');
  });
  it('PP-1.5 non-digits are dropped, not drawn (secure false)', () => {
    render(pad({ value: '12abc9', secure: false }));
    expect(within(screen.getByTestId('pin-dots')).queryByText(/[a-z]/, H)).toBeNull();
  });
});

describe('PP-1.6 dots: filled vs hollow by shape, secrets never drawn when secure', () => {
  const dot = (i: number) => screen.getByTestId(`pin-dot-${i}`, H);
  it('PP-1.6 value 12 of 4: 4 dots, 2 filled and 2 hollow, differing by fill', () => {
    const { c } = require('../theme').buildTheme() as { c: Record<string, string> };
    render(pad({ value: '12' }));
    expect(screen.queryByTestId('pin-dot-4', H)).toBeNull();
    expect([0, 1].map((i) => flat(dot(i).props.style).backgroundColor)).toEqual([c.ink, c.ink]);
    expect([2, 3].map((i) => flat(dot(i).props.style).backgroundColor)).toEqual(['transparent', 'transparent']);
    for (let i = 0; i < 4; i++) { expect(flat(dot(i).props.style).borderColor).toBe(c.tabLine); expect(flat(dot(i).props.style).borderWidth).toBe(1); }
  });
  it('PP-1.6 length 6 draws 6 dots', () => {
    render(pad({ value: '1', length: 6 }));
    expect(screen.getByTestId('pin-dot-5', H)).toBeTruthy();
    expect(screen.queryByTestId('pin-dot-6', H)).toBeNull();
  });
  it('PP-1.6 secure false: each filled dot draws its own digit and hollow dots draw none', () => {
    render(pad({ value: '12', secure: false }));
    expect(within(dot(0)).getByText('1', H)).toBeTruthy();
    expect(within(dot(1)).getByText('2', H)).toBeTruthy();
    expect(within(dot(2)).queryByText(/\d/, H)).toBeNull();
  });
  it('PP-1.6 secure (the default): no digit text in the dots, and none of the typed digits in any prop of the dots subtree', () => {
    render(pad({ value: '7381', length: 6 }));
    const row = screen.getByTestId('pin-dots');
    expect(within(row).queryByText(/\d/, H)).toBeNull();
    // React elements in children carry an enumerable _owner fiber that is circular, so skip React internals and any repeat object.
    const seen = new WeakSet<object>();
    const safe = (_k: string, v: unknown) => {
      if (typeof v === 'function' || _k === '_owner' || _k === '_store') return undefined;
      if (v && typeof v === 'object') { if (seen.has(v)) return undefined; seen.add(v); }
      return v;
    };
    const props = JSON.stringify([row.props, ...row.findAll(() => true).map((n) => n.props)], safe);
    expect(props).not.toContain('7381');
    for (const d of ['7', '3', '8', '1']) expect(props).not.toMatch(new RegExp(`"(?:children|accessibilityLabel|accessibilityValue|text)":"[^"]*${d}`));
  });
  it('PP-1.6 secure true says nothing of the digits anywhere outside the keys', () => {
    const { toJSON } = render(pad({ value: '7381', length: 6 }));
    const s = JSON.stringify(toJSON());
    expect(s).not.toContain('7381');
    expect(screen.queryByLabelText(/7381/)).toBeNull();
    expect(screen.queryByText(/7381/, H)).toBeNull();
  });
});

describe('PP-1.7 spoken names', () => {
  it('PP-1.7 the dots row is one polite live element named by pinStatus', () => {
    render(pad({ label: 'Enter your PIN', value: '12' }));
    const row = screen.getByTestId('pin-dots');
    expect(row.props.accessibilityLabel).toBe('Enter your PIN, 2 of 4 digits typed');
    expect(row.props.accessible).toBe(true);
    expect(row.props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getAllByLabelText(/digits typed/)).toHaveLength(1);
  });
  it('PP-1.7 the name changes as digits are typed (announced on each press)', () => {
    const { rerender } = render(pad({ value: '' }));
    expect(screen.getByTestId('pin-dots').props.accessibilityLabel).toBe('PIN, 0 of 4 digits typed');
    rerender(pad({ value: '123' }));
    expect(screen.getByTestId('pin-dots').props.accessibilityLabel).toBe('PIN, 3 of 4 digits typed');
  });
  it('PP-1.7 secure true never says a digit in the dots name; the typed digits are not in it', () => {
    render(pad({ value: '90', length: 4, label: 'PIN' }));
    expect(screen.getByTestId('pin-dots').props.accessibilityLabel).toBe('PIN, 2 of 4 digits typed');
    expect(screen.getByTestId('pin-dots').props.accessibilityLabel).not.toMatch(/90/);
  });
  it('PP-1.7 each key is named by its digit; Delete by deleteLabel (default Delete) and shows that word', () => {
    render(pad({ value: '1' }));
    for (const d of '0123456789') expect(key(d).props.accessibilityLabel).toBe(d);
    expect(del().props.accessibilityLabel).toBe('Delete');
    expect(within(del()).getByText('Delete')).toBeTruthy();
  });
  it('PP-1.7 a custom deleteLabel is both the name and the drawn word', () => {
    render(pad({ value: '1', deleteLabel: 'Back' }));
    expect(del().props.accessibilityLabel).toBe('Back');
    expect(within(del()).getByText('Back')).toBeTruthy();
    expect(screen.queryByText('Delete')).toBeNull();
  });
  it('PP-1.7 all 11 keys are buttons', () => {
    render(pad());
    expect(screen.getAllByRole('button')).toHaveLength(11);
  });
});

describe('PP-1.8 error', () => {
  it('PP-1.8 draws the words as a polite alert under the dots; every dot edge is dangerText 2 wide', () => {
    const { c } = require('../theme').buildTheme() as { c: Record<string, string> };
    render(pad({ value: '12', error: 'Wrong PIN' }));
    const alert = screen.getByRole('alert');
    expect(within(alert).getByText('Wrong PIN')).toBeTruthy();
    expect(alert.props.accessibilityLiveRegion).toBe('polite');
    for (let i = 0; i < 4; i++) {
      const s = flat(screen.getByTestId(`pin-dot-${i}`, H).props.style);
      expect(s.borderColor).toBe(c.dangerText);
      expect(s.borderWidth).toBe(2);
    }
  });
  it('PP-1.8 the keys stay pressable with an error showing', () => {
    const onChange = jest.fn();
    render(pad({ value: '12', error: 'Wrong PIN', onChange }));
    fireEvent.press(key(5));
    expect(onChange).toHaveBeenCalledWith('125');
    expect(key(5).props.accessibilityState?.disabled).toBeFalsy();
  });
  it('PP-1.8 no error draws no alert', () => {
    render(pad());
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('PP-1.8 an empty-string error draws no alert', () => {
    render(pad({ error: '' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('PP-1.9 disabled', () => {
  it('PP-1.9 all 11 keys report disabled, look disabled and take no press', () => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    const { extras } = require('../theme').buildTheme() as { extras: Record<string, string> };
    render(pad({ value: '123', disabled: true, onChange, onComplete }));
    const keys = [...'0123456789'].map((d) => key(d)).concat(del());
    expect(keys).toHaveLength(11);
    for (const k of keys) {
      expect(k.props.accessibilityState).toMatchObject({ disabled: true });
      expect(flat(k.props.style).backgroundColor).toBe(extras.disabledFill);
      expect(flat(within(k).getAllByText(/./)[0]!.props.style).color).toBe(extras.disabledInk);
      fireEvent.press(k);
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });
  it('PP-1.9 disabled stays disabled with a value one digit short of full (onComplete cannot fire)', () => {
    const onComplete = jest.fn();
    render(pad({ value: '123', disabled: true, onComplete }));
    fireEvent.press(key(4));
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe('PP-1.10 controlled: stale values and double presses', () => {
  it('PP-1.10 two presses of 2 in one tick on stale value 1 call onChange("12") twice', () => {
    const onChange = jest.fn(); const onComplete = jest.fn();
    render(pad({ value: '1', onChange, onComplete }));
    fireEvent.press(key(2));
    fireEvent.press(key(2));
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, '12');
    expect(onChange).toHaveBeenNthCalledWith(2, '12');
    expect(onComplete).not.toHaveBeenCalled();
  });
  it('PP-1.10 the pad keeps no state of its own: it draws the parent value, not its presses', () => {
    render(pad({ value: '1' }));
    fireEvent.press(key(2));
    expect(screen.getByTestId('pin-dots').props.accessibilityLabel).toBe('PIN, 1 of 4 digits typed');
  });
});

describe('PP-1.11 web keys', () => {
  const web = (props: Record<string, unknown> = {}) => <P os="web"><PinPad label="PIN" value="" onChange={noop} testID="pin" {...props} /></P>;
  const kd = (el: unknown, k: string) => { const preventDefault = jest.fn(); fireEvent(el as never, 'keyDown', { key: k, nativeEvent: { key: k }, preventDefault }); return preventDefault; };
  beforeEach(() => (focusInto as jest.Mock).mockClear());
  it.each([...'0123456789'])('PP-1.11 key %s presses that digit', (d) => {
    const onChange = jest.fn();
    render(web({ onChange, value: '' }));
    const stop = kd(key(5), d);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(d);
    expect(stop).toHaveBeenCalled();
  });
  it('PP-1.11 typing the last digit on the keyboard fires onComplete once', () => {
    const onComplete = jest.fn();
    render(web({ value: '123', onComplete }));
    kd(key(5), '4');
    expect(onComplete).toHaveBeenCalledWith('1234');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
  it('PP-1.11 Backspace presses Delete', () => {
    const onChange = jest.fn();
    render(web({ onChange, value: '12' }));
    kd(key(5), 'Backspace');
    expect(onChange).toHaveBeenCalledWith('1');
  });
  it('PP-1.11 Backspace on an empty pad calls nothing', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    kd(key(5), 'Backspace');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-1.11 other keys do nothing and are not swallowed', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    for (const k of ['a', 'Enter', ' ', 'Tab', 'Delete']) {
      const stop = kd(key(5), k);
      expect(stop).not.toHaveBeenCalled();
    }
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-1.11 a disabled pad ignores the keyboard', () => {
    const onChange = jest.fn();
    render(web({ onChange, disabled: true }));
    kd(key(5), '3');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-1.11 a full pad ignores a digit key but Backspace works', () => {
    const onChange = jest.fn();
    render(web({ onChange, value: '1234' }));
    kd(key(5), '9');
    expect(onChange).not.toHaveBeenCalled();
    kd(key(5), 'Backspace');
    expect(onChange).toHaveBeenCalledWith('123');
  });
  it('PP-1.11 ArrowRight and ArrowLeft move focus to the next and previous key in reading order (blank skipped)', () => {
    render(web({ value: '1' }));
    kd(key(1), 'ArrowRight');
    expect(focusInto).toHaveBeenCalledTimes(1);
    kd(key(9), 'ArrowRight');
    expect(focusInto).toHaveBeenCalledTimes(2);
    kd(key(0), 'ArrowLeft');
    expect(focusInto).toHaveBeenCalledTimes(3);
  });
  it('PP-1.11 arrow keys do not change the value', () => {
    const onChange = jest.fn();
    render(web({ onChange }));
    kd(key(5), 'ArrowRight');
    expect(onChange).not.toHaveBeenCalled();
  });
  it('PP-1.11 phones attach no key handler', () => {
    render(<P os="ios"><PinPad label="PIN" value="" onChange={noop} testID="pin" /></P>);
    expect(key(5).props.onKeyDown).toBeUndefined();
  });
  it('PP-1.11 a focused key draws the shared web ring (CS-12 look); a phone draws none', () => {
    const ex = require('../tokensExtra') as { FOCUS: { width: number } };
    const { extras } = require('../theme').buildTheme({ os: 'web' }) as { extras: Record<string, string> };
    render(web());
    fireEvent(key(5), 'focus');
    expect(flat(key(5).props.style).borderColor).toBe(extras.focusRing);
    expect(flat(key(5).props.style).borderWidth).toBe(ex.FOCUS.width);
  });
});

describe('PP-1.12 targets and scale', () => {
  it('PP-1.12 at 200 percent text all 11 pressables are at least minTarget and the keys draw 56 with no fixed height', () => {
    const { minTarget } = require('../theme').buildTheme() as { minTarget: number };
    const tree = render(<P fontScale={2}><PinPad label="PIN" value="12" onChange={noop} testID="pin" /></P>);
    expectTargets(tree, minTarget);
    expectLabelled(tree);
    expectScalable(tree);
    for (const d of '0123456789') {
      const s = flat(key(d).props.style);
      expect(Number(s.minHeight)).toBeGreaterThanOrEqual(56);
      expect(Number(s.minWidth)).toBeGreaterThanOrEqual(56);
      expect(s.height).toBeUndefined();
    }
  });
  it('PP-1.12 three keys plus their gaps fit in 320 pt (key width 56 and a row gap of at most 40)', () => {
    render(pad());
    const row = screen.getByTestId('pin-row-0', H);
    const gap = Number(flat(row.props.style).gap ?? 0);
    expect(3 * 56 + 2 * gap).toBeLessThanOrEqual(320);
    expect(within(row).getAllByRole('button')).toHaveLength(3);
  });
  it('PP-1.12 the grid has 4 rows `${testID}-row-0..3` in the stated order', () => {
    render(pad());
    const labels = [0, 1, 2, 3].map((r) => within(screen.getByTestId(`pin-row-${r}`, H)).queryAllByRole('button').map((b) => b.props.accessibilityLabel));
    expect(labels).toEqual([['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['0', 'Delete']]);
  });
});

eachTheme('PP-1.13 PinPad contrast: key text 4.5:1 on key fill, key edge and filled dot 3:1 on page and surface', () => <PinPad label="PIN" value="12" onChange={noop} testID="pin" />, (tree, theme) => {
  const k = tree.getByTestId('pin-key-5');
  const s = flat(k.props.style);
  expect(s.backgroundColor).toBe(theme.c.fill);
  expect(flat(within(k).getByText('5').props.style).color).toBe(theme.c.ink);
  expect(contrast(theme.c.ink, theme.c.fill)).toBeGreaterThanOrEqual(4.5);
  expect(s.borderColor).toBe(theme.c.tabLine);
  for (const bg of [theme.c.bg, theme.c.surface]) {
    expect(contrast(theme.c.tabLine, bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(flat(tree.getByTestId('pin-dot-0', H).props.style).backgroundColor as string, bg)).toBeGreaterThanOrEqual(3);
  }
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
});

eachTheme('PP-1.13 PinPad error: dot edge dangerText is 3:1 on page and surface', () => <PinPad label="PIN" value="12" onChange={noop} error="Wrong PIN" testID="pin" />, (tree, theme) => {
  const edge = flat(tree.getByTestId('pin-dot-3', H).props.style).borderColor as string;
  expect(edge).toBe(theme.c.dangerText);
  expect(contrast(edge, theme.c.bg)).toBeGreaterThanOrEqual(3);
  expect(contrast(edge, theme.c.surface)).toBeGreaterThanOrEqual(3);
});

describe('PP-1.14 shipping', () => {
  it('PP-1.14 PinPad and its props type are exported from the entry', () => {
    expect(typeof (require('..') as Record<string, unknown>).PinPad).toBe('function');
  });
});
