// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-30.1..CG-30.5 DatePicker (SPEC-COMPONENT-GAPS batch P13; architect decision: optional peer, in-kit fallback). Written first (red) by qa-tdd, 2026-12-01.
//
// ===== CONTRACT for the engineer: src/native/components/DatePicker.tsx =====
// DatePicker({ label, value: Date | null, onChange(d: Date), mode = 'date' | 'time' | 'datetime', min?, max?, error?, locale?, hour12 = true, minuteStep = 5,
//   placeholder = 'Choose', doneLabel = 'Done', cancelLabel = 'Cancel', nextLabel = 'Next', backLabel = 'Back', previousMonthLabel = 'Previous month',
//   nextMonthLabel = 'Next month', now?: Date (what "today" and the starting time are; default new Date()), nativePicker?: NativePickerComponent | null, testID = 'datepicker' })
//   NativePickerProps = { mode: 'date' | 'time'; value: Date; min?: Date; max?: Date; locale?: string; onChange(d: Date): void; onDismiss(): void }.
// Trigger (testID): a Field-looking Pressable under a visible label (the label text is rendered), role button, accessibilityLabel `${label}, ${spokenValue}` or
//   `${label}, ${placeholder}` when value is null, accessibilityState.expanded, minHeight at least theme.minTarget. It shows formatDate(value, mode, { locale, hour12 }).
//   `error` renders below as role alert text (like Field) and sets aria-invalid on the trigger.
// Press the trigger: the in-kit panel opens under it (testID `${testID}-panel`), unless nativePicker is given and Platform.OS is ios or android (then the native path).
// In-kit date step: `${testID}-month-title` (Txt "March 2026", live region), `${testID}-prev-month` and `${testID}-next-month` (labelled buttons with the words in
//   previousMonthLabel/nextMonthLabel; disabled, still readable, when the whole month before/after is outside min/max), weekday initials row (hidden from screen readers),
//   `${testID}-grid` (onKeyDown), one cell per real day `${testID}-day-YYYY-MM-DD`: pressable, role button, label spokenDate(iso) plus ", today" when it is `now`'s day,
//   accessibilityState { selected, disabled }, minHeight at least theme.minTarget, tabIndex 0 on the one active day and -1 on the rest (roving). The selected day is not
//   color only: a heavier border than other cells and bold text. Days outside min/max are disabled. Start active day: value's day, else today, clamped into min/max.
//   Pressing a day selects it (draft); nothing is committed until Done. Keys on the grid: moveDay (arrows, Home/End, PageUp/PageDown, shift for year) moves the active
//   day (and the month); Escape cancels; the handler calls preventDefault for keys it uses.
// Time step: `${testID}-hour-earlier` / `-hour-later` / `-minute-earlier` / `-minute-later` (labelled "Earlier hour" etc, visible words), values `${testID}-hour-value` and
//   `${testID}-minute-value` (minute is two digits), with hour12 an `${testID}-ampm` toggle button; minute moves by minuteStep with addMinutes (carries into the hour).
//   Starting time is value's, else now's. mode 'datetime' goes date step -> (`${testID}-next`) -> time step (`${testID}-back` returns), Done on the last step.
// `${testID}-done` and `${testID}-cancel` are labelled buttons with visible words. Done calls onChange ONCE with a local Date built from the draft and clamped to min/max
//   (clampDate: 'day' unit in date mode, minutes otherwise), then closes. Cancel (or Escape) closes and never calls onChange. date mode keeps value's time of day, else 12:00.
// Native path: iOS buffers `onChange` from the native picker into the draft; Done commits once, Cancel changes nothing. Android: the native dialog's onChange commits once and
//   closes (datetime: date dialog, then time dialog, then commit); onDismiss closes without a change. Web never loads or renders the native picker, even if one is passed.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { contrast, ThemeProvider } from '..';
import { DatePicker, type NativePickerProps } from '../components/DatePicker';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const NOW = new Date(2026, 2, 3, 9, 30); // Tuesday 3 March 2026
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, number | string | undefined>;
type N = { props: Record<string, unknown>; type: unknown; children: unknown[]; findAll: (f: (n: N) => boolean) => N[] };
const el = (id: string) => screen.getByTestId(id) as unknown as N;
const textOf = (id: string) => el(id).findAll((n) => n.type === 'Text').map((t) => (t.children as unknown[]).join('')).join('');
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const setOS = (os: string) => jest.replaceProperty(Platform, 'OS', os as never);
function mount(props: Partial<React.ComponentProps<typeof DatePicker>> = {}) {
  const onChange = jest.fn();
  const view = render(<P><DatePicker label="Due date" value={null} onChange={onChange} now={NOW} testID="d" {...props} /></P>);
  return { onChange, ...view };
}
const open = () => press('d');
afterEach(() => { jest.restoreAllMocks(); });

