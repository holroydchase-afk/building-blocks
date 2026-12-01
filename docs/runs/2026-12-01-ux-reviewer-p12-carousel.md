# ux-reviewer, 2026-12-01: P12 Carousel

Hi, I'm the UX reviewer. I reviewed Carousel as the least tech-savvy user (finds Next on the first try, never needs to swipe) and as the harshest critic. I built a throwaway react-native-web harness outside the repo and looked at it in Chromium at 390 and 320 wide, light and dark (Paper theme), and measured the numbers below. The 40-set contrast proof is in the jest tests.

Verdict: Ready. Score 8/10. One P1 (web right-to-left) was found and fixed test first; the rest are P2.

Measured in Chromium (Paper theme):
- Region named "Tips" (role region); slide 1 exposed, the others aria-hidden; paging scrolled to exactly one page width (330 at 390, 260 at 320); no sideways page scroll at 320 or 390; no console errors after the fix.
- Previous 97 x 44 and Next 66 x 44 px (minTarget); Tab skips the disabled Previous and lands on Next with a 2 px accent focus ring.
- Light: counter and inactive dots 6.76:1 on the page, active dot and Next 5.86:1, disabled Previous 6.76:1 (readable). Dark: 8.31:1, 8.09:1 and 8.31:1.
- The current dot is 24 px wide, the others 8 px, so it is told apart by shape, not only color.

Not verified: a real screen reader (VoiceOver, TalkBack), a real phone and its text-size slider, real swiping with a finger, right-to-left on a device, Reduce Motion in a browser (jest covers it), the other nine themes in a browser.

## Changes
| ID | Priority | What | Status |
|---|---|---|---|
| UX-R1 | P1 | On the web, right-to-left set a `direction` style that react-native-web rejects (console error), so the reversed order could not hold. Fix: the web takes `dir="ltr"` on the scroller, phones keep the style. | Fixed, test first (carousel.test.tsx UX-R1) |
| UX-R2 | P2 | With many slides (24 at 320) the dots wrap into a block that looks like a grid. Consider hiding the dots above about 7 slides and keeping the counter. | Open |
| UX-R3 | P2 | A disabled Previous or Next differs from an enabled one by color only on screen (muted against accent); it is announced as disabled. Consider a second cue, such as a dash, if testing shows confusion. | Open |
| UX-R4 | P2 | Interactive content inside an off-screen slide (a link, a button) is hidden from screen readers but may still be reachable with Tab on the web. | Open |
| UX-R5 | P2 | On the web the arrow keys do not move the carousel; only the buttons and the swipe do. Add Left and Right on the region when a keyboard-heavy app asks. | Open |

For Chase: (0) DARK-1 is not verified: Carousel takes dark only from ThemeProvider, so whether an app follows the phone is the app's job. (1) Right-to-left was proven in jest and for the web attribute only; it needs one look on a right-to-left phone. (2) VoiceOver and TalkBack need one real check of the "n of N" slide names and the counter announcement.

Hard rules checked: CLEAN-1 pass (16 px padding in the card, 8 px gaps between counter, dots and buttons, nothing touches an edge at 320), CLEAN-2 pass (1 family: the system sans stack, regular weight only), CLEAN-3 pass (primary: terracotta accent; secondary: none; neutral: ink and muted greys; no status colors), CLEAN-4 pass (counter and dots centred between the two buttons, buttons share one baseline and a 44 px row), CLEAN-5 pass (SPACE and RADIUS tokens, the same accent, muted and focus-ring colors as Link and Tabs), CONTRAST-1 pass (counter 6.76:1 light and 8.31:1 dark, Next 5.86:1 and 8.09:1; 40 sets proven by jest), CONTRAST-2 pass (dots 5.86:1 to 8.31:1 against the page in the browser; focus ring is the accent at 2 px; 40 sets proven by jest at 3:1), CONTRAST-3 pass (current dot is wider as well as a different color; the counter is text; Previous and Next are words and announce disabled), DARK-1 not verifiable (Carousel adds no appearance setting; ThemeProvider does not read the system setting, so following the phone is the app's job; check in the first app that uses it), DARK-4 pass (dark page rgb(19,18,16), counter rgb(178,172,162): dark grey with off-white text, no pure black or white), DARK-5 pass (Carousel draws no surface or shadow of its own; it sits on the page or a Card)

```findings
verdict: Ready
score: 8/10
UX-R1 | P1 | G9+CLEAN-5 | Carousel (web, right-to-left) | the direction style is rejected by the browser layer, so the reversed order could not hold | dir attribute on the web (fixed, re-verified: no console error)
UX-R2 | P2 | CLEAN-1 | Carousel with many slides | 24 dots wrap into a block | hide the dots above about 7 slides
UX-R3 | P2 | CONTRAST-3 | Carousel buttons | disabled differs by color only on screen | add a second visual cue
UX-R4 | P2 | G9 | Carousel (web) | links inside off-screen slides may stay in the Tab order | make off-screen slides inert
UX-R5 | P2 | W2 | Carousel (web) | arrow keys do not move the carousel | add Left and Right on the region
```

```uxrun
date: 2026-12-01
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: P12 Carousel | phone | src/native/stories/Carousel.stories.tsx
finding: UX-R1 | P1 | G9 | src/native/components/Carousel.tsx | direction style rejected on the web | dir attribute on the web
finding: UX-R2 | P2 | CLEAN-1 | src/native/components/Carousel.tsx | many dots wrap into a block | hide above about 7
finding: UX-R3 | P2 | CONTRAST-3 | src/native/components/Carousel.tsx | disabled differs by color only | second cue
finding: UX-R4 | P2 | G9 | src/native/components/Carousel.tsx | off-screen slide content may be tabbable | inert
finding: UX-R5 | P2 | W2 | src/native/components/Carousel.tsx | no arrow keys on the web | add later
verdict: Ready
rechecked: yes
escalated: yes
escalation_reason: harness showed no token or cost count
```
