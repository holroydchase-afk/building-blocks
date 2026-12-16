# DatePicker

## What it is for
Choosing a day, a time, or both, from a field-looking button. On iOS and Android it can use the phone's own picker; on the web and in any app that did not install the optional native package it uses a calendar and time steppers built from this kit, so every platform behaves the same. gluestack has no date picker; this follows the common "field that opens a calendar" pattern, with the keyboard and screen reader behavior of the WAI-ARIA date picker dialog.

```tsx
import { DatePicker } from '@holroyd/building-blocks/native';
// Optional, phones only (see "The native picker" below):
import { NativeDateTimePicker } from '@holroyd/building-blocks/datepicker-native';
```

## Props
- `label`: the visible label above the trigger, and the first words of its spoken name.
- `value`: a `Date`, or `null` for nothing chosen yet (the trigger shows `placeholder`).
- `onChange(date)`: called once, when Done is pressed, with a local `Date` clamped into `min` and `max`. Cancel and Escape never call it.
- `mode`: `'date'` (default), `'time'` or `'datetime'` (the day first, then the time).
- `min`, `max`: the earliest and latest allowed. Days outside are disabled; times are clamped on Done. If `min` is after `max`, `min` wins.
- `error`: words under the trigger, announced as an alert; marks the trigger invalid. The error words are also the trigger's `accessibilityHint`, `aria-invalid` is true, and on the web `aria-describedby` points at the alert's id; an empty error gives none of that.
- `disabled`: the trigger cannot be opened; it reads as disabled to screen readers and takes the disabled fill and muted words. Shows nothing when pressed.
- `locale`: a BCP 47 tag. With one, the trigger's words come from `Intl.DateTimeFormat`; without, fixed English tables ("3 March 2026", "3:05 PM"). The calendar's month and day names stay English: this version has English tables only.
- `hour12` (default `true`), `minuteStep` (default 5).
- Words, all with plain defaults: `placeholder` "Choose", `doneLabel`, `cancelLabel`, `nextLabel`, `backLabel`, `previousMonthLabel`, `nextMonthLabel`.
- `now`: what "today" and the starting time are; set it in tests and stories.
- `nativePicker`: the component from the `datepicker-native` subpath, or `null`.
- `testID`: the trigger; the panel is `${testID}-panel`, days `${testID}-day-YYYY-MM-DD`, buttons `${testID}-done`, `-cancel`, `-next`, `-back`.

A day with no time (`mode="date"`) keeps the old value's time of day, or 12:00 when there was none (noon never falls in a daylight saving gap). Dates are built from local parts, never UTC, so the day does not move with the phone's time zone. Pure helpers (`clampDate`, `formatDate`, `spokenDate`, `moveDay`, `monthGrid` and more) live in `@holroyd/building-blocks/app-kit` (`dateMath.ts`), React-free.

## The native picker
`@react-native-community/datetimepicker` is an OPTIONAL peer (`~9.2.2`, the version Expo SDK 58 bundles). Install it only if you want the phone's own picker, then pass it in:

```tsx
<DatePicker label="Due" value={d} onChange={setD} nativePicker={NativeDateTimePicker} />
```

`NativeDateTimePicker` is `null` when the package is missing, and DatePicker then uses the in-kit calendar. The main entry never imports the package, so apps that skip it pay nothing. On iOS the native spinner sits inside our panel and Done and Cancel stay ours, so Cancel is honest; on Android the system dialog commits once. The web never loads it.

## Do and don't
**Do**
- Give `min` and `max` when the app has rules; the calendar disables those days with a reason a screen reader can hear (disabled, still readable).
- Put the error words next to the field, as for any field.

**Don't**
- Don't pass `nativePicker` from anywhere but the subpath; importing the package in your own code defeats the optional peer.
- Don't use it for a birth date years back: it steps a month at a time (PageUp and PageDown move a month, Shift a year).

## Accessibility
The trigger is a button named "Due date, Tuesday 10 March 2026" (the value is in the name) and says whether it is open: `expanded` on iOS and Android, `aria-expanded` on the web. The calendar's month title is a live region; Previous month and Next month are buttons with words, disabled but readable at the ends of the allowed range. Every day cell says its full name ("Tuesday 3 March 2026", plus "today") and is at least 44 pt tall. On iOS and Android a day cell is a button that reports selected and disabled. On the web the calendar is a date grid as in the ARIA Authoring Practices date picker: the days sit in a `grid` named by the month ("March 2026"), its first `row` is the column header row (seven `columnheader`s that show the weekday initials and are named by the full weekday, "Sunday" to "Saturday"), each week is a `row` of seven `gridcell`s (the blank days before the 1st and after the last day are empty cells), the chosen day carries `aria-selected="true"` (no other day carries `aria-selected`), and a day outside the allowed range carries `aria-disabled`. The selected day has a heavy ring and bold numbers as well as its fill, so it is not color alone. On iOS and Android the weekday initials are hidden from screen readers (the cells say the full names). On a 320 pt-wide window the seven columns are about 41 pt wide: the height meets the 44 pt target, the width is a known gap (UX-R1).

Keyboard (web): arrow keys move a day or a week, Home and End go to the start and end of the week, PageUp and PageDown a month (Shift a year), Enter or Space picks, Escape cancels. One day holds the tab stop. Time steppers are buttons with words (Earlier hour, Later minute); AM or PM is a button, not a gesture. Text scales with the phone's setting; text and the selected day are 4.5:1 in every theme and mode.

Standards:
- WCAG 2.2: 1.4.1 Use of Color; 1.4.3 Contrast (Minimum); 2.1.1 Keyboard; 2.5.8 Target Size (Minimum); 3.3.1 Error Identification; 4.1.2 Name, Role, Value
- Apple HIG: Pickers
- Material 3: Date pickers; Time pickers

Stories: `src/native/stories/DatePicker.stories.tsx` (Light, Dark; in-kit picker only).
