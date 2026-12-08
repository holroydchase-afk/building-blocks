# ux-reviewer run, 2026-12-03: states web pass (PR D, M2.4, CS2-22 and CS2-23)

Hi, I'm the UX reviewer. I tabbed through the controls on a real Storybook web build, then reviewed the states stories (disabled, busy, error, selected disabled tab) as the least tech-savvy keyboard user and as the harshest critic. Docs and run records only: I changed no source, story or test. This record is the web-checked state for CS2-22; phone and screen reader are not verified and stay so.

## 1. Web Tab pass (CS2-22)

Build: `npm run build-storybook` ran here with no network (Vite built, exit 0). Driver: the preinstalled Playwright, `chromium.launch()` with no options, keyboard `Tab`, `ArrowRight`, `ArrowLeft`, deviceScaleFactor 1, 390 and 320 wide, light, dark and Easy view.

One thing to know: the shipped stories show each control alone, and the Tabs story has no disabled tab (UX-R4). To test "a Card at the edge of a Screen" and the selected disabled tab I wrote a throwaway story (Screen, Card, then Button, IconButton, Choice, Chip, Field, Select, Tabs), built it to a scratch folder and deleted it. It was never committed, so the repo has no source change. The shipped Button, Choice, Chip, Field, IconButton, Select and Tabs stories were built in the same run and load without console errors.

Walk, as numbered taps (Tab from the top of the canvas):
1. Tab 1 lands on "Save changes". Ring visible. Not ready yet (disabled) and Saving (busy) are skipped.
2. Tab 2 lands on "Add an item", Tab 3 on "Remind me". "Locked option" (disabled switch) is skipped.
3. Tab 4 "Pick a day", 5 "Your name", 6 "Email address", 7 "Sort by" (combobox). All show a ring.
4. Tab 8 lands on the segmented Tabs on "Inbox", not on "Sent": the selected tab is disabled, so the one tab stop moves to the first enabled tab. ArrowRight goes to "Drafts" (skips "Sent"), ArrowRight again wraps to "Inbox", ArrowLeft goes to "Drafts"; focus never lands on "Sent".
5. Underline Tabs: same, the stop is "Inbox", "Sent" is tabindex -1 and aria-disabled.

| Control | Ring on all 4 edges | Not clipped | Disabled skipped | Result |
|---|---|---|---|---|
| Button | yes, 2 px border plus the browser outline | yes | yes (disabled and busy) | pass |
| IconButton | yes | yes | n/a (no disabled item in the story) | pass |
| Choice (checkbox) | yes | yes | yes (disabled switch) | pass |
| Chip | yes | yes | n/a (no disabled item) | pass |
| Field (empty and error) | yes, 2 px accent border | yes | n/a | pass for ring; UX-R3 for the error one |
| Select (trigger) | yes | yes | n/a (the disabled option is inside the closed list, not reached) | pass; the open list was not tabbed |
| Tabs, segmented | yes, rounded ring around the tab | yes (390, 320, dark, Easy view) | yes, one disabled selected tab skipped by Tab and by both arrows | pass |
| Tabs, underline | yes, box ring on the tab | yes | yes | pass |
| Card at the left edge of Screen | ring starts 46 px from the canvas edge, nothing touches it | yes | n/a | pass |

Measured: tab order above; tabindex of every tab (Inbox 0, Sent -1, Drafts -1 with Sent selected); no horizontal scroll at 320 and 390; no console errors. Looked at, not measured: the ring thickness and clipping on each edge (cropped screenshots, 2x). Not verified: phone, VoiceOver, TalkBack, a hardware keyboard on a real device, the open Select list, Menu or Popover with Tab. `node scripts/ux-rules.mjs` on the story page reports G9 (no h1) in two views and nothing else; G9 is a page rule and a component canvas has no page, so it is not a finding.

Pictures: `docs/runs/assets/tabpass-390-light-focus-rings.png` (nine rings, one under another), `docs/runs/assets/states-390-light.png`, `docs/runs/assets/states-390-dark.png`. No before pairs exist because nothing was fixed in this run; the pictures are first shots, so any later fix should shoot the same build for the after pair.

