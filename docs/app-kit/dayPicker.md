# dayPicker

## What it is for
The dates and words behind a day-picker sheet. Plain functions with fixed English tables (no Intl), so a test and every phone say the same thing. Days travel as `YYYY-MM-DD`.

## Usage
```ts
import { quickDays, monthGrid, dayLabel, shiftMonth } from '@holroyd/building-blocks/app-kit';
quickDays(new Date());   // Today, Tomorrow, coming Saturday
monthGrid(2026, 10);     // weeks of 7, null padding
dayLabel('2026-11-28');  // 'Saturday, Nov 28'
shiftMonth(2026, 0, -1); // { year: 2025, month0: 11 }
```

## Do and don't
**Do** keep the string form for storage and compare. **Don't** pass a month as 1 to 12: `month0` is 0 for January. `parseIso` gives null for non-real days like 2026-02-30 and `dayLabel` gives an empty string. When today is Saturday the "Saturday" chip is a week out.
