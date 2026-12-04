# ux-reviewer run, 2026-12-04: states web pass after PR 117 (PR E, M2.5)

Hi, I'm the UX reviewer. After PR 117 merged I rebuilt Storybook offline and checked the new states in a real browser: the focused error Field, the Stepper finished-step Tab ring, and the new Tabs, Choice, Chip, IconButton and Field stories. Docs and run records only: I changed no source, story or test. Phone and screen reader are not verified.

## 1. Web check

Build: `npm run build-storybook` (rebuilt the stale `storybook-static`, exit 0, no network; the folder and `dist` are git-ignored). Driver: the preinstalled Playwright (`chromium.launch()`), the built folder served on localhost, keyboard `Tab`, `ArrowRight`, `ArrowLeft`, 320 and 390 wide, light and dark. Console errors: none in any story. Horizontal scroll: none (scrollWidth equals width at 320 and 390).

**(a) Focused error Field** (story Field / Disabled and error, `Email address`, 2 px danger edge):

| Width | Mode | Unfocused | Focused | Distinct |
|---|---|---|---|---|
| 390 and 320 | light | border 2 px `rgb(179,38,30)`, no shadow | same border plus outer ring `box-shadow 0 0 0 2px rgb(173,55,29)` | yes: 6 px of red edge against 2 px |
| 390 and 320 | dark | border 2 px `rgb(255,69,58)`, no shadow | same border plus outer ring 2 px `rgb(255,138,101)` | yes: lighter coral ring against the red edge |

The underline error field ("Add a note", edge on the bottom only) shows the same outer ring on all four sides when focused. The disabled error field ("Locked email") also shows the ring when tabbed (see UX-R4). Picture pairs (unfocused left, focused right, in the files named below): `docs/runs/assets/field-error-390-light-unfocused.png` and `-focused.png`, the same for `390-dark`, `320-light`, `320-dark`, plus `field-underline-error-390-light-focused.png` and `-dark-`.

Measured: the computed styles above; ring colour against the danger edge is 1.04:1 in light (computed) and 1.47:1 in dark; ring against the page is 5.9:1 light and 8.2:1 dark (computed from the colours, page colour read from the screenshot). So the light ring is told apart by width and not by hue (UX-R3).

**(b) Stepper finished step** (story Stepper / Light and Dark, finished steps "Account" and "Profile"): Tab 1 lands on "Step 1 of 4, Account", Tab 2 on "Step 2 of 4, Profile", Tab 3 leaves the stepper (the current step "Review" and the future step "Done" are not stops, as designed). The ring is drawn on all four edges, with rounded corners, inside the row and not clipped, at 320 and 390, light and dark. It reads black in light and white in dark: the browser's own outline (computed `outline-style: auto`) sits over the 2 px accent border, so the accent edge is not seen (UX-R5). Pictures: `docs/runs/assets/stepper-390-light-focus.png`, `stepper-390-dark-focus.png`, `stepper-320-light-focus.png`, `stepper-320-dark-focus.png`.

**(c) New stories**: all render with no console errors.
- Tabs / Disabled selected (and Dark): "Inbox" is selected and disabled in both the underline and the segmented set. In the DOM: Inbox `aria-selected=true`, `aria-disabled=true`, tabindex -1; Sent tabindex 0; Drafts -1. Tab lands on "Sent" in each set (the first enabled tab), not on Inbox. From Sent, ArrowRight goes Drafts, then wraps to Sent, then Drafts, ArrowLeft goes Sent: focus never lands on Inbox. Same at 320, 390, light and dark. Picture: `tabs-disabled-selected-390-light.png`, `-dark.png`, `320-` pair.
- Choice / Disabled, Chip / Disabled, IconButton / Disabled (and Dark): every disabled item has `aria-disabled=true` and tabindex -1; pressing Tab six times leaves focus on the page body each time, so nothing disabled takes a stop. Words stay readable: "Turned off by your administrator.", "Not available right now.", "Pick a day (unavailable)", "Saturday, March 4 (locked)", "Add an item (unavailable)", "Close this window (unavailable)". Pictures: `choice-disabled-390-light.png`, `chip-`, `iconbutton-` and the dark pairs.
- Field / Disabled and error (and Dark): renders; "Locked name", "Locked email" are shown in the disabled fill with muted words.

`node scripts/ux-rules.mjs` on the Field, Tabs and Stepper stories reports only G9 (no h1) in the phone and laptop views; G9 is a page rule and a component canvas has no page, so it is not a finding. The 320 reflow view is clean.

## 2. Review

Persona order, least tech-savvy first: a keyboard-only user who cannot tell a stuck control from a broken one; a screen-reader user; then the design-system reviewer (harshest critic).