## 2. Review of the states stories (CS2-23)

Persona order, least tech-savvy first: a keyboard-only user who cannot tell a stuck control from a broken one; then a screen-reader user; then the design-system reviewer (harshest critic).

What is literally there (390 wide, light): a filled Save button, a disabled button in the muted fill with grey words, a busy button in the full accent fill with a spinner and "Saving", an icon button, a checkbox, a disabled switch that still shows "On" with a pale track, a Chip, an empty Field, an error Field (red 2 px edge, red words), a Select, a segmented control with "Sent" selected and disabled (the pill is the disabled fill, grey words), and an underline tab set with "Sent" in grey with the accent rule under it. Dark mode: the same, with a dark grey page (not pure black), the lighter accent and off-white words.

Critic's line: "The Chip has a capital E where the icon should be, and I can barely tell which tab is the selected one."

## Verdict: Ready (8/10, bar is 8/10, 0 P0, 0 P1; 11 P2 below)
- Keyboard user: every enabled control shows a ring on all four edges; disabled and busy controls are skipped and look different from the enabled ones; the disabled selected tab hands the stop to the first enabled tab and arrows skip it.
- Screen-reader user: disabled controls carry aria-disabled and the selected tab carries aria-selected; the busy button carries no busy state (UX-R5, a question to confirm).
- Harshest critic: restrained and consistent (one accent, one font), with a wrong glyph on the Chip (UX-R1) and a faint selected disabled pill (UX-R2).

Score evidence: 8 because there is one accent colour used only on the primary button, tab ring and Chip glyph, neutrals carry the rest, one font family, the disabled fill is distinct from the enabled field fill, dark mode is a dark grey page with a lighter accent and not an inverted copy, and every state in the table above is designed rather than browser default. It is not above 8 because of the P2s.

## Findings

| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P2 | V9 / G4 | Chip story, "Pick a day", web | The icon shows a capital "E": `IconProvider.tsx` line 37 falls back to the first letter of the icon name when the web glyph map has no entry, and the story uses `md: 'event'`. | Add the glyph for `event` (and check the other story icons) or fall back to nothing, never a letter. CS2 follow-up: CS2-25. |
| UX-R2 | P2 | V1 / W5 | Tabs segmented, selected disabled tab, light | The selected disabled pill is the disabled fill on a track of almost the same value, so "selected" is hard to see (spec decision 2 accepted this; `aria-selected` still says it). Eyeballed, not measured. | Keep the decision, add a thin `c.line` edge to the disabled selected pill, or ask Chase to reverse decision 2. CS2 follow-up: CS2-26. |
| UX-R3 | P2 | W2 | Field with an error, focused, web | The focus border is `rgb(179, 38, 30)`, the same as the error border, so a focused invalid field looks the same as an unfocused one. Carried over from the compound-fields review (UX-R7 there), still open in Field. | Draw the focus as an outer ring over the red edge. CS2 follow-up: CS2-27. |
| UX-R4 | P2 | D6 / G6 | `Tabs.stories.tsx` and the other state stories | The spec's done definition lists a "Disabled selected tab" story and none exists: `Tabs.stories.tsx` has no `disabled` and Choice, Chip, Field and IconButton have no disabled or error story (only Button, Select options and Field error exist). A reviewer cannot open the state that was fixed. Reviewed here through a throwaway story. | Add the stories: Tabs with the selected tab disabled, and one disabled and one busy item each for Choice, Chip, Field and IconButton. Story-only commit, no logic. CS2 follow-up: CS2-28. |
| UX-R5 | P2 | G6 | Button, busy, web | The busy button has `aria-disabled="true"` and no `aria-busy`, even though `kit.tsx` line 143 sets `accessibilityState.busy`. May be how react-native-web maps it; a screen reader hears the label "Saving" only. Confirm on VoiceOver and TalkBack. | Check the web mapping; if it drops busy, set `aria-busy` on web. CS2 follow-up: CS2-29. |
| UX-R6 | P2 | V7 | Button, busy | Busy keeps the full accent fill, so beside the disabled button it reads as "pressed and working" only because of the spinner and the word. Fine, but the only difference from enabled is a 20 px spinner. | Opinion: keep. Confirm with a real user that "Saving" with a spinner is enough. CS2 follow-up: CS2-30. |
| UX-R7 | P2 | V7 | Choice, disabled switch | A disabled switch that is on shows a pale track and white knob with "On", so it reads as off at a glance. Eyeballed. | Keep the knob on the "on" side and mute the track in the on hue; check at 3:1. CS2 follow-up: CS2-31. |
| UX-R8 | P2 | W3 | Select, open list, Menu, Popover | Not tabbed here: only the closed trigger was reached. Whether focus moves into the list and back is not shown by this pass. | Run the same pass on the open lists. CS2 follow-up: CS2-32. |
| UX-R9 | P2 | D1 | All controls | No phone, VoiceOver or TalkBack run: the web Tab pass cannot show them. | Stays "not verified" until a person with a phone checks. CS2 follow-up: CS2-33. |
| UX-R10 | P2 | V3 | Field and Select stack | The error words under the Email field sit about as close to the next label ("Sort by") as to their own field, so they can read as belonging to either. Eyeballed, not measured. | Add 8 to 12 px under an error line before the next label. CS2 follow-up: CS2-34. |
| UX-R11 | P2 | V8 | Tabs, segmented | Only a 3-tab, short-label case was shown. Five tabs, a long label and 200 percent text were not shot. | Add one long-label Tabs story and shoot it at 320. CS2 follow-up: CS2-35. |

