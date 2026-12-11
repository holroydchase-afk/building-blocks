# ux-reviewer, tuning kit panel parts (PR 158), showcase review

Hi Chase, I'm the UX reviewer. I looked at `src/tuning/parts.tsx`, `parts2.tsx`, both stories and the four 390px shots in `/mnt/project-files/building-blocks/tuning-review/`, as the people who tune with this kit.

## Personas (draft, confirm with Chase)
- **Chase tuning on his phone**, one thumb, a few minutes at night: judges function. Needs to see the preview change and trust the readability answer.
- **An agent tuning from screenshots and the accessibility tree**: reads only words, so labels and status lines must name their subject.
- **Harshest critic, a hiring manager on a laptop (showcase)**: judges looks. Reaction below.
- Showcase also adds a non-technical recruiter on a phone, 90 seconds. The kit is a dev tool, so they only meet it in the Storybook catalog; no finding rests on them.

## Method and what ran
- `scripts/ux-rules.mjs` on a local static Storybook (`tuning-panel--light` and `--dark`, 390, 1280, 320): only G9 (no h1), which does not apply to a component canvas. G7 and G8 passed at all three widths. No other check failed.
- Four shots read region by region: light and dark panel, parts, design tester. Pixel colours sampled from the shots (measured, not estimated).
- Measured: dark preview text 1.08:1 on its page; slider track and Switch off track 3.04:1 (light) and 3.08:1 (dark) on the page; dark page `#131210`, dark words `#F1EEE8`; disabled Reset words 6.15:1. Buttons read about 46px tall in the shots (inferred; ux-rules found no target failure).
- Not run: real phone, VoiceOver, TalkBack, system text size, DARK-1.

## Verdict
**Needs changes. Visual score 6/10** (bar is 8/10). One accent used only for "selected" and "act here", one family, designed dark surfaces, word plus fill on every selected state: that is the intentional base. Three P1s keep it from 8: the readability answer does not say which pair it judges, the preview is out of view while you tune, and the dark preview text is invisible.

- Chase on phone: can tune, but must scroll away from the preview to touch a slider, and cannot tell which pair "Pass" means.
- Agent: the check line "Pass 15.98:1" has no subject in its text, so it cannot say which colours passed.
- Harshest critic: see below.

**The critic's line:** "Why does it say 'Air' twice, and which two colours is 'Pass' about? Did your nephew make this?"

## Walk as Chase on a phone
1. Opens Tuning/Panel. Sees Layout tabs "Tall | Wide" with no heading: guesses.
2. Drags Air. Panel shows `Air: 16px` and `Air 16px`; the preview is below the fold (starts y=905 on an 844 screen), so nothing visibly changes. **Stops here (UXR-R2).**
3. Types a pale Words colour. A line under the field says "Pass 15.98:1" and gives no pair, and the identical line sits under Page colour too (UXR-R1).
4. Taps Copy under Words colour. No word says what was copied or that it worked (UXR-R5).

## Changes

| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R1 | P1 | D6+G6+CONTRAST-3 | RoleMapper word line, light 390 | Reads "Pass 15.98:1" under each field. It names no pair, hides the need (7:1) on a pass, and is shown twice with the same number because the two roles check each other. A failing line "Too faint 3.1:1" would not say which colour to change. | One line per distinct pair: `Words colour on Page colour: Pass 15.98:1 (needs 7:1)`; fail: `Words colour on Page colour: Too faint 3.1:1 (needs 7:1)`. Put it once, under the last field of the pair. Missing colour line uses the role label ("Pick Page colour first"), not the id `page`. |
| UXR-R2 | P1 | G10 | TuningPanel + Panel story, light 390 | Preview starts at y=905 on an 844px screen; the Air slider is at y=100. Moving a knob shows no result. | In the story, put the PhoneFrame first and sticky (max height 40% of the screen) with the panel scrolling under it; on 1280 place them side by side. Offer this as a documented layout in the kit, not only a story. |
| UXR-R3 | P1 | CONTRAST-1+DARK-4 | Panel story Dark, preview text | Text "Made-up text for the mom view, tall layout." measures 1.08:1 (`#F1EEE8` on the `#F7F7F4` page): the Card words use theme ink, the page uses the knob. Meanwhile the panel says Pass 15.98:1. A tuner trusts a pass the preview contradicts. | Drive the preview words from the `words` knob (Card text and title), or set the preview's own theme to match the knob. Add a story check that preview words against page reach the role's need. |
| UXR-R4 | P2 | G12+V10 | LiveSlider, all shots | "Air: 16px" (headline) sits over "Air 16px" (Slider's own label and value): same words twice, two bold headlines at one weight. The Slider already shows label left, value and unit right. | Delete the headline line in `LiveSlider` (`parts.tsx` line 65). Keep Slider's row. Add a test that the label text appears once. |
| UXR-R5 | P2 | G6 | ColorField Copy, ResetExport status | Two visible buttons say only "Copy"; "Copy as CSS" and "Copy as JSON" are clear. Role colours pass `onCopy` but never `onCopied`, so a successful or failed Copy shows nothing (code, `parts2.tsx` lines 72-77, 116). The export status says only "Copied", not what. Confirm the silence on a device. | Visible text `Copy hex`; show `Copied #1E1B17` or `Couldn't copy. Allow clipboard access and try again.` beside the button in a live region, owned by ColorField. Export status: `Copied CSS` / `Copied JSON`. |
| UXR-R6 | P2 | G4+D6 | OptionTabs, ViewerSwitch, AppearanceSwitch, light 390 | "Tall / Wide" and "Dad / Mom" groups show no visible title; only a screen reader hears the label. "Light / Dark / Same as my phone" explains itself, the others do not. | Show the group label as a caption above each segmented group (callout size, ink at the secondary tone), still the accessible name. |
| UXR-R7 | P2 | CLEAN-5+D3 | LiveSlider Reset vs Copy/Reset all | Slider Reset is a full-width pill under every slider; Copy and Reset all are compact pills. Two button widths for the same role, and with five sliders the column becomes a stack of beige bars. | Make the slider Reset compact, aligned right on the label row (still 44px high, accessible name `Reset Air`). |
| UXR-R8 | P2 | CLEAN-4+G2 | ColorField row, ResetExport, light 390 | Copy wraps under the hex box on its own row; "Copy as JSON" wraps alone below the other two; Reset all sits beside the Copy buttons with no confirm and no undo. | Copy at the field's trailing edge; split the export row: Reset all on its own line, then Copy as CSS and Copy as JSON as an even pair. Either confirm Reset all ("Reset all 7 knobs? Keep / Reset") or say so in the status. |
| UXR-R9 | P2 | V7+CONTRAST-3 | ColorField swatches, design tester | The swatch equal to the current value has no selected mark, so "#AD371D" is not marked as the current one. Swatches given to TuningPanel are dropped for any colour shown in the RoleMapper (no swatches there at all, Panel shots). | Mark the matching swatch with a check and weight (word plus shape); pass `swatches` through RoleMapper. |
| UXR-R10 | P2 | G8 | Panel story, PhoneFrame default width 390 | The light and dark panel shots are 406px wide on a 390px view: a frame fixed at 390 plus the story's padding. ux-rules found no sideways scroll at 390 or 320, so confirm in Storybook. | `maxWidth: '100%'` on PhoneFrame so a 390 frame shrinks inside a narrower parent. |

## Cut list (C5)
- **Fold** the controls into groups: "Layout and type", "Colours", "Preview and export". Recommend: at 390 the first screen holds 8 competing groups (C2 budget is 7). Buys: tuners find a knob without scanning twelve rows.
- **Remove** the Air headline (UXR-R4). Buys: one line less per slider, no repeated words.
- **Fold** the per-role word line into one line per pair (UXR-R1). Buys: half the status text.
- **Move** Reset all away from the Copy buttons (UXR-R8). Buys: no accidental reset next to the thing you copy.
- Nothing else to cut; Easy view Switch and Appearance are short and each one earns its row.

## Evidence
No fix round yet, so no before and after pairs. Shots read (390 wide), copied to `docs/runs/assets/`: `tuning-panel-390-light.png`, `tuning-panel-390-darkmode.png`, `tuning-parts-390-light.png`, `tuning-tester-390-light.png`.

## Acceptance criteria for qa-tdd
- AC-R1: with two roles that check each other, the panel shows one line containing both role labels and the ratio and the need; a failing pair names both; no line contains an id.
- AC-R2: in the Panel story at 390, the preview's top is inside the first 844px and stays in view while a slider is dragged.
- AC-R3: preview words against the preview page meet the role need (7:1) in Light and Dark after any knob change.
- AC-R4: `LiveSlider` renders its label text once.
- AC-R5: a Copy under a colour field reports `Copied <hex>` or the failure sentence without the caller wiring `onCopied`; export status says Copied CSS or Copied JSON.
- AC-R6: each segmented group shows its label as visible text.
- AC-R7: the slider Reset is not full width and keeps a 44px target.
- AC-R8: no export button wraps alone at 390; Reset all is not in the Copy row.
- AC-R9: the swatch equal to the value is marked by more than colour; swatches show in the RoleMapper.
- AC-R10: PhoneFrame never makes its parent wider than the screen.

## For Chase
- Pick one: put the preview on top and sticky (my pick) or keep it below and add a "Jump to preview" button (UXR-R2).
- Check on a real phone that Copy does or does not show anything today (UXR-R5), and text at the largest system size (not run here).

Not verifiable here: real phone, VoiceOver and TalkBack, system text size (text scaling, the reason `allowFontScaling` stays on), DARK-1 (the canvas mode comes from the story setting), CONTRAST-1 for light text (only sampled, see above).

Hard rules checked: CLEAN-1 pass (8px inside a control, 16px between, no crowding), CLEAN-2 pass (1 family, Nunito Sans), CLEAN-3 pass (terracotta accent, neutral beiges and greys, no status colour; the blue swatch is sample content), CLEAN-4 fail (UXR-R8), CLEAN-5 fail (UXR-R7), CONTRAST-1 fail (UXR-R3, dark preview 1.08:1; panel text 16.17:1 pass), CONTRAST-2 pass (slider track and Switch off track 3.04:1 light, 3.08:1 dark), CONTRAST-3 fail (UXR-R9: current swatch not marked beyond colour; selected tabs, Switch and disabled Reset use words and fill, pass), DARK-1 not verifiable (canvas mode set by the story), DARK-4 pass (page `#131210`, words `#F1EEE8`; UXR-R3 is the preview, not the panel), DARK-5 pass (fields and buttons told apart by a lighter fill, no shadow)

```findings
verdict: Needs changes
score: 6/10
UXR-R1 | P1 | D6+G6+CONTRAST-3 | RoleMapper word line, light 390 | Says "Pass 15.98:1" with no pair, no need, shown twice with the same number; a fail would not say which colour to change | One line per pair: "Words colour on Page colour: Pass 15.98:1 (needs 7:1)"; use role labels, not ids
UXR-R2 | P1 | G10 | TuningPanel and Panel story, light 390 | Preview starts at y=905 on an 844px screen while the slider is at y=100; moving a knob shows no result | Preview first and sticky on a phone, side by side at 1280; offer it as a kit layout
UXR-R3 | P1 | CONTRAST-1+DARK-4 | Panel story Dark, preview text | Preview words measure 1.08:1 (theme ink on the knob's light page) while the panel says Pass 15.98:1 | Drive preview words from the words knob; story test that preview words meet the role need in both modes
UXR-R4 | P2 | G12+V10 | LiveSlider, all shots | "Air: 16px" repeats "Air 16px" and sets two bold headlines in a row | Delete the headline line in LiveSlider; test that the label appears once
UXR-R5 | P2 | G6 | ColorField Copy and ResetExport status | Two buttons say only "Copy"; role colours never pass onCopied so Copy is silent; export says only "Copied" | "Copy hex" plus "Copied #1E1B17" or "Couldn't copy. Allow clipboard access and try again."; export says "Copied CSS" or "Copied JSON"
UXR-R6 | P2 | G4+D6 | OptionTabs, ViewerSwitch, light 390 | "Tall / Wide" and "Dad / Mom" have no visible group title | Show each group label as a caption above the group
UXR-R7 | P2 | CLEAN-5+D3 | LiveSlider Reset vs Copy and Reset all | Slider Reset is a full-width pill, other buttons are compact pills | Compact Reset on the label row, 44px target, name "Reset Air"
UXR-R8 | P2 | CLEAN-4+G2 | ColorField row and ResetExport, light 390 | Copy wraps under the field, Copy as JSON wraps alone, Reset all sits beside Copy with no confirm | Copy at the field's trailing edge; Reset all on its own line with a confirm; CSS and JSON as an even pair
UXR-R9 | P2 | V7+CONTRAST-3 | Swatches, design tester and RoleMapper | The current swatch has no selected mark; swatches are dropped for mapped colours | Mark the current swatch with a check and weight; pass swatches through RoleMapper
UXR-R10 | P2 | G8 | PhoneFrame default 390, Panel shots 406 wide | Fixed 390 frame plus padding makes the shots 406 wide; ux-rules found no sideways scroll, so confirm | maxWidth 100% on PhoneFrame
```

```uxrun
date: 2026-12-11
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: Tuning panel parts, PR 158 | phone | /mnt/project-files/building-blocks/tuning-review
finding: UXR-R1 | P1 | D6 | docs/runs/assets/tuning-panel-390-light.png | readability line names no pair and repeats | one line per pair with role labels
finding: UXR-R2 | P1 | G10 | docs/runs/assets/tuning-panel-390-light.png | preview below the fold while tuning | sticky preview first
finding: UXR-R3 | P1 | CONTRAST-1 | docs/runs/assets/tuning-panel-390-darkmode.png | preview words 1.08:1 | drive words from the knob
finding: UXR-R4 | P2 | G12 | docs/runs/assets/tuning-parts-390-light.png | label and value shown twice | delete the headline
finding: UXR-R5 | P2 | G6 | docs/runs/assets/tuning-panel-390-light.png | Copy ambiguous and silent | name what is copied and say it worked
finding: UXR-R6 | P2 | G4 | docs/runs/assets/tuning-panel-390-light.png | segmented groups without visible titles | caption each group
finding: UXR-R7 | P2 | CLEAN-5 | docs/runs/assets/tuning-parts-390-light.png | full-width Reset vs compact pills | compact Reset
finding: UXR-R8 | P2 | CLEAN-4 | docs/runs/assets/tuning-panel-390-light.png | Copy and export rows wrap unevenly | align and split Reset all
finding: UXR-R9 | P2 | V7 | docs/runs/assets/tuning-tester-390-light.png | current swatch unmarked | mark it
finding: UXR-R10 | P2 | G8 | docs/runs/assets/tuning-panel-390-darkmode.png | shot is 406 wide | maxWidth 100%
verdict: Needs changes
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-11
agent: ux-reviewer
product: building-blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: PR 158 tuning kit panel parts and stories, four 390px shots, ux-rules on a static Storybook build
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: ux-rules | ok | tuning-panel light and dark at 390, 1280, 320: G9 only (component canvas, no h1)
tool: pixel-sample | ok | contrast ratios sampled from the supplied shots
verdict: Needs changes
findings: 10
p0: 0
artifact: docs/runs/assets/tuning-panel-390-darkmode.png
escalated: yes
escalation_reason: harness showed no token or cost count
```