Walk, as numbered taps (keyboard user, Field story): 1. Opens the story, sees four fields. 2. Tab: lands on the grey "Locked name", ring appears. 3. Tab: "Locked email", ring over the red edge. 4. Tab: "Email address", the red edge thickens with an outer ring, so it is clear this is the field being typed in. 5. Tab: "Add a note", a ring on all four sides. They know where they are at every step; the only hesitation is step 2 and 3, where a disabled field takes a stop (UX-R4).

Critic's line: "The radio has a big letter R where the dot should be, and I can't tell the locked switch is locked until I read the grey words."

Compared with the phone's own Settings: a disabled row there is dimmed whole; here the disabled switch keeps a full accent track and only the title goes grey (UX-R6).

## Verdict: Ready (8/10, bar is 8/10, 0 P0, 0 P1; 6 P2 below)
- Keyboard user: the focused error field, the finished Stepper step and the enabled Tab all show a visible ring on four edges; disabled items in the new stories are skipped, and the selected disabled tab passes the stop to the first enabled tab.
- Screen-reader user: disabled items carry aria-disabled, the selected disabled tab carries aria-selected; not heard on VoiceOver or TalkBack.
- Harshest critic: restrained (one accent, one family, grey and danger red for state only) with the letter glyphs on the web build (UX-R1) and a hardly visible disabled selected pill (UX-R2).

