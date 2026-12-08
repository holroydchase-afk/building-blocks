# ux-reviewer run, 2026-12-01: P1 (Switch, Divider, Link, Spinner)

Hi, I'm the UX reviewer. I looked at the four components' stories, props and a11y against the baseline (label, role, state, 44 pt, scaling text, focus, reduce motion, dark contrast).
Review was from the code, tests and stories; no device or screen reader was available, so VoiceOver and TalkBack behavior is unproven (needs a phone).

UX-R1 | P1 | Switch | W2/SPEC rule 8: no focus ring on the web; keyboard users could not see where they are | fixed test-first (switch.test.tsx UX-R1)
UX-R2 | P1 | Switch | V7: a disabled switch looked the same as an enabled one except the OS thumb; label and word now muted at 4.5:1 | fixed test-first (switch.test.tsx UX-R2)
UX-R3 | P2 | Link | V7: no pressed state; fix later with STATE.pressedOpacity | recorded
UX-R4 | P2 | Link | inline links cannot wrap inside a paragraph (a Pressable in a Text); doc now says "in a row" and the prop comment matches | recorded, docs fixed
UX-R5 | P2 | Link | on the web it is a pressable, not a real anchor (no open in new tab from the context menu) | recorded
UX-R6 | P2 | Spinner | announcement is explicit on iPhone and web and left to the live region on Android; needs a check with VoiceOver and TalkBack on a phone | recorded
UX-R7 | P2 | Switch | the platform switch's own disabled look is faded; the row words are not (intended) | recorded

Hard rules checked: no product words in src, stories or docs; no network (Link only calls Linking.openURL on press); no allowFontScaling false; targets from theme.minTarget (no literal 44, 48, 60); colors from theme.c and theme.extras (no hex); Light and Dark stories only, no Easy view; decoration (Divider line, hidden native switch) hidden from screen readers

```uxrun
date: 2026-12-01
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P1 components | phone | src/native/stories
finding: UX-R1 | P1 | W2 | src/native/components/Switch.tsx | no web focus ring | add useWebFocusRing
finding: UX-R2 | P1 | V7 | src/native/components/Switch.tsx | disabled looks like enabled | muted label and word
finding: UX-R3 | P2 | V7 | src/native/components/Link.tsx | no pressed state | pressed opacity
finding: UX-R4 | P2 | W3 | src/native/components/Link.tsx | inline link cannot wrap in a paragraph | docs say row
finding: UX-R5 | P2 | G5 | src/native/components/Link.tsx | no real anchor on web | later
finding: UX-R6 | P2 | W4 | src/native/components/Spinner.tsx | announcement unproven on devices | phone check
finding: UX-R7 | P2 | V7 | src/native/components/Switch.tsx | platform disabled thumb is faded | none
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```
