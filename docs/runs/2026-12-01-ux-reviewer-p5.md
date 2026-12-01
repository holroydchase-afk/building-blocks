# ux-reviewer, 2026-12-01: Avatar, FAB and Skeleton (batch P5)

Hi, I'm the UX reviewer. I reviewed Avatar, FAB and Skeleton as the least tech-savvy user (finds the main button, never confused by a placeholder, hears each person's name once) and as the harshest critic ("Did your nephew make this?"). The repo's Storybook is not usable in a browser here, so I built the three for the web with react-native-web in a throwaway harness outside the repo and drove it with Playwright (Chrome) at 390 and 320 wide, light and dark, Paper theme. I also read the jest suites (64 Avatar, FAB and Skeleton tests across 40 theme sets).

Verdict: Ready. Score 8/10. One P1 found (UX-R1, the status dot was clipped to a sliver), fixed test first and re-shot. No P0. Open: P2s below.

Measured in the browser (Paper only; the 40-set contrast proof stays in jest):
- Avatar: pressable one is a 48 px box on web (44 pt target plus the 2 px focus border), role button, named by the name. Letters accent on the soft fill, readable at sm, md and lg. After the fix the status dot is whole, 13 pt on md, green with a surface edge.
- FAB: 143 x 44 px extended, 44 px collapsed with the word as a caption, word on accent in both modes, sits 144 px above the bottom with a 96 pt tab bar space (never under it). Keyboard focus draws a 2 px ring (white on light, black on dark) on the accent fill.
- Skeleton: aria-hidden, opacity pulses between 1 and 0.5 (read 0.77, then 0.50), no sideways scroll at 320, no console errors.

Not verified: a real screen reader or phone, the phone's text-size slider (jest mocks fontScale 1, 1.35 and 2), Reduce Motion in a browser (jest covers it), the other nine themes in a browser, the keyboard-hide of the FAB in a browser (jest covers it with a real Field).

Hard rules checked: CLEAN-1 pass (8 to 16 pt gaps in the row, 16 pt gutters, nothing touches an edge), CLEAN-2 pass (1 family: the system sans stack, weights 400 and 600), CLEAN-3 pass (primary terracotta accent, secondary its soft tint, neutral ink and fill greys, status green only on the dot), CLEAN-4 pass (avatars share a centre line; the FAB aligns to the 16 pt right gutter), CLEAN-5 pass (SPACE and RADIUS tokens, the kit's accent and focus ring), CONTRAST-1 pass (letters 4.5:1 or 7:1 high contrast, FAB word 4.5:1, proven by jest in 40 sets), CONTRAST-2 pass (focus ring 2 px on the accent; the status dot has a surface edge), CONTRAST-3 pass (status is a word in the spoken label as well as a dot; the FAB always has a word), DARK-1 not verifiable (the components take dark only from ThemeProvider; whether an app follows the phone is the app's job), DARK-4 pass (dark page rgb(19,18,16), no pure black or white surface), DARK-5 not verifiable (no card surface in these components; the FAB uses the theme elevation, which is none in dark), DARK-6 pass (accent is lighter in dark, rgb(255,138,101))

## Changes
| ID | Priority | What | Status |
|---|---|---|---|
| UX-R1 | P1 | The Avatar status dot sat at the corner inside the clipping disc, so most of it was cut off and it read as a speck; also only 11 pt (V7, CONTRAST-3). Fix: dot outside the clip, 30 percent of the size. | Fixed, test first (avatar.test.tsx UX-R1, commits [qa:red UX-R1] then [qa:fix UX-R1]) |
| UX-R2 | P2 | Skeleton fill (c.fill) is very faint on the page, so a small skeleton can look like nothing in light mode. It is decorative and the screen must say Loading elsewhere, so left as is; consider extras.hoverFill or a line colour if a product finds it too quiet. | Open |
| UX-R3 | P2 | FAB (like Toast and Screen) needs a SafeAreaProvider above it on the web and phones, or it throws. Added to the FAB docs. | Open, documented |
| UX-R4 | P2 | A small Avatar (32 pt) pressable gets a 44 pt hit area but no bigger focus ring than its disc; the ring is drawn around the 44 pt box on web. Check on a real keyboard. | Open |
| UX-R5 | P2 | The collapsed FAB caption is 13 pt footnote text on the page; fine for the floor (11) but small for older users. Easy view is out of scope here, revisit when it returns. | Open |

For Chase: (0) nothing needed from you. (1) Avatar has one prop beyond the spec, `decorative`, so a name drawn beside it is not read twice; say if you want it removed. (2) In a high-contrast set where the soft accent cannot give 7:1 the Avatar draws a plainer fill (pomegranate light was 6.46:1). (3) Real-device check still owed: VoiceOver and TalkBack reading of Avatar and FAB.

```findings
verdict: Ready
score: 8/10
UX-R1 | P1 | V7+CONTRAST-3 | Avatar status dot | dot clipped to a sliver by the disc and 11 pt | dot outside the clip, 30 percent of size (fixed, re-shot)
UX-R2 | P2 | V6 | Skeleton | fill is faint on the page in light mode | consider a stronger placeholder colour if a product finds it too quiet
UX-R3 | P2 | G4 | FAB docs | needs a SafeAreaProvider or it throws | documented in docs/components/FAB.md
UX-R4 | P2 | W2 | Avatar small pressable | focus ring is drawn around the 44 pt box, not the 32 pt disc | check with a keyboard on web
UX-R5 | P2 | G7 | FAB collapsed caption | 13 pt footnote caption is small for older users | revisit with Easy view
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: avatar-fab-skeleton | phone | throwaway react-native-web harness outside the repo (not committed)
finding: UX-R1 | P1 | V7+CONTRAST-3 | docs/runs/2026-12-01-ux-reviewer-p5.md | status dot clipped to a sliver | dot outside the clip, 30 percent of size
finding: UX-R2 | P2 | V6 | docs/runs/2026-12-01-ux-reviewer-p5.md | skeleton fill faint on the page | stronger colour if too quiet
finding: UX-R3 | P2 | G4 | docs/runs/2026-12-01-ux-reviewer-p5.md | FAB needs a SafeAreaProvider | documented
finding: UX-R4 | P2 | W2 | docs/runs/2026-12-01-ux-reviewer-p5.md | small pressable avatar ring around the 44 pt box | check with a keyboard
finding: UX-R5 | P2 | G7 | docs/runs/2026-12-01-ux-reviewer-p5.md | collapsed caption 13 pt | revisit with Easy view
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```