Score evidence: 8 because one accent is used for rings, selection and the primary fill, neutrals do the rest, there is one font family, the states are drawn on purpose in both modes (dark page near #121212, lighter coral accent), and each ring is a 2 px edge or outer ring on all four sides. Not above 8 because of the P2s and no phone check.

## Findings

| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P2 | V9 | Chip and Choice (radio) Disabled stories, web | The web icon fallback draws the first letter: "E" on both chips, "R" on the checked radio (`IconProvider.tsx` `GLYPHS` has no `event` or `radio_button_*`). Carried over from the earlier pass (CS2-25), and it is now visible in two more stories. | Add glyphs for `event`, `radio_button_checked` and `radio_button_unchecked` (for example a filled and an empty circle), and never fall back to a letter. |
| UX-R2 | P2 | V1 | Tabs / Disabled selected, segmented, light | The disabled selected pill is the disabled fill on a track of almost the same value, so "Inbox" is hardly shown as selected (the underline set is clear). Eyeballed, not measured. Carried over (CS2-26). | Keep spec decision 2 and add a thin `line` edge to the disabled selected pill, or reverse the decision. |
| UX-R3 | P2 | W2 / CONTRAST-2 | Field error, focused, light | The outer ring is `rgb(173,55,29)` and the error edge `rgb(179,38,30)`: 1.04:1 between them. The ring is told apart only by width (2 px plus the 2 px edge). It is enough to see, but a person who does not see width well loses it. | Draw the outer ring in the page ink, or put a 2 px page-colour gap between the red edge and the accent ring. |
| UX-R4 | P2 | D6 / W2 | Field, disabled, web | A disabled Field takes a Tab stop (and shows the ring), while a disabled Button, Tab, Choice, Chip and IconButton do not. One state, two behaviours. It may be deliberate so a screen reader can read the locked value (confirm). | Pick one: skip disabled Fields too, or keep them read-only and focusable and say so in the Field docs. |
| UX-R5 | P2 | V5 | Stepper finished step, web | The focus ring is the browser outline (black light, white dark, `outline-style: auto`) over the accent border; Field and Tabs show the accent ring. Two ring colours in one library. Computed outline, eyeballed overlay. | Set `outline: none` where the 2 px border draws the ring, so every control shows the same accent ring. |
| UX-R6 | P2 | V7 | Choice, disabled switch, light | The disabled "On" switch keeps a full accent track and white knob; only the title and the words go grey, so it can read as live (dark mode dims the track). Eyeballed. Carried over (CS2-31). | Mute the on track in the on hue (3:1 against the row), keep the knob on the on side. |

## Cut list (C5)
- Cut the browser outline on controls that already draw a 2 px ring (Stepper, Button): one ring is calmer and the same on every control. Recommend: do it (UX-R5).
- Nothing else to cut: each story shows one state.

## Evidence
Pairs (unfocused and focused, same story, same command): `docs/runs/assets/field-error-{390,320}-{light,dark}-{unfocused,focused}.png`. Firsts for the rest (nothing was fixed in this run, so no before and after): `stepper-*-focus.png`, `tabs-disabled-selected-*.png`, `choice-`, `chip-`, `iconbutton-disabled-390-*.png`, `field-underline-error-390-*-focused.png`. Measured: computed styles, tab order, tabindex and aria on each item, scroll width at 320 and 390, console errors (none). Computed from colours: ring contrast numbers. Inferred or eyeballed: the faint pill, the switch track, ring thickness on each edge.

## Acceptance criteria
- AC-P117-1 (manual, met): a focused error Field shows an outer ring over its danger edge, light and dark, at 320 and 390.
- AC-P117-2 (manual, met): Tab reaches each finished Stepper step with a ring on four edges and skips the current and future steps.
- AC-P117-3 (manual, met): Tab skips every disabled item in the Tabs, Choice, Chip and IconButton stories; the disabled selected tab hands the stop to the first enabled tab.
- AC-P117-4 (auto, for UX-R1): the web glyph for `event`, `radio_button_checked` and `radio_button_unchecked` is not a single letter.
- AC-P117-5 (auto, for UX-R5): the Stepper finished step and the Field show the same ring colour when focused.

## For Chase
- Nothing blocks: Ready with 0 P0 and 0 P1.
- Decision (UX-R4): should a disabled Field be skipped by Tab like every other disabled control, or stay focusable so it can be read?
- Phone, VoiceOver and TalkBack are not verified.

Not verifiable here: real phone, VoiceOver, TalkBack, DARK-1 (the canvas mode comes from the story's setting; no system toggle was tested), DARK-7 (no Increase Contrast run), CONTRAST-1 (no text contrast measured).

Hard rules checked: CLEAN-1 pass (4, 8 and 12 px steps, even card padding), CLEAN-2 pass (1 family, Nunito Sans), CLEAN-3 pass (primary terracotta accent, neutral greys, danger red for errors only), CLEAN-4 pass (labels and fields share the left edge), CLEAN-5 fail (UX-R5, Stepper ring differs from the Field and Tabs ring), CONTRAST-1 not verifiable (no text contrast measured), CONTRAST-2 fail (UX-R3, light ring against the red edge is 1.04:1; the ring against the page is 5.9:1), CONTRAST-3 pass (error has words and edge, disabled has words and fill, selected tab has aria-selected; UX-R2 notes the faint pill), DARK-1 not verifiable (canvas mode set by the story), DARK-2 pass (designed greys and a lighter coral ring), DARK-3 pass (no photos on these stories), DARK-4 pass (page near #121212, words off-white), DARK-5 pass (cards told apart by a lighter fill, no shadow), DARK-6 pass (accent lightened to rgb(255,138,101)), DARK-7 not verifiable (no Increase Contrast run), DARK-8 pass (light and dark both shown)

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | V9 | Chip and Choice radio Disabled stories, web | Icon fallback draws a letter: E on chips, R on the checked radio | Add glyphs for event and radio_button_*, never fall back to a letter
UX-R2 | P2 | V1 | Tabs Disabled selected, segmented, light | Disabled selected pill is nearly the track colour | Thin line edge on the pill or reverse decision 2
UX-R3 | P2 | CONTRAST-2 | Field error focused, light | Ring and red edge are 1.04:1, told apart by width only | Ring in page ink or a page-colour gap between edge and ring
UX-R4 | P2 | D6 | Field disabled, web | A disabled Field takes a Tab stop, other disabled controls do not | Pick one behaviour and document it
UX-R5 | P2 | CLEAN-5 | Stepper finished step, web | Focus ring is the browser outline, not the accent ring | Set outline none where the 2 px border draws the ring
UX-R6 | P2 | V7 | Choice disabled switch, light | Disabled on switch keeps a full accent track and reads as live | Mute the on track, keep the knob on the on side
```

```uxrun
date: 2026-12-04
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: PR 117 states web pass | phone | docs/runs/assets
finding: UX-R1 | P2 | V9 | docs/runs/assets/choice-disabled-390-light.png | icon fallback draws E on chips and R on the checked radio | add glyphs for event and radio_button_*
finding: UX-R2 | P2 | V1 | docs/runs/assets/tabs-disabled-selected-390-light.png | disabled selected pill is nearly the track colour | thin edge or reverse decision 2
finding: UX-R3 | P2 | CONTRAST-2 | docs/runs/assets/field-error-390-light-focused.png | ring and red edge are 1.04:1 and differ by width only | ring in page ink or a gap
finding: UX-R4 | P2 | D6 | docs/runs/assets/field-error-390-light-focused.png | a disabled Field takes a Tab stop and other disabled controls do not | pick one behaviour
finding: UX-R5 | P2 | CLEAN-5 | docs/runs/assets/stepper-390-light-focus.png | stepper ring is the browser outline, not the accent ring | outline none where the border draws the ring
finding: UX-R6 | P2 | V7 | docs/runs/assets/choice-disabled-390-light.png | disabled on switch keeps a full accent track | mute the on track
verdict: Ready
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-04
agent: ux-reviewer
product: building-blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: PR 117 post-merge web pass on a Storybook build, focused error Field, Stepper finished step Tab ring and the new disabled and selected-disabled stories
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: playwright | ok | Tab, arrow and computed-style pass at 320 and 390, light and dark
tool: ux-rules | ok | story pages show G9 only, a page rule that does not apply to a component canvas
verdict: Ready
findings: 6
p0: 0
artifact: docs/runs/assets/field-error-390-light-focused.png
escalated: yes
escalation_reason: harness showed no token or cost count
```