eachTheme('CG-30.1/30.5 trigger and open calendar: labelled, scalable, targets, 4.5:1 text', (theme) => (
  <DatePicker label="Due date" value={new Date(2026, 2, 10, 12, 0)} onChange={() => {}} now={NOW} min={new Date(2026, 2, 5)} max={new Date(2026, 2, 25)} testID="d" key={theme.minTarget} />
), (tree, theme) => {
  fireEvent.press(tree.getByTestId('d'));
  expectLabelled(tree);
  expectScalable(tree);
  expectTargets(tree, theme.minTarget);
  const panelBg = String(flat((tree.getByTestId('d-panel') as unknown as N).props.style).backgroundColor);
  const colorOf = (id: string) => {
    const n = tree.getByTestId(id) as unknown as N;
    const t = n.findAll((x) => x.type === 'Text')[0] as N;
    return { text: String(flat(t.props.style).color), bg: flat(n.props.style).backgroundColor };
  };
  const plain = colorOf('d-day-2026-03-12');
  expect(contrast(plain.text, String(plain.bg && plain.bg !== 'transparent' ? plain.bg : panelBg))).toBeGreaterThanOrEqual(4.5);
  const sel = colorOf('d-day-2026-03-10');
  expect(sel.bg).toBeTruthy();
  expect(contrast(sel.text, String(sel.bg))).toBeGreaterThanOrEqual(4.5);
  const off = colorOf('d-day-2026-03-02');
  expect(contrast(off.text, panelBg)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(String(flat((tree.getByTestId('d-month-title') as unknown as N).props.style).color ?? theme.c.ink), panelBg)).toBeGreaterThanOrEqual(4.5);
});

describe('CG-30.1 trigger: visible label, value in the name, target', () => {
  it('shows the label and the formatted value, and names both for a screen reader', () => {
    mount({ value: new Date(2026, 2, 10, 14, 5) });
    expect(screen.getByText('Due date')).toBeTruthy();
    expect(screen.getByText('10 March 2026')).toBeTruthy();
    expect(screen.getByLabelText('Due date, Tuesday 10 March 2026')).toBeTruthy();
  });
  it('says the placeholder when there is no value, and the time for time and datetime mode', () => {
    const a = mount({ placeholder: 'Pick one' });
    expect(screen.getByLabelText('Due date, Pick one')).toBeTruthy();
    a.unmount();
    const b = mount({ mode: 'time', value: new Date(2026, 2, 3, 15, 5) });
    expect(screen.getByLabelText('Due date, 3:05 PM')).toBeTruthy();
    b.unmount();
    mount({ mode: 'datetime', value: new Date(2026, 2, 3, 15, 5), hour12: false });
    expect(screen.getByLabelText('Due date, Tuesday 3 March 2026, 15:05')).toBeTruthy();
  });
  it('is a button at least minTarget tall and tells expanded or collapsed', () => {
    mount();
    const t = el('d');
    expect(t.props.accessibilityRole).toBe('button');
    expect(Number(flat(t.props.style).minHeight)).toBeGreaterThanOrEqual(44);
    expect((t.props.accessibilityState as { expanded?: boolean }).expanded).toBe(false);
    open();
    expect((el('d').props.accessibilityState as { expanded?: boolean }).expanded).toBe(true);
  });
});

