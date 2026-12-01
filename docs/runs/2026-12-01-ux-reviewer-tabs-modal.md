# ux-reviewer, 2026-12-01: Tabs and Modal (batch P4)

Hi, I'm the UX reviewer. I looked at the Tabs and Modal stories (Light and Dark), their code and their accessibility props, as the least tech-savvy user (finds the tab and the Close button on the first try, with large text) and as the harshest critic ("Did your nephew make this?").

Verdict: Ready after two fixes, both P1, both fixed test-first in this PR. The harshest critic's line on the first version: "Why does my dark screen go milky when a window opens?" (Modal backdrop) and "I tabbed to the strip and can't tell where I am." (Tabs focus).

What I checked: roles and names (tablist, tab with selected, tabpanel named by its tab, dialog named by its title, one Close), the active tab marked by weight plus underline or fill (never colour alone), targets at least 44 pt with no fixed height, text that scales (no allowFontScaling off, no one-line cut), Escape and back close, visible Close always present, Reduce Motion (no fade), contrast of active and inactive words and of ink on the modal surface in all 40 theme sets (proven by tests), dark mode surface (raised overlay colour, not a shadow).

Hard rules checked: CONTRAST-1 pass (tests: tab words and modal title and body at 4.5:1 in 40 sets), CONTRAST-2 pass (focus ring uses the theme's focus-ring colour, 3:1 proven by the foundation tests), CONTRAST-3 pass (active tab: weight plus underline or fill; badge is a number), DARK-4 pass (dark modal uses the raised overlay surface, ink is off-white; the veil is the theme scrim, not pure black or white), DARK-6 pass (accents come from the theme's dark palette)

## Changes
| ID | Priority | What | Status |
|---|---|---|---|
| UX-R1 | P1 | Tabs drew no focus indicator on the web, so a keyboard user could not see which tab had focus (rule 8, G5). Fix: a 2 pt inset outline in the theme focus-ring colour on the focused tab, web only. | Fixed, test first (tabs.test.tsx UX-R1) |
| UX-R2 | P1 | The Modal backdrop used the ink colour at 40 percent, which in dark mode is a light wash over a dark screen (D4, DARK-4). Fix: use the theme scrim (a dark veil in every mode), as BottomSheet does. The spec's wording said ink; this is a decision to review. | Fixed, test first (modal.test.tsx UX-R2) |
| UX-R3 | P2 | A strip that overflows gives no hint that it scrolls (the indicator is hidden). Consider an edge fade once Tabs is used with more than five tabs. | Open |
| UX-R4 | P2 | Tabs have no hover state on the web (V7). Add `extras.hoverFill` on hover when a second consumer wants it. | Open |
| UX-R5 | P2 | The Modal title is a level 2 heading; inside a dialog it is the top heading, so level 1 may read better to some screen readers. Needs a real screen reader check. | Open |
| UX-R6 | P2 | On the web the dialog container takes programmatic focus and the browser may draw its own outline around the whole card. Turn it off with the kit's noWebOutline once seen in a browser. | Open |

For Chase: (1) UX-R2 changes the spec's "dims in c.ink" to the theme scrim; say if you want ink back. (2) The focus trap, focus return and VoiceOver or TalkBack focus need one check on a real browser and phone; I could not verify them here.

```findings
UX-R1 | P1 | G5+CONTRAST-2 | Tabs (web) | no visible focus on a focused tab | 2 pt inset outline in theme focus-ring colour, web only (fixed)
UX-R2 | P1 | V6+DARK-4 | Modal backdrop | ink at 40 percent is a light wash in dark mode | use the theme scrim (fixed)
UX-R3 | P2 | V7 | Tabs overflow | no hint that the strip scrolls | edge fade when used with many tabs
UX-R4 | P2 | V7 | Tabs (web) | no hover state | extras.hoverFill on hover
UX-R5 | P2 | G9 | Modal title | level 2 heading inside a dialog | check with a screen reader, maybe level 1
UX-R6 | P2 | V7 | Modal (web) | container may show the browser outline when focused | noWebOutline on the dialog
```
