# ux-reviewer: docs site rollout, 8 pages (2026-12-06)

Hi, I'm the ux-reviewer. I opened AlertDialog, Modal, BottomSheet, KeyboardAvoidingForm, Menu, Select, Mosaic and Tabs from `site-dist` (branch claude/site-rollout) at 390x844 and 1280x800, light and dark, viewport and full page, and clicked every overlay trigger (all except Select by role; Select by its "Choose" text). Reviewed as a recruiter on a phone with 90 seconds, a hiring manager on a laptop, and the harshest critic. Shots are in /tmp/claude-0/shots (not committed). Out of scope as told: icon letters (H, M, P, A, E, D), home copy. Not checked: 320px, real phone, 200% text. Measured by script: scrollWidth (390 and 1280 on all 8, no sideways scroll), h1 height (36px, no wrap on any, including KeyboardAvoidingForm), rect sizes of controls, overlay open and Escape close (all 4 close). Inferred by eye: contrast and spacing.

Hard rules checked: CONTRAST-1 not verifiable (contrast estimated by eye, not measured), CONTRAST-2 not verifiable (not measured), CONTRAST-3 pass (selected tab and active link also differ by weight and fill), CLEAN-1 pass (preview boxes have room; section gaps consistent), CLEAN-2 pass (2 families: sans plus mono for code), CLEAN-3 pass (greys only, black primary, red only on Delete), CLEAN-4 pass (title, description, tabs and preview share one left edge), CLEAN-5 fail (UXR-R2, UXR-R5), DARK-1 not verifiable (needs code; the page followed prefers-color-scheme in the run), DARK-2 pass (dark is a designed set: grey surfaces, white primary button), DARK-4 pass (page is near-black not #000 in chrome, text off-white; preview well is close to pure black, see UXR-R8), DARK-5 fail (UXR-R8, AlertDialog dark card barely lifts off its scrim)

## Verdict: Needs changes, 6/10 (bar is 8)
- Recruiter on a phone: pages render, no sideways scroll, overlays open from one clear button. But there is no menu or search at 390px, so the other 64 pages are reachable only by the two arrows.
- Hiring manager on a laptop: solid, one accent (black), active page marked. On Menu, Select, Tabs and Mosaic the marker is below the fold of the sidebar.
- Harshest critic: "Why does the menu pop out of the box and sit on top of the next heading? And what is `item-0`?"

## What passes (evidence)
- SITE-30 to SITE-32: AlertDialog, Modal and BottomSheet previews show exactly one black button, no open overlay; click opens it, Escape closes it (checked on all 3, both widths).
- SITE-33: KeyboardAvoidingForm scrollWidth 390 at 390px; fields, Show, Create account all inside the box.
- Dark: all 8 follow the OS setting, toggle shows the active mode, text readable.
- Title row: "KeyboardAvoidingForm" fits on one line at 390 (36px h1), no wrap.

## Findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R1 | P1 | G8, D2, T1 | all 8, 390px, top bar | The phone top bar has "Building Blocks", "chaseholroyd.com" and the light/dark toggle only. The Site nav and Search measure 0x0 (hidden) and there is no menu button, so a phone visitor cannot search or browse the 65 components. Only the 36px arrows move them. | Add a 44px "Menu" button (word plus icon) at the left of the top bar that opens the same nav and search in a full-height sheet, closes on Escape and on choosing a page. AC: at 390, a visible control with the name "Menu" opens a list of 65 links and a search field. |
| UXR-R2 | P1 | G6, V8, CLEAN-5 | Menu and Select, 390 and 1280, light and dark | Popups are not contained by the preview box. At 390 the Select list runs 60px past the bottom of the box and touches the "Installation" heading; the Menu popup does the same and, on desktop, opens above the trigger and over the Preview/Code tabs. Reads as broken. | Give the preview a min-height that fits the open popup (390: 460px for Select and Menu), or clip it inside the box and let the box scroll. Popup must end 16px above the box's bottom edge. AC: with the popup open, its bottom is at or above the preview box's bottom. |
| UXR-R3 | P1 | G9, V9 | AlertDialog, Modal (and `keep`, `destroy`, `size="full"`), 390 and 1280 | The description shows raw markdown backticks: "a safe choice (`keep`) and a destructive one (`destroy`)" and (`size="full"`). Visible on 2 of the 8 and likely more of the 65. | Strip the backticks, or render them as inline code (mono, grey tile) as the API table already does. AC: no page description contains a "`". |
| UXR-R4 | P1 | G7, V8 | all pages with an API table, 390px (seen on KeyboardAvoidingForm) | Prop names break mid-word: "childr/en", "foote/r", "scrol/l", "testI/D", one letter on the second line. A reader cannot tell what the prop is called. | Set the Prop column to `white-space: nowrap` (min-width of the longest name) and let the Description column wrap. AC: no prop cell is taller than one line at 390. |
| UXR-R5 | P2 | G8, W1 | all 8, 390px | Measured tap sizes: prev/next arrows 36x36, Docs and API Reference links 22px tall, Preview/Code tabs 25px tall. Phone bar is 44px. | Arrows 44x44; Preview and Code tabs 44px tall; Docs and API Reference links 44px tall with 8px between. |
| UXR-R6 | P2 | D6, V1 | Menu, Select, Tabs, Mosaic, 1280 | The sidebar does not scroll to the active page: on Select the active link sits at y=2032 in a 800px window, so "where am I" is invisible. Same for Menu, Tabs, Mosaic. The "On this page" rail only shows from about 1500px wide, not at 1280. | On load, scroll the active nav link into view (`scrollIntoView({block:'center'})` in the nav, not the page). Show the rail from 1100px. AC: at 1280x800 on /tabs/, the active link is inside the viewport. |
| UXR-R7 | P2 | V8, V1 | Mosaic and Tabs, both widths | Mosaic shows four stacked layouts whose tiles read "item-0, item-1" (test labels), each 80px wide in a 400px box, with no caption. Tabs shows two tab styles with the same "The inbox panel" twice and no caption. At 390 the last tab is cut ("Archiv", "Arc") with no sign it scrolls. | Show a one-line caption above each stacked story (its story name). Mosaic: use sample image tiles or at least labels like "Photo 1"; scale tiles to about 160px. Tabs: add a right-edge fade where the strip scrolls. |
| UXR-R8 | P2 | D4, DARK-5 | AlertDialog and BottomSheet, dark | In dark the card is #111 on a dimmed #000 preview: the dialog and the sheet barely separate from the scrim, with no border. Also the "Keep it" focus ring is clipped on its left and bottom by the card corner. | Raise the card to the elevated surface token (one step lighter) with a 1px border at 15% white; keep the focus ring inset by 2px. |
| UXR-R9 | P2 | V3, C2 | KeyboardAvoidingForm, 390 | The 36px arrows drop to a lone right-aligned second row under the 30px title (the title uses the whole width). Every other page puts them level with the title. At 320px the title itself will wrap (inferred, not run). | Let the title row wrap with the title first and the arrows on the same line as the page's tab row, or put the arrows below the description at all widths. |
| UXR-R10 | P2 | V3, C4 | AlertDialog, Modal, Select, BottomSheet at 390 | The preview is 450px tall to hold one 46px button (Modal 450, Select 450). The code and install are pushed to about 1000px. | Trigger-only previews: min-height 240px; overlay stories keep the taller box only for popups (see UXR-R2). |

## Cut list
- Drop the "chaseholroyd.com" link from the phone top bar when the Menu button is added: it buys the 44px the button needs. Recommend: move it into the menu sheet.
- Fold the three stacked Tabs and Mosaic stories behind one caption each (UXR-R7) rather than adding more text.
- Nothing else to cut: the page is already quiet (one accent, greys, no icon circles).

## Evidence
- Shots, before the fix (no after yet, so every fix is "claimed", not "verified"): /tmp/claude-0/shots/keyboardavoidingform-m-light.png, kaf-sections.png (UXR-R4), ov-select-m-light.png, ov-menu-m-light.png (UXR-R2), ov-modal-m-light.png (UXR-R3), s2.png (UXR-R8), mosaic-m-light.png, tabs-m-dark.png (UXR-R7).
- Measured: scrollWidth, h1 height, control rects, nav 0x0 at 390, sidebar active y=2032 at 1280x800, rail 0 wide at 1280 and 180 wide at 1600. Inferred: contrast, 320px, the colors in UXR-R8.

## Acceptance criteria
- AC-UXR-R1: Given 390px, then a control named "Menu" is visible, 44px or taller, and opens 65 links plus search. (auto)
- AC-UXR-R2: Given Select or Menu open at 390 and 1280, then the popup's bottom is at or above the preview box's bottom. (auto)
- AC-UXR-R3: Given any page, then the description text contains no "`". (auto)
- AC-UXR-R4: Given 390px, then every API-table prop cell is one line. (auto)
- AC-UXR-R5: Given 390px, then arrows, Preview/Code and Docs/API links are 44px or larger. (auto)
- AC-UXR-R6: Given /tabs/ at 1280x800, then the active nav link is inside the viewport. (auto)
- AC-UXR-R7: Given Mosaic and Tabs, then each stacked story has a caption. (auto)

## For Chase
- No P0. Four P1s; the first (no menu on a phone) matters most for recruiters. Please confirm the phone menu was not left off on purpose.
- Needs a real phone: UXR-R1 menu sheet, and whether Select and Menu popups feel right with a thumb.
- No run log block written: this review had no flows file; findings are below.

```findings
verdict: Needs changes
score: 6/10
UXR-R1 | P1 | G8+D2+T1 | all 8 pages, 390px top bar | Site nav and search are hidden at phone width with no menu button, so 64 other pages are reachable only by 36px arrows | Add a 44px labelled Menu button that opens the nav and search in a sheet
UXR-R2 | P1 | G6+V8+CLEAN-5 | Menu and Select, both widths | Popup list spills past the preview box and overlaps the Installation heading (390) or the tabs (1280) | Make the preview tall enough for the open popup, bottom of popup at or above the box bottom
UXR-R3 | P1 | G9+V9 | AlertDialog and Modal descriptions | Raw backticks show in the description text (keep, destroy, size="full") | Strip them or render as inline code
UXR-R4 | P1 | G7+V8 | API tables at 390px | Prop names break mid-word (childr/en, foote/r, scrol/l, testI/D) | Prop column nowrap, description column wraps
UXR-R5 | P2 | G8+W1 | all 8 pages, 390px | Arrows 36px, Docs and API links 22px, Preview and Code tabs 25px tall | Raise all to 44px
UXR-R6 | P2 | D6+V1 | Menu, Select, Tabs, Mosaic at 1280x800 | Active sidebar link sits at y=2032, out of view; the On this page rail shows only from about 1500px | Scroll the active link into view on load; show the rail from 1100px
UXR-R7 | P2 | V8+V1 | Mosaic and Tabs | Mosaic shows item-0 test labels in 80px tiles, stacked stories have no captions, last tab is cut off at 390 | Add story captions, real sample tiles about 160px, a fade where tabs scroll
UXR-R8 | P2 | D4+DARK-5 | AlertDialog and BottomSheet, dark | Card barely separates from the scrim, Keep it focus ring clipped by the card corner | Use the elevated surface plus a 1px border, inset the ring 2px
UXR-R9 | P2 | V3+C2 | KeyboardAvoidingForm at 390 | Arrows drop to a lone second row under a full-width title | Keep arrows on one line with the tab row at all widths
UXR-R10 | P2 | V3+C4 | AlertDialog, Modal, Select, BottomSheet at 390 | 450px preview holds one 46px button, pushing code to about 1000px | Trigger-only previews min-height 240px
```

## Round 2 (2026-12-06, same build after the engineer's fixes)

Hi, ux-reviewer again. I re-shot AlertDialog, Menu, Select, Banner and KeyboardAvoidingForm at 390x844 and 1280x800 (light and dark for the open overlays), opened the phone Menu sheet and navigated through it, and swept all 65 component pages at 390 with a script (API table width, backticks). Shots: /tmp/claude-0/shots2 (not committed). Build served under `/building-blocks/` from a copy of `site-dist` (rebuilt with `npm run build-site`). Not checked: 320px, a real phone, 200% text. Measured: Menu button 61x44, no control under 44px on the 5 phone pages, scrollWidth 390 and 1280, 65 pages' API tables. Inferred by eye: dark contrast.

### Round 1 fixes
| ID | Status | Evidence |
|---|---|---|
| UXR-R1 | Partly fixed, two new defects (UXR-R11, UXR-R12) | A 61x44 "Menu" button is at the left of the phone bar; it opens a full-height sheet with 65 page links, Escape closes it and focus returns to Menu, choosing "Select" went to /components/select/ with the sheet closed and the page at the top. But the open sheet has the button label "Close menu" printed over "Building Blocks", and the search field cannot be seen. |
| UXR-R2 | Verified | Select and Menu popups at 390 and 1280, light and dark: the popup sits inside the preview box with room above and below (menu-m, select-m, select-d, menu-d-dark shots). |
| UXR-R3 | Verified | AlertDialog description now shows `keep` and `destroy` as grey inline code; no backticks in any description at 390. The 4 pages my script flagged (AppTabBar, Slider, StickySectionList, Tabs) only have template literals inside code samples, which is correct. |
| UXR-R4 | Fixed, but it caused UXR-R13 | Prop names are one line on KeyboardAvoidingForm and Banner (shots). |
| UXR-R5 | Verified | Phone: arrows 44x44, Docs and API Reference 44px, Preview and Code 44px, Menu 44px; my sweep found no control under 44px on the 5 pages. (Desktop keeps 22 to 32px; fine on a laptop.) |

### New findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R11 | P1 (regression from UXR-R1) | G3, V7, V10 | phone Menu sheet open, 390, light and dark | The top-bar button turns into "Close menu" but is only 61px wide, so the words run over "Building Blocks": "Close menuBuilding Blocks" reads as one smudge. It looks broken on the first thing a recruiter taps. | Keep the label "Menu" and change only the icon (or `aria-expanded`), or label it "Close" (5 letters fits 61px). AC: with the sheet open, no two text boxes in the top bar overlap. |
| UXR-R12 | P1 (regression from UXR-R1) | G4, V7, T1 | phone Menu sheet, 390 | The sheet has a search input (placeholder "Search", 313x23, label "Search the menu") with no border, fill or icon, so on screen there is only blank space under the bar. Typing works (the list filters), but nobody can see where to type. The desktop field has a border and icon. | Give it the desktop treatment: 44px tall, 1px border, search icon, and the visible placeholder "Search components". AC: at 390 with the sheet open, the search field is 44px or taller, has a visible border and a visible placeholder. |
| UXR-R13 | P1 (regression from UXR-R4) | G8, V8 | API tables at 390, 20 of 65 pages (Select is worst: 1113px table in a 356px box) | With prop names set to nowrap, the Prop column takes the width and the Description column is pushed off the right edge of the box. On Select the descriptions are not on screen at all, so the table looks like rows of empty space (rows up to 320px tall) and nothing hints that it scrolls. | Keep the nowrap on short names only: let the Prop cell wrap at commas and spaces (`white-space: normal`, `overflow-wrap: normal`, `word-break: keep-all`), or stack on phones (name above description, no table). Descriptions must be visible at 390. AC: at 390, on all 65 pages, the API table is no wider than its box and every description cell is 120px or wider. |

### Still open (P2s)
- UXR-R5 desktop part: not asked, leave.
- UXR-R6 (active sidebar link out of view at 1280x800): not re-checked this round; the Menu and Select desktop shots still show the list starting at "Accordion" with the active page far down. Worth fixing before ship: it is one `scrollIntoView` line and every hiring manager on a laptop lands on a component page.
- UXR-R7 (Mosaic and Tabs labels, captions): not in scope this round; open. Fix before ship if time, otherwise not blocking.
- UXR-R8 (dark dialog separation, clipped focus ring): still open. AlertDialog dark at 390 shows the card slightly lighter than the scrim now and "Keep it" still has its ring cut at the left and bottom. Not blocking.
- UXR-R9 (KeyboardAvoidingForm arrows on a second row at 390): still open, visible in the shot. Not blocking.
- UXR-R10 (tall preview boxes): partly changed (AlertDialog preview is about 440px for one button). Not blocking.

### Verdict, Round 2: Needs changes, 7/10 (bar is 8)
- Recruiter on a phone: can now find and use the menu, which was the main gap. The open sheet looks broken (overlap, invisible search), and the API table can hide its text.
- Hiring manager on a laptop: unchanged and good; popups contained.
- Harshest critic: "Why does the button say Close menu on top of the logo, and where do I type?"
- Ready after UXR-R11, R12 and R13 are fixed and re-shot; then 8/10. Of the P2s, only UXR-R6 is worth doing before ship.

Hard rules checked: CONTRAST-1 not verifiable (contrast estimated by eye, not measured), CONTRAST-2 not verifiable (not measured), CONTRAST-3 pass (selected tab and active link also differ by weight and fill), CLEAN-1 pass (previews have room, popups inside the box), CLEAN-2 pass (2 families: sans plus mono for code), CLEAN-3 pass (greys only, black primary, red only on Delete), CLEAN-4 pass (title, description, tabs and preview share one left edge), CLEAN-5 fail (UXR-R11, UXR-R13), DARK-1 not verifiable (needs code; the page followed prefers-color-scheme in the run), DARK-2 pass (dark is a designed set: grey surfaces, white primary button), DARK-4 pass (page is near-black not #000, text off-white), DARK-5 fail (UXR-R8, dialog card still only slightly lifted off its scrim)

```findings
verdict: Needs changes
score: 7/10
UXR-R11 | P1 | G3+V7+V10 | phone Menu sheet open, 390 | The top-bar button reads "Close menu" in 61px and runs over "Building Blocks" | Keep "Menu" or use "Close"; no overlapping text in the top bar
UXR-R12 | P1 | G4+V7+T1 | phone Menu sheet, 390 | The search input has no border, fill or icon, so it is invisible (blank space under the bar) | 44px field, 1px border, search icon, visible placeholder "Search components"
UXR-R13 | P1 | G8+V8 | API tables at 390, 20 of 65 pages, worst on Select | nowrap prop column pushes the Description column off the box, so descriptions are not on screen (table 1113px in a 356px box) | Wrap prop names at spaces and commas or stack name over description on phones; every table fits its box at 390
```

## Round 3 (2026-12-06, build copied from `site-dist` at 04:27 UTC)

Hi, ux-reviewer again. I checked R11, R12, R13 and R6 on a frozen copy of `site-dist` (served under `/building-blocks/`), at 390x844 (open sheet in light and dark) and 1280x800, with scripts and shots in /tmp/claude-0/shots3 (not committed). Measured: top-bar text boxes, search field and what is on top of it (`elementFromPoint`), API tables on all 65 component pages at 390 (table width vs box, narrowest description cell, scrollWidth), active sidebar link position on 5 pages at 1280. Not checked: 320px, real phone, 200% text, R7 to R10 (no change asked).

### Round 2 fixes
| ID | Status | Evidence |
|---|---|---|
| UXR-R11 | Verified | Sheet open: button reads "Close" (aria-label "Close menu", aria-expanded true), text box x 25 to 63, brand starts at x 73, no overlap, light and dark (sheet-m-light.png, sheet-m-dark.png). |
| UXR-R12 | NOT fixed (field exists but cannot be seen) | The field is now right: label box 358x44 at y 56, 1px border, search icon. But in the open sheet it is covered by the menu list. `elementFromPoint(200,78)` on Select returns `A.item` and on Accordion `NAV.side`, not the field; shots show "Loading" or "Building Blocks" where the field should be, light and dark. Cause in `site/site.css`: `.search` is z-index 5 but lives inside `.top` (z-index 2), and `.menu-open .side` is z-index 4, so the whole header stack sits under the list. A recruiter sees the same blank strip as in Round 2, and the placeholder says "Search", not "Search components". |
| UXR-R13 | Verified | Select, Combobox, Field, Checkbox and Banner: each row is name (with "(required)") over a full-width 356px description, no gaps (api-select.png, api-banner.png). Script on all 65 pages at 390: no table wider than its box, no page wider than 390, narrowest description cell 356px. |
| UXR-R6 | Verified, with a nit | At 1280x800 the active link is inside the sidebar on Menu, Select, Tabs and Mosaic (y 768 to 800; before it was around 2032). It sits flush on the bottom edge with nothing under it (d-select.png). AlertDialog is mid-list at y 496. Centre it instead of aligning to the end. |

### New findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R12 | P1 (still open) | G4+V7+T1 | phone Menu sheet, 390 | Search field is hidden behind the nav list (stacking order). | `.menu-open .top { z-index: 5 }` (or move `.search` out of `.top`), keep the sheet list starting below it. Set the placeholder to "Search components". AC: with the sheet open at 390, `elementFromPoint` at the field's centre returns the input, and a shot shows a bordered field. |
| UXR-R14 | P2 | V10+G8 | phone top bar, 390, every page | The menu icon next to "Menu" and "Close" renders 7x18px (squeezed flat by flex shrink), so it reads as a stray mark. | `flex: none` and a 20x20 icon with 8px gap. |
| UXR-R15 | P2 | V4 | 1280, active sidebar link | Active link sits flush on the sidebar's bottom edge on 4 of 5 pages. | `scrollIntoView({ block: "center" })` on load. |

### Still open (unchanged, not re-checked)
UXR-R7, R8, R9, R10 (all P2).

### Verdict, Round 3: Needs changes, 7/10 (bar is 8)
Does not clear the bar. One P1 remains: UXR-R12, the search field in the phone sheet is still invisible (it is there, but hidden under the list). No P0. R11, R13 and R6 are closed and nothing else new broke at P1. After R12 is fixed and re-shot, I expect 8/10; R14 and R15 are small polish.
- Recruiter on a phone: Menu opens and closes cleanly, API tables now read well; the blank strip where search should be is the one thing left.
- Hiring manager on a laptop: active page is now visible in the sidebar; good.
- Harshest critic: "Nice tables. Where's the search box you promised me?"

Hard rules checked: CONTRAST-1 not verifiable (contrast estimated by eye, not measured), CONTRAST-2 not verifiable (not measured), CONTRAST-3 pass (selected tab and active link also differ by weight and fill), CLEAN-1 pass (API rows have even padding, preview boxes have room), CLEAN-2 pass (2 families: sans plus mono for code), CLEAN-3 pass (greys only, black primary, red only on Delete), CLEAN-4 pass (title, description, tabs and tables share one left edge), CLEAN-5 fail (UXR-R12, a control that exists but is covered), DARK-1 not verifiable (needs code; the sheet followed the emulated colour scheme), DARK-2 pass (dark sheet is a designed set: near-black page, grey active row), DARK-4 pass (page is near-black not #000, text off-white), DARK-5 fail (UXR-R8, not re-checked this round, still open)

```findings
verdict: Needs changes
score: 7/10
UXR-R12 | P1 | G4+V7+T1 | phone Menu sheet, 390 | Search field is 44px and bordered but sits under the nav list (z-index 5 inside header z-index 2, list z-index 4), so it is invisible | Raise the header above the list while the sheet is open and use the placeholder "Search components"
UXR-R14 | P2 | V10+G8 | phone top bar, 390 | The menu icon renders 7x18px and looks like a stray mark | flex none, 20x20 icon, 8px gap
UXR-R15 | P2 | V4 | 1280 sidebar | Active link sits flush on the bottom edge of the sidebar on 4 of 5 pages | scrollIntoView block center on load
```

## Round 4 (2026-12-06, build copied from `site-dist` to /tmp/claude-0/ux4-dist)

Hi, ux-reviewer again. I checked R12, R14 and R11 on a frozen copy of `site-dist` served under `/building-blocks/`, at 390x844 in light and dark, with Playwright scripts and shots in /tmp/claude-0/shots4 (not committed). Measured: input box and `elementFromPoint` at its centre, top-bar button and icon boxes, filter result after typing "tab", tap on a result, page width on 5 pages. Not checked: 320px, a real phone keyboard (confirm on device: the field is fixed at top 56px so the keyboard should not cover it), 200% text, R7 to R10.

### Round 3 fixes
| ID | Status | Evidence |
|---|---|---|
| UXR-R12 | Verified | Sheet open on Select: field box 307x42 at y 57 inside a 1px bordered 358x44 wrapper, search icon, placeholder "Search components"; `elementFromPoint` at its centre returns the INPUT (light and dark). Typing "tab" leaves AppTabBar and Tabs under Components (typed-dark.png). Tapping AppTabBar (44px row) goes to `/components/apptabbar/`, the sheet closes and the page shows the h1 "AppTabBar" (after-dark.png). Escape also closes the sheet. |
| UXR-R14 | Verified | Menu icon is 20x20 at x 14, y 14 in Menu and Close states, 8px from the label (sheet-light.png). |
| UXR-R11 | Still fine | "Close" box x 8 to 82, brand starts after it, no overlap, light and dark. |
| UXR-R15 | Not fixed, now moot on phones | Not re-shot at 1280 (not asked). |

### Engineer's trade-off: sheet no longer scrolls the active link into view on phones
Accepted. On Select the active link is 2,834px down the flat list, so before this the sheet opened mid-list under the search field. Now it opens at the top with the field in view and the person types or scrolls; for a recruiter on a phone that is the clearer start, and the page title already says where they are. Cost: someone who wants the neighbour of the current page scrolls from the top. Not worth a finding.

### Regressions
None at P1. Home, Menu, AlertDialog and Tabs at 390: page width 390, no console errors, light and dark.

### New findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R16 | P2 | G8+V4 | phone top bar, 390, every page | The Light/Dark toggle ends at x 394 (Dark button 350 to 394), so its pill is cut off at the right edge and has no 16px gutter (visible in every shot). | Let the brand link shrink or hide "chaseholroyd.com" under 400px so the toggle ends at x 374 or less. |
| UXR-R17 | P2 | G6 | phone Menu sheet, search with no match | Typing "zzzq" leaves three bare headings (Getting started, Blocks, Components) and nothing says there are no results (nomatch-light.png). Headings of empty groups also show for "tab". | Hide a heading with no items and show "No components match "zzzq"" under the field. |

### Verdict, Round 4: Ready, 8/10 (bar is 8)
Clears the bar. No P0 and no P1 remain. The phone sheet works for real: the field is visible above the list, typing filters, and tapping a result navigates and closes the sheet. Open P2s: R16, R17, R15, R7, R8, R9, R10.
- Recruiter on a phone: opens the menu, sees the search field, finds a component in two taps. Only a typo gives a blank list.
- Hiring manager on a laptop: unchanged from Round 3.
- Harshest critic: "Fine, the search works now. Why is the dark-mode button hanging off the edge?"

Hard rules checked: CONTRAST-1 not verifiable (contrast estimated by eye, not measured), CONTRAST-2 not verifiable (not measured), CONTRAST-3 pass (active link also differs by weight and fill), CLEAN-1 pass (sheet rows 44px apart, field has room above the list), CLEAN-2 pass (2 families: sans plus mono for code), CLEAN-3 pass (greys only, black primary, red only on Delete), CLEAN-4 pass (field, headings and links share a 16 to 24px left edge in the sheet), CLEAN-5 pass (the search field is now the topmost element and works; only R16 is a nit), DARK-1 not verifiable (needs code; the page followed the emulated colour scheme), DARK-2 pass (dark sheet is a designed set: near-black page, bordered field), DARK-4 pass (page is near-black not #000, text off-white), DARK-5 fail (UXR-R8, dialog card separation not re-checked, still open and P2)

```findings
verdict: Ready
score: 8/10
UXR-R16 | P2 | G8+V4 | phone top bar, 390 | The Light/Dark toggle ends at x 394 so its pill is cut off at the right edge with no gutter | Shrink or hide the "chaseholroyd.com" link under 400px so the toggle ends at x 374 or less
UXR-R17 | P2 | G6 | phone Menu sheet, no-match search | A query with no match leaves bare group headings and no "no results" message | Hide empty group headings and show "No components match" with the query under the field
```
