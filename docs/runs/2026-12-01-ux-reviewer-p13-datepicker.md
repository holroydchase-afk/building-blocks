# ux-reviewer run, 2026-12-01: P13 DatePicker

Hi, I'm the UX reviewer. I looked at DatePicker's in-kit calendar, time step and trigger against the baseline (label, role, state, 44 pt, scaling text, focus, reduce motion, dark contrast).
I rendered the real component in a throwaway react-native-web page outside the repo (Chrome through Playwright) at 390 and 320 wide, light and dark, and measured it. No phone, screen reader or native picker was available.

Measured: no sideways scroll at 390 or 320 (all modes); day text 17.2:1 light and 15.0:1 dark on the panel; selected day 6.3:1 light and 9.1:1 dark; disabled day 7.3:1 and 7.7:1; selected has a 3 pt ring and bold number as well as its fill; arrow keys and PageDown move focus and the month, Escape closes and returns focus to the trigger; day cells are 44 pt tall at both widths.

UX-R1 | P2 | DatePicker calendar at 320 | day cells are 44 tall but 34 wide inside a padded Card (the grid divides the host's width by seven; 44 wide at 390); the host decides the width | recorded, documented; give the picker at least 308 pt where the screen allows
UX-R2 | P2 | month buttons | "Previous month" and "Next month" wrap to two lines on narrow phones (66 pt tall against 48 for Done) | recorded; shorter visible words would need a props decision
UX-R3 | P2 | datetime time step | the chosen day is not shown on the time step, so after Next the person cannot see which day they are timing | recorded
UX-R4 | P2 | day cells on the web | keyboard focus uses the browser's default outline, not the theme's focus ring (Select and Field draw theirs) | recorded
UX-R5 | P2 | native path | the iOS spinner inside our panel, the Android dialog and VoiceOver and TalkBack behavior are unproven | needs a phone

Hard rules checked: no product words in the new src, stories and docs (grep of the new files, and the repo's own test); no network (the adapter only requires the optional package); no allowFontScaling false (expectScalable over all 40 theme sets); target heights from theme.minTarget and the kit Button (no literal 44, 48 or 60 in the new files); colors from theme.c and theme.extras (no hex in the new files); Light and Dark stories only, no Easy view; reduce motion: nothing animates; dark contrast measured above and tested at 4.5:1 across all 40 theme sets; not verifiable here: the native picker on a device, screen reader announcements, real focus ring on every theme (measured on one theme, "paper", in the harness)

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | G8 | DatePicker at 320px | Day cells are 34 wide in a padded card | Give it 308 pt or more
UX-R2 | P2 | V8 | Month buttons | The words wrap on narrow phones | Shorter visible words later
UX-R3 | P2 | G10 | Datetime time step | The chosen day is not shown | Show the date above the steppers
UX-R4 | P2 | V7 | Day cells on the web | Default browser focus outline | Draw the theme focus ring
UX-R5 | P2 | W4 | Native path | Unproven on a device | Try on a phone
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P13 DatePicker | phone and web | src/native/stories/DatePicker.stories.tsx
finding: UX-R1 | P2 | G8 | src/native/components/_internal/CalendarGrid.tsx | day cells 34 wide at 320 in a padded card | document the width
finding: UX-R2 | P2 | V8 | src/native/components/_internal/CalendarGrid.tsx | month button words wrap | shorter words later
finding: UX-R3 | P2 | G10 | src/native/components/DatePicker.tsx | time step does not show the day | show it
finding: UX-R4 | P2 | V7 | src/native/components/_internal/CalendarGrid.tsx | default focus outline on day cells | theme ring
finding: UX-R5 | P2 | W4 | src/native/datepickerNative.tsx | native path unproven on a device | phone check
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```
