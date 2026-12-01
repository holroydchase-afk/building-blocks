# ux-reviewer: Select and Menu (batch P3), 2026-12-01

Hi, I'm the ux-reviewer. I looked at the Select and Menu stories (Light, Dark), their open states on phone, web and tablet widths, and the code that draws them. Reviewed as the least tech-savvy user (can they open it, pick, get out) and as the harshest critic ("Is that the browser's default dropdown?"). Easy view is out of scope.

Hard rules checked: CONTRAST-1 pass, CONTRAST-2 pass, CONTRAST-3 pass, DARK-1 pass, DARK-4 pass, DARK-5 pass, CLEAN-1 pass, CLEAN-2 pass, CLEAN-3 pass, CLEAN-4 pass, CLEAN-5 pass

## What passes
- Label, role, state: trigger is a button (combobox on the web), named "Label, choice, collapsed or expanded", with expanded state; Menu trigger has the hint "menu". Rows are radio-like (Select) or buttons and menu items (Menu), each with its word.
- Target: every trigger, row and Close is at least `theme.minTarget` (44), measured in all 40 theme, mode and high-contrast combinations.
- Scaling text: nothing sets `allowFontScaling={false}`; the chosen word wraps (UX-R2).
- Colour is never the only signal: the chosen row has a check mark and bold words; a danger item has its word; a disabled row is marked disabled and stays readable.
- Reduce motion: the anchored panel has no animation; the sheet is BottomSheet's own, which fades under Reduce Motion.
- Dark: the panel sits on the surface colour, which is lighter than the page in every dark theme, with a hairline edge; no shadow in dark (CONTRAST and DARK rules above, checked per theme by test).

## Findings
- UX-R1 | P1 | Select, Menu | On the web the keyboard-active row showed only a faint hover layer, so a keyboard user could not see where focus was (WCAG 2.4.7). Fix: the active row draws a 2 pt focus ring (`extras.focusRing`, `FOCUS.width`), every row reserves the same clear border so nothing shifts. Fixed test-first (`[qa:red UX-R1]`, `[qa:fix UX-R1]`).
- UX-R2 | P1 | Select | The current choice was cut to one line, so at 200 percent text a long choice was clipped (WCAG 1.4.4). Fix: it wraps. Fixed test-first.
- UX-R3 | P1 | Select, Menu | The anchored panel used the raised surface; danger text on it was 4.3:1 in avocado dark and dragon-fruit dark, and high contrast (needs 4.5:1). Fix: the panel uses the surface colour, where CG-11.5 already holds in all themes. Fixed test-first.
- UX-R4 | P2 | stories | Light and Dark show only the closed trigger; the open list and sheet need a Storybook play function to appear in a screenshot. Recorded, not fixed (the spec asks for Light and Dark only).
- UX-R5 | P2 | Menu | The standard trigger is accent words with no outline, so it reads like a link; fine for a toolbar, weak as a stand-alone control. Use a custom trigger (a Button) where it must look like a button. Recorded.
- UX-R6 | P2 | Select | The search field autofocuses only on the web and tablets; on phones focus stays on the sheet so the keyboard does not cover the list on open. Recorded as a choice, check on a real phone (D1).

Harshest critic, one line: "Finally a dropdown that isn't the browser's grey box." Cut list: none needed; each view has one job.

Needs a person with a phone: VoiceOver and TalkBack reading of the trigger name and the radio rows, and the real focus ring in a desktop browser.
