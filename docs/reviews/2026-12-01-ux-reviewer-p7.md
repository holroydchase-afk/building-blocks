# ux-reviewer, 2026-12-01: P7 App tab bar, Image viewer

Verdict: Ready. Visual score 8/10: both use existing tokens only (surface bar, accent on the selected pill, muted for the rest; the viewer uses the theme's own dark palette), one font set, no new colours.
Seen in a throwaway react-native-web harness (outside the repo, headless Chrome) at 390 wide light and dark for the tab bar and 320 wide for the viewer; the harness page background was unthemed, so only the components were judged. Phone behaviour (VoiceOver, TalkBack, a hardware keyboard, the real keyboard hiding the bar) is not verifiable here.

The critic's line: "The bar is calm. The 99+ lump sits on the icon like a sticker, and Previous and Next end up on different rows."

## Checks (label, role, state, 44 pt, scaling text, focus, reduce motion, contrast in dark)
- App tab bar: tablist and tab roles, selected state, label as the name with the full count, visible word under the icon (hidden only by the app's `iconOnly`, names kept), targets at least `theme.minTarget` (tested in 40 sets), words stop at `LABEL_SCALE_CAP`, selected is an accent pill plus a semibold word, not colour alone, 4.5:1 selected and unselected on the bar in 40 sets, web focus ring, hides while a field is focused (tested), safe-area bottom edge.
- Image viewer: dialog named by the picture, modal flags, Close, Previous, Next, Zoom in and Zoom out all visible words (never gesture-only), disabled ends stay readable (seen: muted word, thinner border), counter is text, ink on the dark scrim 4.5:1 in 40 sets, iPhone announces a change of picture, no fade with Reduce Motion (tested).

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P2 | V4 | App tab bar, badge, 390 wide | The "99+" badge is wider than the icon and sits over its glyph | Anchor the badge to the icon's top-right corner with its left edge there, instead of a fixed right offset |
| UX-R2 | P2 | V4 | Image viewer, 320 wide | The four buttons wrap as Previous, Zoom out / Zoom in, Next, so the pair that belongs together is split | Two rows by purpose: Previous and Next, then Zoom out and Zoom in |
| UX-R3 | P2 | A1 | App tab bar, bottom inset | Space given to screens includes the bottom inset only if a SafeAreaProvider is above; without one the web build throws | Docs say a SafeAreaProvider is required (added); consider a clear error |
| UX-R4 | P2 | A2 | Image viewer, web | Escape closing relies on react-native-web's Modal; not seen working | Check on the web build when #60 lands and the viewer moves to our Modal |
| UX-R5 | P2 | G12 | App tab bar | The bar hides on field focus only; a hardware keyboard with no field focus keeps it, which is right, but a focused field behind the bar is not scrolled into view by the bar | Pair with the keyboard-avoiding form pass (P9) |

## Cut list
Nothing to cut. `counterText` and the four word props are small and are needed for other languages.

## Acceptance criteria for qa-tdd
No P0 or P1, so no new failing tests. UX-R1 to UX-R5 are P2 and recorded only.

## For Chase
Nothing needed. A phone check (VoiceOver and TalkBack on both components, the real keyboard hiding the bar) is still owed.

Hard rules checked: CLEAN-1 pass (SPACE tokens only; seen at 390 and 320), CLEAN-2 pass (1 family set: the theme's), CLEAN-3 pass (accent, muted and surface for the bar; the theme's dark palette for the viewer; no new colors), CLEAN-4 fail (UX-R1, UX-R2), CLEAN-5 pass (Pressable, Text and theme tokens as the rest of the kit), CONTRAST-1 pass (tested 4.5:1, 40 sets), CONTRAST-2 pass (selected pill and viewer button borders seen; the word carries the meaning), CONTRAST-3 pass (selected is a pill and a heavier word, disabled is a thinner border and a muted word, counts are text), DARK-1 not verifiable (the bar takes dark from ThemeProvider; the viewer always uses the dark palette by design; needs the phone setting), DARK-4 pass (viewer backdrop is the palette's dark grey, words off-white; seen), DARK-5 not verifiable (the harness page was unthemed, so the bar against a dark page was not seen; the code uses c.surface, a hairline border and no shadow)

```findings
verdict: Ready
score: 8/10
UX-R1 | P2 | V4 | App tab bar badge, 390 wide | The 99+ badge covers the icon glyph | Anchor the badge's left edge to the icon corner
UX-R2 | P2 | V4 | Image viewer buttons, 320 wide | Previous and Next wrap onto different rows | Two rows: Previous and Next, then the zoom pair
UX-R3 | P2 | A1 | App tab bar, web and bottom inset | Needs a SafeAreaProvider or it throws | Docs say so; consider a clear error
UX-R4 | P2 | A2 | Image viewer, web | Escape depends on react-native-web Modal, not seen | Check when the viewer moves to our Modal
UX-R5 | P2 | G12 | App tab bar | A focused field is not scrolled clear of the bar by the bar | Pair with the keyboard-avoiding form pass
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P7 components | phone | docs/reviews/2026-12-01-ux-reviewer-p7.md
finding: UX-R1 | P2 | V4 | src/native/components/AppTabBar.tsx | 99+ badge covers the icon | Anchor left edge to the icon corner
finding: UX-R2 | P2 | V4 | src/native/components/ImageViewer.tsx | Previous and Next wrap apart | Two rows by purpose
finding: UX-R3 | P2 | A1 | docs/components/AppTabBar.md | Needs a SafeAreaProvider | Docs say so
finding: UX-R4 | P2 | A2 | src/native/components/ImageViewer.tsx | Escape on web not seen | Check with our Modal
finding: UX-R5 | P2 | G12 | src/native/components/AppTabBar.tsx | Focused field not scrolled clear of the bar | Pair with P9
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
input: App tab bar and Image viewer stories, code, tests and harness screenshots (P7)
tool: agent-guard | ok | kill ux-reviewer not tripped
verdict: Ready
findings: 5
p0: 0
artifact: docs/reviews/2026-12-01-ux-reviewer-p7.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
