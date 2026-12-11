# UX review: RangeSlider (PR 159), 2026-12-11

Hi Chase, I'm the ux-reviewer. I looked at RangeSlider in light and dark at 390 wide, read the code, and measured the screenshot pixels. Showcase mode (a Building Blocks component a recruiter may open in Storybook).

**Verdict: Ready.** Visual score 8/10 (the studio bar). No P0 or P1. Four P2 nits below, none hold it back.

**The critic's line:** "Fine, but why does the locked one look like it forgot its middle?"

**Personas:** least tech-savvy (Hearth grandparent) can drag, tap the track, and the live "$120K to $180K" words say the result. Recruiter on a phone: sees a plain labeled control, nothing odd. Hiring manager: parity with Slider (same 6 pt track, 28 pt thumb, same tokens) reads as a system.

## Checking the Gemini screenshot claims (from code and pixels, not trusted)
- "Thumbs are under 44 pt": half true, mostly not a defect. The drawn thumb is 28 pt (THUMB_SIZE), same as Slider. But the touch target is the whole gesture area (full width, minHeight minTarget = BASE_TARGET 44, 48 in Easy view), and the pan responder picks the nearer handle by value, so a finger anywhere in that 44 pt band works. Each handle's accessibility box is max(minTarget, 28) wide and minTarget tall. Rule met; no finding. (Tests do not assert the 44 box: see acceptance criteria.)
- "Locked state is unclear": partly true. Measured: locked fill (141,139,135) against its track (146,142,135) is 1.04:1, so the selected span is invisible. The thumbs are readable (3.17:1 light, 3.26:1 dark against the page) and the words say "$100K to $200K". So unclear, not unusable. UXR-R1.
- "Tight spacing between the two sliders": not supported. Track centre to next label is about 46 px; the 44 pt touch bands do not touch.
- "Low contrast in dark": not supported. Dark track 3.08:1 and locked thumb 3.26:1 against the page; both meet 3:1.
- "Add a lock icon / min and max labels": new features, not defects (P3 ideas; a lock icon is the caller's job, the component cannot know why it is disabled).

## Measured (screenshot pixels) vs inferred
Measured: light accent #AD371D 5.86:1 on page, track 3.04:1; dark accent 8.09:1, track 3.08:1; active fill vs track 1.93 light / 2.62 dark (each part passes against the page; the thumbs and words carry the span); locked fill vs track 1.04:1; label left edge, track left edge x=30 and value and track right edge x=360 line up. Inferred: focus ring look (no focus shot), 200% text, overlap of boxes when close.

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R1 | P2 | CONTRAST-2+V7 | Locked slider, both themes | Disabled fill is disabledInk on an extras.track track: 1.04:1, so the selected span between the thumbs is invisible. Same flaw exists in Slider. | In the disabled state draw the track in disabledFill (the lighter tone) and keep the fill in disabledInk, so the span is at least 3:1 against the track. |
| UXR-R2 | P2 | CONTRAST-3+D6 | Locked slider, label row | Disabled shows only as grey handles; the label and value stay full ink, while Switch dims its label to muted when disabled. A sighted user gets no word for why. | Dim the label and value to the muted tone when off, as Switch does (keep 4.5:1); leave "why locked" to the caller's label. |
| UXR-R3 | P2 | V5+V10 (inferred) | Web focus ring on a handle | The ring is a border on the 44 x minTarget handle box, which has no radius: a square ring around a round 28 pt thumb. At minGap 20 on this story the boxes are 25 pt apart, so the two rings overlap. | Give the handle box borderRadius RADIUS.pill (or ring the thumb), and confirm with a focus screenshot. |
| UXR-R4 | P2 | W3 (inferred) | Label row at 200% text | Value text does not shrink while the label does; a long label plus "$120K to $180K" may wrap oddly. Not run. | Check at 200% text on a phone; if it wraps badly, put the value under the label. |

## Cut list
Nothing to cut: two words, one track, two handles. Do not add min and max labels, a lock icon or tick marks (Gemini's suggestions): they add clutter for no stated task.

## Evidence
Shots reviewed: /mnt/project-files/building-blocks/rangeslider-review/the light and dark 390-wide RangeSlider PNGs in that folder. No before and after pairs (no fix made).

## Acceptance criteria for qa-tdd
- UXR-R1-AC: disabled with low 100, high 200: the disabled fill and its track differ by at least 3:1 in light and dark.
- UXR-R2-AC: when disabled, the label's colour is the muted tone and still 4.5:1 on the page.
- UXR-R3-AC: the handle ring style has a pill radius.
- BASE-AC: each handle box width and minHeight is at least theme.minTarget (44 standard, 48 Easy view); the drawn thumb stays 28.

## For Chase
1. Nothing needed from you. The checks that cannot run here: focus ring (UXR-R3) and 200% text (UXR-R4) on a real phone or web build.
2. docs/design has no component rules for sliders; I used tokens.json via the code.

Hard rules checked: DARK-1 not verifiable (system appearance setting needs the app; stories force the theme), DARK-4 pass (page #131210 not pure black, text #F1EEE8 not pure white), DARK-5 pass (no card, shadow or elevation in the control; slider sits on the page), CONTRAST-1 pass (label and value are ink on page, far above 4.5:1), CONTRAST-2 fail (UXR-R1: locked fill 1.04:1; active parts pass: accent 5.86/8.09, track 3.04/3.08, locked thumb 3.17/3.26), CONTRAST-3 fail (UXR-R2: locked state is grey only on the control; words and accessibilityState carry it), CLEAN-1 pass (16 pt gap between label row and track, 44 pt band), CLEAN-2 pass (1 family), CLEAN-3 pass (accent plus neutrals only), CLEAN-4 pass (label, track left edge x=30; value, track right edge x=360), CLEAN-5 pass (same 6 pt track, 28 pt thumb and tokens as Slider)

```findings
verdict: Ready
score: 8/10
UXR-R1 | P2 | CONTRAST-2+V7 | Locked slider, light and dark | Disabled fill vs track is 1.04:1 so the selected span is invisible | Draw the disabled track in disabledFill and keep the fill in disabledInk (3:1 between them)
UXR-R2 | P2 | CONTRAST-3+D6 | Locked slider label row | Disabled is shown by grey handles only; label and value stay full ink unlike Switch | Dim label and value to muted when disabled, keep 4.5:1
UXR-R3 | P2 | V5+V10 | Web focus ring on a handle | Ring is a square border on the 44pt box around a round 28pt thumb; rings overlap at small gaps | Give the handle box a pill radius or ring the thumb; confirm with a focus shot
UXR-R4 | P2 | W3 | Label row at 200% text | Value text does not shrink so a long label may wrap badly (not run) | Check at 200% on a phone; stack the value under the label if it wraps
```
