# ux-reviewer, 2026-12-01: P2 Textarea, Progress, Toast

Verdict: Ready (after UX-R1). Visual score 8/10: three components built on existing tokens (Field's own look, c.fill track and accent bar, the inverse surface for the toast), no new colors, one font set.
Reviewed from code, stories and tests; no screenshots were taken (Storybook was not built in this lane), so every look-based claim below is inferred from tokens and tests, not seen.

The critic's line: "Fine. The toast is the only one that can hurt you, and it now speaks on an iPhone."

## Checks (label, role, state, 44 pt, scaling text, focus, reduce motion, contrast in dark)
- Textarea: label visible and the accessible name; error is an alert; "n of max" is plain text (not read per keystroke); the box follows the text size (tested at 200 percent); no new colors.
- Progress: role progressbar, name = label, now/min/max and spoken text; number is drawn as text, never color only; bar vs track 3:1 in all 40 sets; the sliding bar stops with Reduce Motion.
- Toast: live region polite or assertive, buttons outside it, Close always present, targets 44 pt at 200 percent text, ink 4.5:1 in all 40 sets, no timer left after unmount, web focus ring on its buttons in the inverse accent.

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P1 | A1+CONTRAST-3 | Toast, Textarea near-limit words, iPhone | VoiceOver ignores accessibilityLiveRegion, so the toast and the limit words were silent on iPhone | Also call announceForAccessibility on iOS only (fixed, test first: [qa:red UX-R1]) |
| UX-R2 | P2 | A2 | Toast, web | No Escape key to close the toast; Close button and Tab work | Add Escape handling on web in a later pass |
| UX-R3 | P2 | WCAG 2.2.1 | Toast with an action | 5 s default can end before a slow user reaches the action | Docs now say to use durationMs 0 for toasts with an action; consider a longer default when an action is given |
| UX-R4 | P2 | V8 | Toast above keyboard | The layer does not move above the on-screen keyboard | Pair with the keyboard-avoiding form pass (P9) |
| UX-R5 | P2 | V6 | Toast | Tone has no look beyond announcement priority (danger vs info look the same); colored marks failed 3:1 on the inverse fill in every theme | Pick a non-color mark (icon plus word) when the icon set lands |

## Cut list
Nothing to cut. `tone` on Toast could go if a mark is not added (UX-R5); kept for the assertive announcement.

## Acceptance criteria for qa-tdd
UX-R1 is covered by the two UX-R1 describe blocks in `textarea.test.tsx` and `toast.test.tsx`. UX-R2 to UX-R5 are P2 and recorded only.

## For Chase
Nothing needed. Device check for VoiceOver and TalkBack on a phone is still owed (not verifiable here).

Hard rules checked: CLEAN-1 pass (SPACE tokens only), CLEAN-2 pass (1 family set: the theme's), CLEAN-3 pass (accent, c.fill neutral, inverse surface for the toast; no new colors), CLEAN-4 pass (text left, buttons right-aligned in the toast, label above the box), CLEAN-5 pass (Textarea is Field; Progress and Toast use Txt and theme tokens), CONTRAST-1 pass (tested 4.5:1, all 40 sets), CONTRAST-2 pass (bar vs track 3:1 tested, all 40 sets), CONTRAST-3 pass (UX-R1 fixed; number drawn as text), DARK-1 not verifiable (follows ThemeProvider, needs the system setting on a device), DARK-4 pass (theme palettes, no literal black or white), DARK-5 pass (toast is told apart by the inverse surface, not a shadow)

```findings
verdict: Ready
score: 8/10
UX-R1 | P1 | A1+CONTRAST-3 | Toast and Textarea limit words, iPhone | VoiceOver ignores live regions so they were silent | Announce on iOS only; fixed with a failing test first
UX-R2 | P2 | A2 | Toast, web | No Escape key to close | Add Escape on web later
UX-R3 | P2 | A2 | Toast with an action | 5 s may end before a slow user reaches the action | Docs say durationMs 0 for toasts with an action
UX-R4 | P2 | V8 | Toast above keyboard | The layer does not rise above the on-screen keyboard | Pair with the keyboard-avoiding form pass
UX-R5 | P2 | V6 | Toast | Tone has no look beyond announcement priority | Add a non-color mark when the icon set lands
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P2 components | phone | docs/reviews/2026-12-01-ux-reviewer-p2.md
finding: UX-R1 | P1 | A1+CONTRAST-3 | src/native/components/Toast.tsx | VoiceOver ignores live regions | Announce on iOS only
finding: UX-R2 | P2 | A2 | src/native/components/Toast.tsx | No Escape key to close | Add Escape on web later
finding: UX-R3 | P2 | A2 | docs/components/Toast.md | 5 s may end before a slow user reaches the action | durationMs 0 for toasts with an action
finding: UX-R4 | P2 | V8 | src/native/components/Toast.tsx | Layer does not rise above the keyboard | Pair with the keyboard-avoiding form pass
finding: UX-R5 | P2 | V6 | src/native/components/Toast.tsx | Tone has no look beyond announcement priority | Add a non-color mark later
verdict: Ready
rechecked: no
escalated: no
```

```agentrun
date: 2026-12-01
agent: ux-reviewer
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: Textarea, Progress and Toast stories, code and tests (P2)
tool: agent-guard | ok | kill ux-reviewer not tripped
verdict: Ready
findings: 5
p0: 0
artifact: docs/reviews/2026-12-01-ux-reviewer-p2.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
