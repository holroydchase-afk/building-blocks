# Docs site PR 6 review, round 1 (2026-12-04)

Goal: "a pixel-close match of React Native Reusables' docs, black and white". Scope: only what PR 6 changes for users: the Button preview's one live "Save" button (new Default story), the Toast preview's one "Show toast" trigger and its toast (web timer fix in `src/native/components/Toast.tsx`, fixed safe-area metrics in `site/main.tsx`), and the VerifyCode resend countdown (tabular-nums slot). Build reviewed: claude/project-thread-pc25h3 @ 5c05c6e, `npm run build-site`, site-dist served under /building-blocks/ (and storybook-static under /building-blocks/storybook/ for VerifyCode). Shots: `docs/runs/shots-site-pr6/` (1440x900 and 390x844, light and dark, deviceScaleFactor 1). No reference screenshots are committed. Not checked: real phone, screen reader.
Agents: ux-reviewer.

## Verdict: Needs changes (score 7/10, bar 8)
- Hiring manager, laptop: Button page is now the Reusables shape (one centered button in a 796x450 preview, Usage is exactly what an app writes). Toast works (shows inside the preview, leaves on its own at 5.1 s, hover pauses it, Enter opens it), but the toast itself renders as a 108x98 box with "Close" wrapped under "Saved.", which reads as broken on the one page whose job is to show it.
- Recruiter, phone, 90 s: Show toast works first tap and the toast lands in view (y 656 of 844); no sideways scroll at 390.
- VerifyCode user: words hold still. " s" stays at x 264.2 at 29, 9 and 8 s (measured); the accessible name stays the whole sentence ("Resend code in 29 s").
- Critic: "You built a toast and it's a sticky note with the button falling off the bottom?"

## Findings
| ID | Pri | Where | Problem | Fix |
|---|---|---|---|---|
| UXR-R1 | P1 | Toast preview, all widths and modes (toast-wide-light-shown-preview.png) | V8+D6: toast measured 108x98; "Close" drops below "Saved." and is centered while "Saved." is left. Cause: the absolute toast layer sits in the shrink-wrapped story box (about the width of "Show toast"), not the preview. Reusables/Sonner shows a one-row toast about 356 px wide | Story wrapper fills the preview (width 100%, height 450, trigger centered). Toast: width 100%, maxWidth 420, centered; one row when it fits: text flex 1 left, Close right, 16 px padding, 12 px radius kept; wraps to two rows only below 280 px |
| UXR-R2 | P2 | Toast preview vs Button preview, 1440 (toast-wide-light.png, button-wide-light.png) | CLEAN-5: Button's trigger is centered in a 450 px preview; Toast's sits 33 px from the top of a 486 px preview | Toast preview 450 px like every page, "Show toast" centered, toast 16 px above the preview's bottom edge |

Not findings: the 46 px pill Button differs from Reusables' 40 px, 6 px-radius button on purpose (44 pt minimum target, MONO_PALETTE theme). Dark page #050505 / #f8f8f8 is the recorded UXR-R10 exception (SITE-14). Double press shows one toast, not a pile (measured).

## Cut list
- Toast preview: cut the Frame decorator's extra 36 px of height (fold into UXR-R2). Buys one preview size on every page.
- Button page: nothing to cut; it is one button, the goal for SITE-19.

## Evidence
- Measured (Playwright, scripts in session scratch): preview boxes 796x450 (Button) and 796x486 (Toast) at 1440; toast 108x98 at x 654, y 656, white on #0a0a0a light and #0a0a0a on #fafafa dark, 17 px text; Close 75x44; aria-live polite; toast gone at 5116-5148 ms in all four runs; hover kept it past 6.5 s, gone 6 s after the pointer left; Enter on the focused trigger shows it; 0 console errors, 0 requests off localhost; scrollWidth equals viewport at 390 and 1440. ux-rules: Button 0 failures in 3 views, Toast 0 failures in 5 views (with --click Show toast).
- VerifyCode: verifycode-phone-light-29s.png, -9s.png, -8s.png (" s" at x 264.2 each time).
- Inferred: how the one-row toast looks at 420 px (no after shot yet; this is round 1).

## Acceptance criteria
- AC-R1: Given the Toast page at 1440 and 390, When Show toast is pressed, Then the toast is 280-420 px wide (390: preview width minus 32 px), fully inside .preview, and "Saved." and Close share one row (vertical centers within 4 px) (auto)
- AC-R2: Given the Button and Toast pages at 1440, Then both .preview boxes are 450 px tall and the trigger's center is within 4 px of the preview's center (auto)

## For Chase
- Nothing needed from you. One P1 for the engineer: the toast renders as a narrow two-line box on the site.
- Real-phone check still owed for the toast position above the home bar.

