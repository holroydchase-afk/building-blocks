# DateStamp

## What it is for
A small decorative stamp for a card's top-right corner, marked with the month, then the day (today by default).

```tsx
<DateStamp />                       // today
<DateStamp date={new Date(2026, 10, 3)} />
```

## Props
- `date`: the day to show; defaults to today.
- `testID` (default `date-stamp`).

## Accessibility
Not a control and decoration only, by choice: it repeats a date the card's own words already give, so it is hidden from screen readers and touches pass through it. A product that has no such words should say the date in the card's accessibility label instead. The text is the one fixed mark in the kit: `STAMP_MARK` (17 pt, 18 leading, semibold) with `allowFontScaling` off, because it is decoration that must fit its small box and is hidden from screen readers anyway. It never scales, in standard or Easy view. Because the stamp's text does not grow with the phone's text size setting, it does not meet 1.4.4 Resize Text on its own, so it must only repeat a date the card's scalable words already give.

Standards:
- WCAG 2.2: 1.1.1 Non-text Content
- Apple HIG: Accessibility

Stories: `src/native/stories/DateStamp.stories.tsx` (Light, Dark).