## Cut list (C5)
- Cut the visible 2 px border plus the browser outline on Button focus into one ring (Button shows both: black browser outline and the 2 px border): one ring is calmer and the tab ring reads the same on every control. Recommend: keep the border ring, set `outline: none` where the border draws the ring. Not a finding because both are visible.
- Nothing else to cut: the stories are short and each shows one state.

## Acceptance criteria
- AC-WP1 (manual): Given the Storybook web build and a Card at the edge of a Screen, when Tab is pressed, then each enabled control shows a ring on 4 edges and disabled and busy controls are skipped. Met in this run.
- AC-WP2 (manual): Given Tabs segmented with the selected tab disabled, then Tab lands on the first enabled tab and arrows skip the disabled tab. Met in this run.
- AC-WP3 (auto, for CS2-25): Given a Chip icon with an unmapped web glyph, then the rendered text is not a single letter.
- AC-WP4 (auto, for CS2-28): `Tabs.stories.tsx` exports a story whose tabs include a disabled selected tab.

## For Chase
- Nothing blocks: Ready with 0 P0 and 0 P1. Phone and VoiceOver or TalkBack are not verified (UX-R9).
- Decision: keep spec decision 2 (selected disabled tab looks disabled) or add a thin edge (UX-R2)?
- The Tabs disabled story is missing from the done definition (UX-R4); a story-only commit closes it.

Not verifiable here: real phone, VoiceOver, TalkBack, DARK-1 (needs the system setting; the canvas takes the mode from the toolbar), contrast numbers (not measured here; theme tests cover the 40 sets).

