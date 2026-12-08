# ux-reviewer run, 2026-12-01: P8 Popover

Hi, I'm the UX reviewer. I looked at Popover's story, props and a11y against the baseline (label, role, state, 44 pt, scaling text, focus, reduce motion, dark contrast).
Review was from the code, tests and story; no device, real browser or screen reader was available, so focus movement and VoiceOver and TalkBack behavior are unproven (needs a phone and a browser).

UX-R1 | P1 | Popover | G3/W4: the visible title was plain text, so a screen reader's heading list could not find the panel's heading; now role header, level 2 | fixed test-first (popoverReview.test.tsx UX-R1)
UX-R2 | P2 | Popover | the anchored panel is as wide as the trigger (never under 220) and has no width prop, so a wide trigger gets a wide panel and a short one a narrow one; long content scrolls | recorded
UX-R3 | P2 | Popover | the panel container takes programmatic focus (tabIndex -1) and a browser may draw its default outline on it; check in a real browser | recorded
UX-R4 | P2 | Popover | on a phone the sheet's own screen-reader focus is left to BottomSheet (aria-modal); not moved into the heading; check with VoiceOver and TalkBack | recorded
UX-R5 | P2 | Popover | Escape is handled on the panel, so it works only while focus is inside it (it is moved there on open); a click on non-focusable panel text keeps focus inside, tested only with a key event | recorded

Hard rules checked: no product words in src, stories or docs (grep of the new files); no network; no allowFontScaling false (expectScalable in tests); target heights from theme.minTarget (no literal 44, 48, 60); colors from theme.c and theme.extras (no hex); Light and Dark stories only, no Easy view; reduce motion: the phone sheet uses BottomSheet's fade, the anchored panel has no animation; dark contrast: ink on surface 4.5:1 tested in all 40 theme sets; not verifiable here: real focus ring and focus return in a browser, screen reader announcements, rendering at 390 and 320 wide (no browser harness was run)

```findings
verdict: Ready
score: 9/10
UX-R1 | P1 | G3 | Popover story, 390px | The title is plain text, so a heading list cannot find it | Make it a level 2 heading (fixed)
UX-R2 | P2 | V8 | Popover on the web | The panel is as wide as the trigger, with no width option | Add a width prop later
UX-R3 | P2 | V7 | Popover on the web | The focused panel may show a default outline | Check in a real browser
UX-R4 | P2 | W4 | Popover on a phone | Screen reader focus into the sheet is unproven | Try with VoiceOver and TalkBack
UX-R5 | P2 | W2 | Popover on the web | Escape works only while focus is inside the panel | Check in a real browser
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P8 Popover | phone | src/native/stories/Popover.stories.tsx
finding: UX-R1 | P1 | G3 | src/native/components/Popover.tsx | title not a heading | role header level 2
finding: UX-R2 | P2 | V8 | src/native/components/_internal/AnchoredLayer.tsx | panel width follows the trigger, no width prop | add a width prop later
finding: UX-R3 | P2 | V7 | src/native/components/Popover.tsx | possible default outline on the focused panel | check in a browser
finding: UX-R4 | P2 | W4 | src/native/components/Popover.tsx | sheet screen reader focus unproven | phone check
finding: UX-R5 | P2 | W2 | src/native/components/Popover.tsx | Escape only while focus is inside | browser check
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```
