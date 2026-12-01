# ux-reviewer, 2026-12-01: P6 Accordion, Slider

Verdict: Ready. Visual score 8/10: both components are built from theme tokens only (accent, extras.track, c.muted, SPACE), one font set, no new colors. I looked at both in a throwaway react-native-web page (Chrome headless, 390 and 320 wide, light Paper and dark Plum, open and closed items) and read the code and tests for the rest.

The critic's line: "The slider is honest about its number. Shame the blue part starts half a thumb late."

## Checks (label, role, state, 44 pt, scaling text, focus, reduce motion, contrast in dark)
- Accordion: header is a button named by its title with expanded state; target is minHeight `theme.minTarget` (tested in 40 sets); title and detail are scalable text, never truncated; the settled body is a plain view so 200 percent text cannot clip (tested at fontScale 2); focus ring via `useWebFocusRing`; no tween with Reduce Motion (tested); chevron is hidden from screen readers; dark Plum shot reads correctly (muted chevron, ink text).
- Slider: role adjustable with min, max, now and text; increment and decrement actions; touch area full width and at least `theme.minTarget` tall (tested); label and value drawn as text (seen at 390 and 320); track, fill and thumb 3:1 against the page in 40 sets (tested); disabled keeps ink text; no gesture-only path (tap, actions and keys all work); RTL mirrors (tested).
- Measured: the contrast and target numbers (from the tests); layout in the shots. Inferred or not verifiable here: VoiceOver and TalkBack behavior on a phone; real-browser Enter and Space on the Accordion header and the arrow keys on the Slider (the harness took screenshots only, no key events); 200 percent text on a real phone (covered by jest at fontScale 2, not seen).

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P2 | G12+W6 | Slider, screen reader | The visible label and value text are separate stops, then the slider says both again, so VoiceOver reads the name and value twice | Hide the drawn words row from screen readers (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`) since the slider carries both |
| UX-R2 | P2 | V4+CLEAN-4 | Slider, Accordion, web | The 2 px focus-ring border takes space at rest, so the track starts 2 px right of the label and an item's title sits 2 px right of its open body | Draw the ring as an outline or shadow, or pad the body and label by the same 2 px |
| UX-R3 | P2 | V4 | Slider | The blue fill starts half a thumb inside the track, leaving a grey gap at the left end | Start the fill at the track's left edge and end it at the thumb's centre |
| UX-R4 | P2 | W5 | Slider, disabled | Fill and track are nearly the same grey, so the filled part is not distinguishable; only the thumb shows the value | Draw the disabled fill a step darker than the track (still 3:1), or keep the number as the cue and say so in the docs |
| UX-R5 | P2 | V3 | Accordion | No line between items, so closed headers run together and the open body butts into the next header | Add a hairline (Divider) between items |

## Cut list
Nothing to cut. The `SeveralOpenLight` story could be dropped if a story count matters; kept because it shows `multiple`.

## Acceptance criteria for qa-tdd
None at P0 or P1. UX-R1 to UX-R5 are P2 and recorded only.

## For Chase
Nothing needed. A VoiceOver and TalkBack check of the slider swipe and the accordion on a phone is still owed (not verifiable here).

Hard rules checked: CLEAN-1 pass (SPACE tokens, seen in the shots), CLEAN-2 pass (1 family in the shots), CLEAN-3 pass (accent, muted grey and the track grey; no new colors), CLEAN-4 fail (UX-R2, 2 px), CLEAN-5 pass (Txt and theme tokens, same header look as ListRow), CONTRAST-1 pass (text is Txt ink and muted, tested elsewhere; value text is ink), CONTRAST-2 pass (track, fill, thumb 3:1 against the page, 40 sets tested), CONTRAST-3 pass (value drawn as text, expanded state also in the chevron direction and the body), DARK-1 pass (follows the theme's dark flag), DARK-2 pass (Plum dark seen: accent is the theme's own, not inverted), DARK-4 not verifiable (the page behind was my harness, the components draw no surface), DARK-5 pass (no elevation or shadow drawn), DARK-6 pass (accent is the theme's lighter dark accent in the Plum shot)

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | G12+W6 | Slider, screen reader | Label and value are read twice (drawn words, then the slider) | Hide the drawn words row from screen readers
UX-R2 | P2 | V4+CLEAN-4 | Slider and Accordion, web | The focus-ring border shifts content 2 px at rest | Use an outline or pad the neighbours by the same 2 px
UX-R3 | P2 | V4 | Slider | The fill starts half a thumb inside the track | Start the fill at the track's left edge
UX-R4 | P2 | W5 | Slider, disabled | The filled part is not distinguishable from the track | Draw the disabled fill a step darker, still 3:1
UX-R5 | P2 | V3 | Accordion | No line between items | Add a hairline between items
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P6 components | phone | /tmp/h (throwaway harness shots, not committed)
finding: UX-R1 | P2 | G12+W6 | src/native/components/Slider.tsx | Label and value read twice by a screen reader | Hide the drawn words row
finding: UX-R2 | P2 | V4+CLEAN-4 | src/native/components/Slider.tsx | Focus ring border shifts content 2 px | Outline or pad
finding: UX-R3 | P2 | V4 | src/native/components/Slider.tsx | Fill starts half a thumb inside the track | Start at the left edge
finding: UX-R4 | P2 | W5 | src/native/components/Slider.tsx | Disabled fill not distinguishable from track | Darker disabled fill, 3:1
finding: UX-R5 | P2 | V3 | src/native/components/Accordion.tsx | No line between items | Add a hairline
verdict: Ready
rechecked: no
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
input: Accordion and Slider stories, code, tests and harness screenshots (P6)
tool: agent-guard | ok | kill ux-reviewer not tripped
verdict: Ready
findings: 5
p0: 0
artifact: docs/reviews/2026-12-01-ux-reviewer-p6.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