Hard rules checked: CLEAN-1 pass (4, 8 and 12 px steps, card padding even), CLEAN-2 pass (1 family, Nunito Sans), CLEAN-3 pass (primary terracotta accent, neutral grey fills, danger red for errors only), CLEAN-4 pass (labels and fields share the left edge at x 46), CLEAN-5 pass (every control uses the same 2 px ring and the same radius family), CONTRAST-1 not verifiable (no contrast measured here), CONTRAST-2 pass (ring and field edge visible on all 4 edges, UX-R3 notes the error case), CONTRAST-3 pass (selected tab also has aria-selected and the underline, disabled has words and fill, error has words and edge; UX-R2 notes the faint pill), DARK-1 not verifiable (canvas mode is a toolbar global), DARK-2 pass (dark page and fills are designed greys, lighter accent), DARK-3 pass (no photos on these stories), DARK-4 pass (page near #121212, words off-white), DARK-5 pass (cards told apart by a lighter fill, no shadow), DARK-6 pass (accent lightened in dark), DARK-7 not verifiable (no Increase Contrast run), DARK-8 pass (light and dark both shown)

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | V9 | Chip story, Pick a day, web | Icon shows a capital E from the first-letter fallback in IconProvider | Add the event glyph or fall back to nothing
UX-R2 | P2 | V1 | Tabs segmented, selected disabled tab | Selected pill is nearly the track colour so selected is hard to see | Thin c.line edge or reverse decision 2
UX-R3 | P2 | W2 | Field with error, focused, web | Focus border equals the error border so focus is not visible | Outer focus ring over the red edge
UX-R4 | P2 | D6 | Tabs.stories.tsx and state stories | No disabled selected tab story, and no disabled or error story for Choice, Chip, Field, IconButton | Add the stories, story-only commit
UX-R5 | P2 | G6 | Button busy, web | aria-busy not in the DOM, only aria-disabled | Confirm mapping and set aria-busy on web
UX-R6 | P2 | V7 | Button busy | Only a small spinner and word tell busy from enabled | Keep, confirm with a real user
UX-R7 | P2 | V7 | Choice disabled switch | On switch reads as off at a glance | Mute the on track, keep the knob on the on side
UX-R8 | P2 | W3 | Select, Menu, Popover open lists | Open lists were not tabbed in this pass | Run the same pass on the open lists
UX-R9 | P2 | D1 | All controls | No phone, VoiceOver or TalkBack run | Stays not verified until a person checks
UX-R10 | P2 | V3 | Field and Select stack | Error words sit closer to the next label than to their field | Add 8 to 12 px under an error line
UX-R11 | P2 | V8 | Tabs segmented | Only a 3-tab short-label case shown | Add a long-label story and shoot at 320
```

```uxrun
date: 2026-12-03
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: states web pass | phone | docs/runs/assets
finding: UX-R1 | P2 | V9 | docs/runs/assets/tabpass-390-light-focus-rings.png | icon shows a capital E from the glyph fallback | add the event glyph or fall back to nothing
finding: UX-R2 | P2 | V1 | docs/runs/assets/states-390-light.png | selected disabled pill is nearly the track colour | thin edge or reverse decision 2
finding: UX-R3 | P2 | W2 | docs/runs/assets/tabpass-390-light-focus-rings.png | focus border equals the error border on a focused invalid field | outer focus ring over the red edge
finding: UX-R4 | P2 | D6 | src/native/stories/Tabs.stories.tsx | no disabled selected tab story and no disabled or error stories for four controls | add the stories
finding: UX-R5 | P2 | G6 | src/native/kit.tsx | aria-busy not in the web DOM for a busy button | confirm the mapping and set aria-busy on web
finding: UX-R6 | P2 | V7 | docs/runs/assets/states-390-light.png | busy differs from enabled only by a spinner and a word | keep and confirm with a user
finding: UX-R7 | P2 | V7 | docs/runs/assets/states-390-light.png | disabled on switch reads as off | mute the on track
finding: UX-R8 | P2 | W3 | src/native/stories/Select.stories.tsx | open lists not tabbed | run the pass on open lists
finding: UX-R9 | P2 | D1 | docs/runs/assets/states-390-dark.png | no phone or screen reader run | person with a phone checks
finding: UX-R10 | P2 | V3 | docs/runs/assets/states-390-light.png | error words closer to the next label than their field | add space under an error line
finding: UX-R11 | P2 | V8 | src/native/stories/Tabs.stories.tsx | only a short 3-tab case shown | add a long-label story
verdict: Ready
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-03
agent: ux-reviewer
product: building-blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: PR D M2.4 web Tab pass on a Storybook build and review of the states stories, CS2-22 and CS2-23
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: playwright | ok | Tab pass on a Storybook web build at 390 and 320, light, dark and Easy view
tool: ux-rules | ok | story page shows G9 only, a page rule that does not apply to a component canvas
verdict: Ready
findings: 11
p0: 0
artifact: docs/runs/assets/tabpass-390-light-focus-rings.png
escalated: yes
escalation_reason: harness showed no token or cost count
```
