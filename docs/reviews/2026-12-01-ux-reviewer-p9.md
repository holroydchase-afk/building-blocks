# ux-reviewer, 2026-12-01: P9 PasswordField, KeyboardAvoidingForm, Banner, Stepper

Verdict: Ready. Visual score 8/10: all four are built from theme tokens (accent, ink, muted, `extras.edge`, the soft fills) and kit pieces (`Field`, `Button`, `Txt`, `NoticeBox`), one font family, nothing new in the palette. I looked at all four in a throwaway react-native-web page (Chrome headless, 390 and 320 wide, light Paper and dark Plum) and read the code and tests for the rest.

The critic's line: "The Show button is where my thumb already is. The stepper is the first one I have seen that does not just turn blue."

## Checks (label, role, state, 44 pt, scaling text, focus, reduce motion, contrast in dark)
- PasswordField: toggle is a button named "Show Password" or "Hide Password" with the word drawn on it (seen: 84 x 48 at 390 and 320); label, error alert and invalid state are `Field`'s; masked by default; autofill hints kept; no console and no accessibility prop carries the value (tested); box keeps its look in dark (seen).
- KeyboardAvoidingForm: padding on iPhone, height elsewhere; footer sits outside the scroll area so it rides above the keyboard; the scroll area flexes and has no fixed height (tested at font scale 2); the focused field is scrolled into view on `keyboardDidShow` (simulated); scroll uses `animated: !reduceMotion`.
- Banner: one live region (assertive for danger), buttons outside it, tone word always drawn (Note, Done, Warning, Problem), buttons 48 pt (seen), text on all four fills 4.5:1 in 40 sets (tested); light and dark seen.
- Stepper: list and list items with "Step 2 of 4, Profile, current"; check, number with heavy ring, or empty ring tell the states apart without color (seen); marks 3:1 on the page in 40 sets (tested); finished steps are 62 pt tall buttons (seen); names collapse to the current one under 80 pt per step (seen at 5 steps, 390 wide).
- Measured: contrast and targets (from the tests); sizes and layout in the shots. Not verifiable here: VoiceOver and TalkBack, the real keyboard covering or not covering the footer on a phone (D1: ask for a phone check), real-browser Enter and Space on the toggle and steps, and a keyboard focus ring on the kit `Button` (the harness took screenshots only).

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P2 | V7 | PasswordField, first frame | The toggle is placed from the input's measured box, so on the very first frame it sits at the top of the component, over the label, until `onLayout` runs | Hide it (opacity 0) until the box is measured, or place it with a flex row |
| UX-R2 | P2 | V6+V7 | Banner, light themes | The secondary action button (grey fill) nearly disappears into the soft tone fill, so "Manage storage" and "Close" read as plain words, not buttons | Give the action a visible edge or use the tinted variant on the banner |
| UX-R3 | P2 | CONTRAST-3 | Banner info tone in Paper | The info fill is the accent tint, which in Paper is warm red-pink and looks close to the danger fill; the tone word carries the meaning, so nothing breaks | Use `extras.infoSoft` for info (the spec's cool info hue), or accept since Notice uses the same fill |
| UX-R4 | P2 | W3 | Stepper | At 5 steps on a 390 wide phone the other names are hidden; the spoken labels still carry them | Say in docs that 5 or more steps on a phone show only the current name (done) |

## Cut list
Nothing to cut.

## Acceptance criteria for qa-tdd
None at P0 or P1. UX-R1 to UX-R4 are P2 and recorded only.

## For Chase
Nothing needed. A phone check is owed for the keyboard: open the `KeyboardAvoidingForm` story on a phone and tap the last field; the Create account button should stay above the keyboard. Not verifiable here.

Hard rules checked: CLEAN-1 pass (SPACE tokens, seen), CLEAN-2 pass (1 family in the shots), CLEAN-3 pass (accent, ink and muted, plus the theme's soft tone fills; no new colors), CLEAN-4 pass (words and markers share left edges in the shots; the toggle is on the field's right edge), CLEAN-5 pass (Field, Button and Notice's box reused, not copied), CONTRAST-1 pass (Banner text on all four fills 4.5:1 in 40 sets, tested), CONTRAST-2 pass (stepper marks 3:1 on the page in 40 sets, tested), CONTRAST-3 pass (Banner has a tone word, Stepper has a check or a number and a ring weight), DARK-1 not verifiable (follows the theme's dark flag in the code; no system setting was changed), DARK-4 not verifiable (the page behind was my harness, none of the four draws a page surface), DARK-5 pass (no elevation or shadow drawn; Banner is told apart from the page by its soft fill and a quiet edge), DARK-6 pass (Plum dark seen: the theme's own lighter accent, not inverted)

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | V7 | PasswordField, first frame | The toggle sits over the label until the first layout | Hide it until measured
UX-R2 | P2 | V6+V7 | Banner, light themes | The grey action button melts into the soft fill | Visible edge or tinted variant
UX-R3 | P2 | CONTRAST-3 | Banner info in Paper | Info fill looks close to danger; the word carries the meaning | Use the info hue
UX-R4 | P2 | W3 | Stepper | Names collapse to the current one from 5 steps on a phone | Documented
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P9 components | phone | /tmp/claude-0/h9 (throwaway harness shots, not committed)
finding: UX-R1 | P2 | V7 | src/native/components/PasswordField.tsx | Toggle sits over the label until the first layout | Hide until measured
finding: UX-R2 | P2 | V6+V7 | src/native/components/Banner.tsx | Grey action button melts into the soft fill | Visible edge or tinted variant
finding: UX-R3 | P2 | CONTRAST-3 | src/native/components/Banner.tsx | Info fill close to danger in Paper | Use the info hue
finding: UX-R4 | P2 | W3 | src/native/components/Stepper.tsx | Names collapse from 5 steps on a phone | Documented
verdict: Ready
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```
