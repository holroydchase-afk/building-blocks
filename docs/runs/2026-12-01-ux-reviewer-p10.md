# ux-reviewer run, 2026-12-01: P10 (Rating, PullToRefresh, StickySectionList)

Hi, I'm the UX reviewer. I looked at the three components' code, tests and stories, and rendered them in a throwaway react-native-web page (Chromium, 390 and 320 wide, light and dark; every button measured, no horizontal scroll). No device or screen reader was available, so VoiceOver and TalkBack behavior (the adjustable group with button children, the live region) is unproven and needs a phone. Sticking while scrolling was not exercised in the browser.

UX-R1 | P2 | Rating | read-only marks sit closer together than the tappable ones (no 44 pt cell), so a read-only rating and an editable one do not line up | recorded
UX-R2 | P2 | Rating | the adjustable group is not itself an accessible element, so iPhone VoiceOver may not offer increment and decrement before the marks (marks stay reachable); check on a phone | recorded
UX-R3 | P2 | Rating | max above 7 wraps to a second row at 390 wide; the doc says to use Slider past about ten | recorded
UX-R4 | P2 | PullToRefresh | the Refresh button is always visible and takes a row; intended by the spec so people who cannot pull have a path | recorded
UX-R5 | P2 | StickySectionList | header text is inset by SPACE.md while the story's rows have no inset; consumers pad their own rows | recorded, story only

Hard rules checked: CLEAN-1 pass (4 to 8 pt gaps between marks and rows, screenshots), CLEAN-2 pass (1 font family counted in the browser), CLEAN-3 pass (accent mark, ink text, page neutral), CLEAN-4 fail (UX-R1 read-only marks tighter than tappable; UX-R5 story inset), CLEAN-5 pass (same Txt styles and gaps as the other kit components), CONTRAST-1 pass (header ink on page 4.5:1 in all 40 sets, test), CONTRAST-2 pass (mark outline 3:1 on page in all 40 sets, test), CONTRAST-3 pass (filled vs empty by fill and outline plus the words 4 of 5), DARK-1 pass (theme comes from useTheme, no own appearance flag), DARK-4 pass (page and ink come from theme.c; dark screenshot is dark grey with off-white text), DARK-5 pass (no shadows or elevation used; sticky header uses the solid page color); also checked: no product words in src, stories or docs (grep); no network; no allowFontScaling false (grep and expectScalable in every theme); targets from theme.minTarget with no literal 44, 48 or 60 (grep; measured 44 x 44 marks and a 48 pt Refresh button); colors from theme tokens with no hex (grep); Light and Dark stories only, no Easy view; focus ring on each Rating mark through useWebFocusRing; reduce motion not applicable (none of the three animates); sticky header scrolling not verifiable here (not exercised in the browser)

```uxrun
date: 2026-12-01
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P10 components | phone | src/native/stories
finding: UX-R1 | P2 | V4 | src/native/components/Rating.tsx | read-only marks tighter than tappable | align later
finding: UX-R2 | P2 | W4 | src/native/components/Rating.tsx | adjustable group not an accessible element | phone check
finding: UX-R3 | P2 | W3 | src/native/components/Rating.tsx | wraps beyond 7 marks | documented in docs
finding: UX-R4 | P2 | V7 | src/native/components/PullToRefresh.tsx | button always shown | intended
finding: UX-R5 | P2 | V4 | src/native/stories/StickySectionList.stories.tsx | header and row inset differ | story only
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```