Hard rules checked: DARK-1 pass (opened dark with no ?mode under prefers-color-scheme: dark), DARK-4 pass by recorded exception (UXR-R10, SITE-14: #050505 / #f8f8f8 kept for black and white), DARK-5 pass (preview #0a0a0a on #050505 with 1px #262626 border, no shadow), CONTRAST-1 pass (Code tab #a3a3a3 on #050505 dark, #636363 light; toast white on #0a0a0a), CONTRAST-2 pass (preview border and toast edge visible in both modes), CONTRAST-3 pass (selected tab by fill and weight, not color), CLEAN-1 pass (preview 450 px, 56 px section gaps), CLEAN-2 pass (2 families: system-ui, ui-monospace), CLEAN-3 pass (primary ink #0a0a0a, secondary #737373, neutrals #fafafa/#e5e5e5), CLEAN-4 pass (h1, lead, tabs and preview on one 310 px left edge at 1440), CLEAN-5 fail (UXR-R2)

```findings
verdict: Needs changes
score: 7/10
UXR-R1 | P1 | V8+D6 | Toast preview, all widths | Toast 108x98 with Close wrapped under Saved | Wrapper fills preview; toast width 100% max 420, one row text left Close right
UXR-R2 | P2 | CLEAN-5 | Toast vs Button preview, 1440 | Trigger at top of a 486 px preview, Button centered in 450 | 450 px preview, trigger centered, toast 16 px above bottom
```

```uxrun
date: 2026-12-04
product: Building Blocks
tier: advisory
model: claude-opus-5-5
tokens: 0
cost_usd: 0
flow: docs site Button and Toast pages, Show toast, VerifyCode countdown | phone, laptop | docs/runs/shots-site-pr6
finding: UXR-R1 | P1 | V8+D6 | docs/runs/shots-site-pr6/toast-wide-light-shown-preview.png | Toast 108x98 with Close wrapped under Saved | Full-width wrapper, toast max 420, one row
finding: UXR-R2 | P2 | CLEAN-5 | docs/runs/shots-site-pr6/toast-wide-light.png | Trigger at top, preview 486 vs 450 | 450 px preview, trigger centered
verdict: Needs changes
rechecked: no
escalated: yes
escalation_reason: harness showed no token or cost count
```

```agentrun
date: 2026-12-04
agent: ux-reviewer
product: Building Blocks
tier: advisory
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: docs site PR 6 (Button and Toast pages, Show toast) at /building-blocks/, 1440x900 and 390x844, light and dark; VerifyCode story in Storybook
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: ux-rules | ok | 0 failures on Button (3 views) and Toast with Show toast clicked (5 views)
tool: agent-guard | ok | cost under 1.00 USD cap
verdict: Needs changes
findings: 2
p0: 0
artifact: docs/runs/2026-12-04-ux-reviewer-site-pr6.md
escalated: yes
escalation_reason: harness showed no token or cost count
```

## Round 2 (2026-12-04, re-check of 4e61c55)

Build: claude/project-thread-pc25h3 @ a92ece6 (fix 4e61c55), `npm run build-site`, site-dist served under /building-blocks/. Shots: `docs/runs/shots-site-pr6/round2/` (our pages only: Button and Toast, 1440x900 and 390x844, plus Toast at 320x700; light and dark; deviceScaleFactor 1; Toast after clicking Show toast). Rechecked: yes.

### Verdict: Ready (score 8/10, bar 8)
- Hiring manager, laptop: the toast is now one dark 420x76 bar, "Saved." left, Close right, centered in the preview, 16 px off its bottom edge. It reads as a toast, not a sticky note.
- Recruiter, phone: Show toast works first tap; the toast fills the preview minus 16 px each side (326 px at 390) and lands in view (y 679 to 755 of 844). No sideways scroll at 390 or 320.
- Critic: "Fine, that one looks like it came out of a real phone."

### Round 1 findings
| ID | Status | Evidence |
|---|---|---|
| UXR-R1 | Closed | Toast 420x76 at 1440, 326x76 at 390, 256x76 at 320 (preview width minus 32), all inside .preview. "Saved." center y 709 and Close center y 709 (1440): one row, at every width measured. 12 px radius, 17 px text, Close 75x44. toast-wide-light-shown.png, toast-phone-dark-shown.png, toast-320-light-shown-preview.png |
| UXR-R2 | Closed | Button and Toast previews both 796x450 at 1440 (358x450 at 390); trigger center 538 equals preview center 538 on both pages. button-wide-dark.png, toast-wide-light-shown.png |

New at P0 or P1: none. ux-rules: 0 failures on Toast (5 views, --click Show toast) and Button (3 views). 0 console errors in 10 page loads. At 320 the toast is 256 px, under AC-R1's 280 floor only because the preview itself is 288 px; it stays one row, so not a finding.

Hard rules checked: DARK-1 pass (dark from prefers-color-scheme, no ?mode), DARK-4 pass by recorded exception (UXR-R10, SITE-14), DARK-5 pass (preview #0a0a0a with 1px border, toast #fafafa on it, no shadow), CONTRAST-1 pass (toast #fff on #0a0a0a light, #000 on #fafafa dark), CONTRAST-2 pass (preview border and toast edge visible both modes), CONTRAST-3 pass (selected tab by fill and weight), CLEAN-1 pass (450 px preview, toast 16 px inset), CLEAN-2 pass (2 families: system-ui, ui-monospace), CLEAN-3 pass (primary #0a0a0a, secondary #737373, neutrals #fafafa/#e5e5e5), CLEAN-4 pass (h1, lead, tabs and preview on one 310 px left edge at 1440), CLEAN-5 pass (both previews 450 px, trigger centered)

```findings
verdict: Ready
score: 8/10
```
