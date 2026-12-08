// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30 post-build tests by qa-tdd (2026-12-01): edges the build revealed. Contract as in datePicker.test.tsx.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform } from 'react-native';
import { ThemeProvider } from '..';
import { DatePicker, type NativePickerProps } from '../components/DatePicker';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const NOW = new Date(2026, 2, 3, 9, 30);
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function mount(props: Partial<React.ComponentProps<typeof DatePicker>> = {}) {
  const onChange = jest.fn();
  render(<P><DatePicker label="Due date" value={null} onChange={onChange} now={NOW} testID="d" {...props} /></P>);
  return onChange;
}
const text = (id: string) => (screen.getByTestId(id).props.children as string[] | string);
afterEach(() => { jest.restoreAllMocks(); });

describe('CG-30 post-build edges', () => {
  it('works with no `now` prop (real clock) and opens on a real month', () => {
    const onChange = render(<P><DatePicker label="Due" value={null} onChange={jest.fn()} testID="d" /></P>);
    fireEvent.press(screen.getByTestId('d'));
    expect(screen.getByTestId('d-grid')).toBeTruthy();
    expect(screen.getAllByTestId(/^d-day-/).length).toBeGreaterThanOrEqual(28);
    onChange.unmount();
  });
  it('time mode keeps the value on its own day, not today', () => {
    const onChange = mount({ mode: 'time', value: new Date(2026, 5, 20, 8, 0) });
    press('d');
    press('d-hour-later');
    press('d-done');
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours()]).toEqual(['2026-06-20', 9]);
  });
  it('a value before min starts at min and Done commits min, never the old value', () => {
    const onChange = mount({ value: new Date(2026, 0, 5, 12, 0), min: new Date(2026, 2, 1), max: new Date(2026, 2, 31) });
    press('d');
    expect(screen.getByTestId('d-month-title').props.children).toBe('March 2026');
    press('d-done');
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-01');
  });
  it('Next month from the 31st lands on the last day of a shorter month and stays pickable', () => {
    const onChange = mount({ value: new Date(2026, 0, 31, 12, 0), now: new Date(2026, 0, 31) });
    press('d');
    press('d-next-month');
    expect(screen.getByTestId('d-month-title').props.children).toBe('February 2026');
    expect(screen.getAllByTestId(/^d-day-/).filter((n) => (n.props as { tabIndex?: number }).tabIndex === 0).map((n) => n.props.testID)).toEqual(['d-day-2026-02-28']);
    press('d-day-2026-02-28');
    press('d-done');
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-02-28');
  });
  it('Next month is disabled when the month after has no allowed day', () => {
    mount({ max: new Date(2026, 2, 31) });
    press('d');
    expect(screen.getByTestId('d-next-month').props.accessibilityState).toMatchObject({ disabled: true });
    press('d-next-month');
    expect(screen.getByTestId('d-month-title').props.children).toBe('March 2026');
  });
  it('datetime clamps the combined date and time to max on Done', () => {
    const onChange = mount({ mode: 'datetime', value: new Date(2026, 2, 10, 11, 0), max: new Date(2026, 2, 10, 11, 30) });
    press('d');
    press('d-next');
    press('d-hour-later');
    press('d-done');
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-10', 11, 30]);
  });
  it('Escape on the time step cancels', () => {
    const onChange = mount({ mode: 'time' });
    press('d');
    fireEvent(screen.getByTestId('d-panel'), 'keyDown', { key: 'Escape', preventDefault: jest.fn() });
    expect(screen.queryByTestId('d-panel')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('pressing the trigger while open keeps the draft (no reset)', () => {
    const onChange = mount({ value: new Date(2026, 2, 10, 12, 0) });
    press('d');
    press('d-day-2026-03-12');
    press('d');
    press('d-done');
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-12');
  });
  it('a value that changes while closed shows in the trigger and the next open', () => {
    const view = render(<P><DatePicker label="Due" value={new Date(2026, 2, 10, 12, 0)} onChange={jest.fn()} now={NOW} testID="d" /></P>);
    view.rerender(<P><DatePicker label="Due" value={new Date(2026, 2, 15, 12, 0)} onChange={jest.fn()} now={NOW} testID="d" /></P>);
    expect(screen.getByText('15 March 2026')).toBeTruthy();
    fireEvent.press(screen.getByTestId('d'));
    expect(screen.getByTestId('d-day-2026-03-15').props.accessibilityState).toMatchObject({ selected: true });
  });
  it('minuteStep 1 moves one minute and 15 moves a quarter hour, wrapping the hour', () => {
    mount({ mode: 'time', minuteStep: 15, value: new Date(2026, 2, 3, 9, 50) });
    press('d');
    press('d-minute-later');
    expect([text('d-hour-value'), text('d-minute-value')]).toEqual(['10', '05']);
  });
});

describe('CG-30 post-build native edges', () => {
  let shown: NativePickerProps[];
  const Native = (p: NativePickerProps) => { shown.push(p); return null; };
  const last = () => shown[shown.length - 1] as NativePickerProps;
  beforeEach(() => { shown = []; });
  it('Android datetime: dismissing the first dialog stops the whole flow with no change', () => {
    jest.replaceProperty(Platform, 'OS', 'android' as never);
    const onChange = mount({ nativePicker: Native, mode: 'datetime' });
    press('d');
    React.act(() => last().onDismiss());
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('d-panel')).toBeNull();
    press('d');
    expect(last().mode).toBe('date');
  });
  it('iOS datetime: native date, Next, native time, Done commits once with both', () => {
    jest.replaceProperty(Platform, 'OS', 'ios' as never);
    const onChange = mount({ nativePicker: Native, mode: 'datetime', value: new Date(2026, 2, 10, 14, 5) });
    press('d');
    React.act(() => last().onChange(new Date(2026, 2, 12, 0, 0)));
    press('d-next');
    expect(last().mode).toBe('time');
    React.act(() => last().onChange(new Date(2026, 2, 12, 16, 40)));
    expect(onChange).not.toHaveBeenCalled();
    press('d-done');
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-12', 16, 40]);
  });
  it('native picker is told the value it should show and the Android dialog is not wrapped in our panel', () => {
    jest.replaceProperty(Platform, 'OS', 'android' as never);
    mount({ nativePicker: Native, value: new Date(2026, 2, 10, 14, 5) });
    press('d');
    expect(last().value).toEqual(new Date(2026, 2, 10, 14, 5));
    expect(screen.queryByTestId('d-done')).toBeNull();
  });
});
