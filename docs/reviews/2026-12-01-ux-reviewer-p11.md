# ux-reviewer, 2026-12-01: P11 OtpInput, SwipeableRow

Verdict: Ready. Visual score 8/10. I built both components for the web with react-native-web in a throwaway harness outside the repo (the repo's Storybook is unusable in a browser here), and drove it with Chrome headless at 390 and 320 wide, light Paper and dark Paper, with typing, a mouse drag swipe, the More button and Tab. I also read the code and ran the two test files (201 tests, plus the UX-R1 tests added after this review).

The critic's line: "A code box that is honest about being one field, and a swipe row that does not strand anyone who cannot swipe."

## Checks (label, role, state, 44 pt, scaling text, focus, reduce motion, contrast in dark)
- OtpInput: one input named "Sign-in code, 6 digits" (seen in the DOM as aria-label), `autocomplete="sms-otp"`, `inputmode="numeric"`, aria-invalid follows `error`; the six boxes are hidden from screen readers and are 44 high; at 390 they are 56 wide, at 320 they are 44.7 wide and the page has no sideways scroll (scrollWidth equals the window in all four shots). The active box gets a 2 pt accent edge (seen after typing "4a5b6": letters dropped, digits "123456" with the last box ringed); an error gives every box a 2 pt danger edge and the words below. Digits are ink on the page and box edges are `tabLine`, both 3:1 and 4.5:1 or better in all 40 sets (tested, not measured in the browser). Text scales (Txt, no allowFontScaling false).
- SwipeableRow: the content is one accessible item carrying the actions as custom actions (tested); More is a 44 high button with expanded state; a mouse drag past halfway opened the row and showed Archive and Delete as 88 x 44 buttons with words (light: white on rgb(173,55,29) and on rgb(179,38,30); dark: black on rgb(255,138,101) and rgb(96,20,16) on rgb(242,184,181)); a short drag snaps back (tested); pressing a button calls it once and closes (tested). Reduce Motion snaps with no timing call (tested; not seen in a browser).
- Measured in the browser: sizes, colours, DOM attributes, no horizontal scroll. Tested in jest only: contrast in all 40 sets, RTL, Reduce Motion, screen reader detection. Not verifiable here: VoiceOver or TalkBack reading, one-time-code autofill from a real message, paste from the clipboard on a phone, switch access, the phone's text size slider, backspace behaviour on a phone keyboard.

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P1 | V7 | OtpInput, web | The boxes row used the style `direction: 'ltr'`, which react-native-web rejects: the console showed "Invalid style property of direction" on every render | Fixed test first (otpInput.test.tsx UX-R1): no `direction` style; the row is `row`, or `row-reverse` in a right-to-left layout, so digits still read left to right. Re-shot: console clean |
| UX-R2 | P2 | V4 | SwipeableRow, 320 wide | A long action word ("Mark read") wraps to two lines in the fixed 88 pt button | Let the button grow to its words (minWidth 88) and measure the revealed width |
| UX-R3 | P2 | G9 | SwipeableRow, phone | A sighted touch user with no screen reader has no cue that a row swipes, and More is hidden for them by design | Document it, and let the app show a hint or `showMore`; consider a one-time peek |
| UX-R4 | P2 | V3 | SwipeableRow | The row paints the page colour (so the buttons stay hidden) and looks off inside a card of another colour | Add a `background` prop or read the parent surface when a second consumer needs it |
| UX-R5 | P2 | G12 | SwipeableRow, web | After clicking More the button keeps its 2 px accent ring (same as Field after a click); a mouse user sees it stay | Show the ring only for keyboard focus once the kit has a shared focus-visible helper |

## Cut list
Nothing to cut. The `digitsText` and `moreLabel` props are words with plain defaults, kept for other languages.

## Acceptance criteria for qa-tdd
UX-R1 (P1) has its failing test and is green. UX-R2 to UX-R5 are P2 and recorded only.

## For Chase
(1) Hearth can switch its sign-in code field to OtpInput (built from the spec, not extracted: Hearth's repo was not available in this lane). (2) A VoiceOver and TalkBack pass, a real SMS autofill and a switch access check are owed on a phone. (3) No decision needed.

Hard rules checked: CLEAN-1 pass (SPACE tokens, 16 px gutters and 4 px box gaps, nothing touches an edge at 320), CLEAN-2 pass (1 family: the system sans stack, seen in the shots), CLEAN-3 pass (primary: the accent; secondary: the danger red used only for the error edge and the delete button; neutral: ink, muted and the box edge grey), CLEAN-4 pass (label, boxes and error share one left edge at 16 px; box tops and digits align on one row), CLEAN-5 pass (label is the kit's headline Txt like Field, error is Field's alert, buttons use the accent fills of Button), CONTRAST-1 pass (digits ink on the page, action words white or dark on the fill; 4.5:1 in 40 sets by jest), CONTRAST-2 pass (box edges 3:1 against page and surface in 40 sets by jest; active edge is the accent), CONTRAST-3 pass (error is words plus the edge, the active box is an edge plus its position, danger is the word Delete), DARK-1 not verifiable (the components take dark only from ThemeProvider and add no appearance setting; whether the app follows the phone is the app's job), DARK-2 pass (dark shots use the theme's own lighter accent and a pale danger fill, not an inversion), DARK-3 not verifiable (no images in either component), DARK-4 pass (dark page rgb(18,18,18), ink off-white, no pure black or white surface drawn; the action text on the accent is the theme's accentInk), DARK-5 pass (no shadow or elevation drawn), DARK-6 pass (accent rgb(255,138,101) in dark against rgb(173,55,29) in light), DARK-7 pass (the 40 sets include the high-contrast pass, by jest), DARK-8 pass (light and dark stories both exist)

```findings
verdict: Ready
score: 8/10
UX-R1 | P1 | V7 | OtpInput, web | The boxes row used a style react-native-web rejects (direction), logging an error on every render | No direction style; row or row-reverse (fixed test first, re-shot clean)
UX-R2 | P2 | V4 | SwipeableRow, 320 wide | A long action word wraps in the fixed 88 pt button | Let the button grow to its words
UX-R3 | P2 | G9 | SwipeableRow, phone | A sighted touch user has no cue that a row swipes | Document it, hint or showMore, maybe a peek
UX-R4 | P2 | V3 | SwipeableRow | The row paints the page colour and looks off in a card of another colour | Add a background prop when a second consumer needs it
UX-R5 | P2 | G12 | SwipeableRow, web | The More button keeps its accent ring after a mouse click | Ring only for keyboard focus once a shared helper exists
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P11 components | phone | /tmp/claude-0/h (throwaway harness shots, not committed)
finding: UX-R1 | P1 | V7 | src/native/components/OtpInput.tsx | direction style rejected by react-native-web | row or row-reverse
finding: UX-R2 | P2 | V4 | src/native/components/SwipeableRow.tsx | Long action word wraps in a fixed 88 pt button | Grow to the words
finding: UX-R3 | P2 | G9 | src/native/components/SwipeableRow.tsx | No cue for a sighted touch user that the row swipes | Document, hint or showMore
finding: UX-R4 | P2 | V3 | src/native/components/SwipeableRow.tsx | Row paints the page colour | background prop later
finding: UX-R5 | P2 | G12 | src/native/components/SwipeableRow.tsx | More keeps its ring after a click | Keyboard-only ring later
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-01
agent: ux-reviewer
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: OtpInput and SwipeableRow stories, code, tests and harness screenshots (P11)
tool: agent-guard | ok | kill ux-reviewer not tripped
verdict: Ready
findings: 5
p0: 0
artifact: docs/reviews/2026-12-01-ux-reviewer-p11.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