describe('CG-30.4 error and Done/Cancel words', () => {
  it('renders the error as an alert and marks the trigger invalid', () => {
    mount({ error: 'Pick a date in the future.' });
    expect(screen.getByText('Pick a date in the future.')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(el('d').props['aria-invalid']).toBe(true);
  });
  it('without an error there is no alert', () => {
    mount();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('Done and Cancel are labelled buttons with visible words, and their words can be set', () => {
    mount({ doneLabel: 'Set date', cancelLabel: 'Never mind' });
    open();
    expect(screen.getByLabelText('Set date')).toBeTruthy();
    expect(screen.getByText('Set date')).toBeTruthy();
    expect(screen.getByLabelText('Never mind')).toBeTruthy();
    expect(screen.getByText('Never mind')).toBeTruthy();
  });
});

describe('CG-30.2 onChange is clamped and cancel changes nothing', () => {
  it('Done after choosing a day calls onChange once with that local day, keeping the old time of day', () => {
    const { onChange } = mount({ value: new Date(2026, 2, 10, 14, 5) });
    open();
    press('d-day-2026-03-12');
    expect(onChange).not.toHaveBeenCalled();
    press('d-done');
    expect(onChange).toHaveBeenCalledTimes(1);
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-12', 14, 5]);
    expect(screen.queryByTestId('d-panel')).toBeNull();
  });
  it('with no value the day comes with 12:00', () => {
    const { onChange } = mount();
    open();
    press('d-day-2026-03-20');
    press('d-done');
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-20', 12, 0]);
  });
  it('Cancel closes without calling onChange, and reopening starts from the value again', () => {
    const { onChange } = mount({ value: new Date(2026, 2, 10, 12, 0) });
    open();
    press('d-day-2026-03-12');
    press('d-cancel');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('d-panel')).toBeNull();
    open();
    expect((el('d-day-2026-03-10').props.accessibilityState as { selected?: boolean }).selected).toBe(true);
    expect((el('d-day-2026-03-12').props.accessibilityState as { selected?: boolean }).selected).toBe(false);
  });
  it('Done without choosing anything commits the starting day, clamped into min and max', () => {
    const { onChange } = mount({ min: new Date(2026, 2, 8), max: new Date(2026, 2, 20) });
    open();
    press('d-done');
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-08');
  });
  it('days outside min and max are disabled and pressing one does nothing', () => {
    const { onChange } = mount({ value: new Date(2026, 2, 10), min: new Date(2026, 2, 5), max: new Date(2026, 2, 25) });
    open();
    expect((el('d-day-2026-03-04').props.accessibilityState as { disabled?: boolean }).disabled).toBe(true);
    expect((el('d-day-2026-03-05').props.accessibilityState as { disabled?: boolean }).disabled).toBe(false);
    expect((el('d-day-2026-03-25').props.accessibilityState as { disabled?: boolean }).disabled).toBe(false);
    expect((el('d-day-2026-03-26').props.accessibilityState as { disabled?: boolean }).disabled).toBe(true);
    press('d-day-2026-03-26');
    press('d-done');
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-10');
  });
  it('min after max still clamps (min wins) and does not crash', () => {
    const { onChange } = mount({ min: new Date(2026, 2, 12), max: new Date(2026, 2, 5) });
    open();
    press('d-done');
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-12');
  });
  it('time mode clamps the time to min and max on Done', () => {
    const { onChange } = mount({ mode: 'time', min: new Date(2026, 2, 3, 10, 0), max: new Date(2026, 2, 3, 10, 20) });
    open();
    expect(textOf('d-hour-value')).toBe('10');
    press('d-done');
    const got = onChange.mock.calls[0][0] as Date;
    expect([got.getHours(), got.getMinutes()]).toEqual([10, 0]);
    open();
    for (let i = 0; i < 6; i += 1) press('d-minute-later');
    press('d-done');
    const later = onChange.mock.calls[1][0] as Date;
    expect([later.getHours(), later.getMinutes()]).toEqual([10, 20]);
  });
});

describe('CG-30.5 calendar fallback: month, today, selected, names', () => {
  it('shows the month, steps with Previous and Next month buttons that have words, and crosses a year', () => {
    mount({ value: new Date(2026, 11, 20, 12, 0), now: new Date(2026, 11, 20) });
    open();
    expect(textOf('d-month-title')).toBe('December 2026');
    expect(screen.getByLabelText('Previous month')).toBeTruthy();
    expect(screen.getByText('Previous month')).toBeTruthy();
    press('d-next-month');
    expect(textOf('d-month-title')).toBe('January 2027');
    expect(screen.getByTestId('d-day-2027-01-31')).toBeTruthy();
    press('d-prev-month');
    press('d-prev-month');
    expect(textOf('d-month-title')).toBe('November 2026');
    expect(screen.queryByTestId('d-day-2026-11-31')).toBeNull();
  });
  it('draws leap day 29 February 2028 and not 29 February 2026', () => {
    mount({ value: new Date(2028, 1, 10, 12, 0), now: new Date(2028, 1, 10) });
    open();
    expect(screen.getByTestId('d-day-2028-02-29')).toBeTruthy();
    expect(screen.queryByTestId('d-day-2028-02-30')).toBeNull();
  });
  it('every day says its full name, today says so, and the selected day is not color only', () => {
    mount({ value: new Date(2026, 2, 10, 12, 0) });
    open();
    expect(screen.getByLabelText('Tuesday 3 March 2026, today')).toBeTruthy();
    expect(screen.getByLabelText('Tuesday 10 March 2026')).toBeTruthy();
    expect(screen.getByLabelText('Tuesday 31 March 2026')).toBeTruthy();
    const sel = el('d-day-2026-03-10');
    const other = el('d-day-2026-03-11');
    expect(Number(flat(sel.props.style).borderWidth ?? 0)).toBeGreaterThan(Number(flat(other.props.style).borderWidth ?? 0));
    const weight = (n: N) => String(flat((n.findAll((x) => x.type === 'Text')[0] as N).props.style).fontWeight ?? '400');
    expect(Number(weight(sel))).toBeGreaterThan(Number(weight(other)));
    expect((sel.props.accessibilityState as { selected?: boolean }).selected).toBe(true);
  });
  it('previous month is disabled (readable) when the month is the first allowed one', () => {
    mount({ min: new Date(2026, 2, 1) });
    open();
    expect((el('d-prev-month').props.accessibilityState as { disabled?: boolean }).disabled).toBe(true);
    expect((el('d-next-month').props.accessibilityState as { disabled?: boolean }).disabled).toBe(false);
  });
  it('weekday initials are hidden from screen readers (the cells say the full names)', () => {
    mount();
    open();
    expect(screen.queryByText('S', { hidden: false })).toBeNull();
    expect(screen.getAllByText('S', { hidden: true }).length).toBeGreaterThan(0);
  });
});

describe('CG-30.5 keyboard on the grid (web)', () => {
  const key = (k: string, extra: object = {}) => { const preventDefault = jest.fn(); fireEvent(screen.getByTestId('d-grid'), 'keyDown', { key: k, preventDefault, ...extra }); return preventDefault; };
  const active = () => screen.getAllByTestId(/^d-day-/).filter((n) => (n.props as { tabIndex?: number }).tabIndex === 0).map((n) => n.props.testID);
  it('starts with one tab stop on the selected day', () => {
    mount({ value: new Date(2026, 2, 10, 12, 0) });
    open();
    expect(active()).toEqual(['d-day-2026-03-10']);
  });
  it.each([['ArrowRight', '2026-03-11'], ['ArrowLeft', '2026-03-09'], ['ArrowDown', '2026-03-17'], ['ArrowUp', '2026-03-03'], ['Home', '2026-03-08'], ['End', '2026-03-14']])(
    '%s moves the one tab stop to %s and stops the page scrolling', (k, day) => {
      mount({ value: new Date(2026, 2, 10, 12, 0) });
      open();
      const pd = key(k);
      expect(active()).toEqual([`d-day-${day}`]);
      expect(pd).toHaveBeenCalled();
    });
  it('PageDown moves a month on and the grid follows; shift moves a year', () => {
    mount({ value: new Date(2026, 2, 10, 12, 0) });
    open();
    key('PageDown');
    expect(textOf('d-month-title')).toBe('April 2026');
    expect(active()).toEqual(['d-day-2026-04-10']);
    key('PageUp', { shiftKey: true });
    expect(textOf('d-month-title')).toBe('April 2025');
  });
  it('arrow keys stop at min and max', () => {
    mount({ value: new Date(2026, 2, 10, 12, 0), min: new Date(2026, 2, 10), max: new Date(2026, 2, 12) });
    open();
    key('ArrowLeft');
    expect(active()).toEqual(['d-day-2026-03-10']);
    key('ArrowRight'); key('ArrowRight'); key('ArrowRight');
    expect(active()).toEqual(['d-day-2026-03-12']);
  });
  it('Escape cancels and never calls onChange; other keys are left alone', () => {
    const { onChange } = mount({ value: new Date(2026, 2, 10, 12, 0) });
    open();
    const pd = key('a');
    expect(pd).not.toHaveBeenCalled();
    key('Escape');
    expect(screen.queryByTestId('d-panel')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('CG-30 time steppers and datetime', () => {
  it('shows the starting time, steps hours and minutes, carries minutes into the hour, and toggles AM/PM', () => {
    const { onChange } = mount({ mode: 'time' });
    open();
    expect([textOf('d-hour-value'), textOf('d-minute-value'), textOf('d-ampm')]).toEqual(['9', '30', 'AM']);
    expect(screen.getByLabelText('Earlier hour')).toBeTruthy();
    expect(screen.getByText('Later hour')).toBeTruthy();
    press('d-hour-later');
    expect(textOf('d-hour-value')).toBe('10');
    for (let i = 0; i < 6; i += 1) press('d-minute-later');
    expect([textOf('d-hour-value'), textOf('d-minute-value')]).toEqual(['11', '00']);
    press('d-minute-earlier');
    expect([textOf('d-hour-value'), textOf('d-minute-value')]).toEqual(['10', '55']);
    press('d-ampm');
    expect(textOf('d-ampm')).toBe('PM');
    press('d-done');
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-03', 22, 55]);
  });
  it('24 hour has no AM/PM and shows two-digit style hours as plain numbers', () => {
    mount({ mode: 'time', hour12: false, value: new Date(2026, 2, 3, 15, 5) });
    open();
    expect(screen.queryByTestId('d-ampm')).toBeNull();
    expect([textOf('d-hour-value'), textOf('d-minute-value')]).toEqual(['15', '05']);
  });
  it('hour wraps 12 to 1 on 12 hour and midnight is 12 AM', () => {
    mount({ mode: 'time', value: new Date(2026, 2, 3, 0, 0) });
    open();
    expect([textOf('d-hour-value'), textOf('d-ampm')]).toEqual(['12', 'AM']);
    press('d-hour-earlier');
    expect([textOf('d-hour-value'), textOf('d-ampm')]).toEqual(['11', 'PM']);
  });
  it('datetime: date step with Next, then time step with Back and Done, one onChange with both', () => {
    const { onChange } = mount({ mode: 'datetime', value: new Date(2026, 2, 10, 14, 5) });
    open();
    expect(screen.queryByTestId('d-done')).toBeNull();
    press('d-day-2026-03-12');
    press('d-next');
    expect(screen.queryByTestId('d-grid')).toBeNull();
    expect(textOf('d-hour-value')).toBe('2');
    press('d-back');
    expect(screen.getByTestId('d-grid')).toBeTruthy();
    expect((el('d-day-2026-03-12').props.accessibilityState as { selected?: boolean }).selected).toBe(true);
    press('d-next');
    press('d-hour-later');
    expect(onChange).not.toHaveBeenCalled();
    press('d-done');
    expect(onChange).toHaveBeenCalledTimes(1);
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-12', 15, 5]);
  });
  it('datetime Cancel on the time step changes nothing', () => {
    const { onChange } = mount({ mode: 'datetime' });
    open();
    press('d-next');
    press('d-cancel');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('CG-30 native path through the injected adapter', () => {
  let shown: NativePickerProps[];
  const Native = (p: NativePickerProps) => { shown.push(p); return null; };
  const last = () => shown[shown.length - 1] as NativePickerProps;
  beforeEach(() => { shown = []; });
  it('iOS buffers native changes until Done, so Cancel is honest', () => {
    setOS('ios');
    const { onChange } = mount({ nativePicker: Native, value: new Date(2026, 2, 10, 14, 5), min: new Date(2026, 2, 1), max: new Date(2026, 2, 30), locale: 'en-GB' });
    open();
    expect(screen.queryByTestId('d-grid')).toBeNull();
    expect(last().mode).toBe('date');
    expect(last().min).toEqual(new Date(2026, 2, 1));
    expect(last().max).toEqual(new Date(2026, 2, 30));
    expect(last().locale).toBe('en-GB');
    fireEvent.press(screen.getByTestId('d')); // a second press on the trigger must not double-open or commit
    React.act(() => last().onChange(new Date(2026, 2, 15, 14, 5)));
    expect(onChange).not.toHaveBeenCalled();
    press('d-cancel');
    expect(onChange).not.toHaveBeenCalled();
    open();
    React.act(() => last().onChange(new Date(2026, 2, 16, 14, 5)));
    press('d-done');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-16');
  });
  it('Android: the dialog commits once and closes; dismissing changes nothing', () => {
    setOS('android');
    const { onChange } = mount({ nativePicker: Native, value: new Date(2026, 2, 10, 14, 5) });
    open();
    React.act(() => last().onDismiss());
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('d-panel')).toBeNull();
    open();
    React.act(() => last().onChange(new Date(2026, 2, 15, 14, 5)));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(iso(onChange.mock.calls[0][0] as Date)).toBe('2026-03-15');
  });
  it('Android datetime: date dialog, then time dialog, then one commit', () => {
    setOS('android');
    const { onChange } = mount({ nativePicker: Native, mode: 'datetime', value: new Date(2026, 2, 10, 14, 5) });
    open();
    expect(last().mode).toBe('date');
    React.act(() => last().onChange(new Date(2026, 2, 15, 0, 0)));
    expect(onChange).not.toHaveBeenCalled();
    expect(last().mode).toBe('time');
    React.act(() => last().onChange(new Date(2026, 2, 15, 18, 45)));
    expect(onChange).toHaveBeenCalledTimes(1);
    const got = onChange.mock.calls[0][0] as Date;
    expect([iso(got), got.getHours(), got.getMinutes()]).toEqual(['2026-03-15', 18, 45]);
  });
  it('web never renders the native picker even when one is passed; the in-kit calendar opens', () => {
    setOS('web');
    mount({ nativePicker: Native });
    open();
    expect(shown).toHaveLength(0);
    expect(screen.getByTestId('d-grid')).toBeTruthy();
  });
  it('without an adapter, iOS uses the in-kit calendar', () => {
    setOS('ios');
    mount({ nativePicker: null });
    open();
    expect(screen.getByTestId('d-grid')).toBeTruthy();
  });
});
