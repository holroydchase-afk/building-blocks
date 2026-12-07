# SPEC-FRONT-DOOR-FINISH: finish out the swarm front door

Page: `site/public/front-door/index.html` (live under the docs site, tests `tests/site-front-door.test.ts`, FD-1..FD-12). Source of findings: the Dec 6 handoff (UXFD3-R1..R9) and the Dec 6 AI-vs-human review. Nothing below is built yet.
Goal fit: a visitor sees the real size of the library (about 70 parts, not 16) and can read every card on a phone. Serves the hard rule that accessibility is the contract (text 4.5:1 or better) and "honest copy".
Direction: two real front doors, the 3D swarm and the vending machine (scope change from Chase, Dec 7), and the visitor chooses. The swarm stays the main direction (Chase, Dec 6). Card style B (opaque cards, liquid glass only on the header and the chat dock) is the working assumption; Chase has not tapped the pick yet. If he picks A or C, only FDF-3 colour values and FDF-9 change.
Call: reuse the page and its test file (the machine is a second view in the same file, so FD-2 no-network, FD-9 CSP and FD-5 words cover both); build no new page, no network, no new dependency. Generate data at build time, not at run time.
Not doing: changing the brand green (open question for Chase), the AI-vs-human rubric as a studio rule (needs Chase's go), the vending-machine idea, the home site.
Stop rule: no product words in the page or the spec (hearth, family, photo, grandparent, pantry; FD-5 enforces).

Rollback: revert the merge commit and let Pages redeploy; the old page returns with its FD-1..FD-12 tests.
lint-ok: SL-7 the only copy claims are the count and the hero line, checked by FDF-10 and FDF-7 against the generated list.
lint-ok: SL-6 static public page with no sign-in, accounts or owner-only behavior.

## Requirements, each with "done means"

- FDF-1 Cards come from the real list. A script (`tools` or `scripts`, build-time) derives part names from the `src/native/index.ts` exports and checks each has a story or a component source; it writes the list into the page. Done means: the page lists every such part once (about 70); the 16 hand-drawn previews are kept; every other part gets a name-only card (name, one-line description, no fake preview); a part removed from the exports fails the test. (auto)
- FDF-2 Searchable "Show all" drawer. Done means: a button labelled "Show all" opens a drawer with every part; a text box filters by name (case-insensitive, "but" finds Button, "zzz" shows "No parts match"); the box has a label; Escape closes it and returns focus to the button; tapping a part closes the drawer and focuses that card; works in List view and with reduced motion. (auto for filter and Escape, manual for focus)
- FDF-3 Legibility (UXFD3-R2). Done means: card description colour `#DDE8E1` or lighter and at least 4.5:1 against the card fill; no far-card opacity fade that lowers any text below 4.5:1 (far cards shrink or darken the card, never the text); canvas text is at least 30 px at 512 px card width; no category label on cards; preview strokes at least 3:1. A test computes the contrast from the colour constants and the fade code. (auto)
- FDF-4 UXFD3-R1 List view overlap. Done means: with List view on, `#back`, `#use` and `#focusbar` are hidden (display none) and the list has at least 56px top padding; at 390x844 no list item sits under the header or hero. (auto for CSS, manual for screenshot)
- FDF-5 UXFD3-R3 focus back button. Done means: the back button no longer covers the part description (description starts below it, no overlap of bounding boxes at 390x844 and 1280x800); the text "4 of 4" is gone. (auto for the text, screenshot for overlap)
- FDF-6 UXFD3-R4 dock. Done means: a served reply of 400 characters is fully visible (the reply area scrolls or grows, and its last line is not clipped at 390x844); suggestion chips sit in one horizontally scrolling row, not wrapped; every chip stays at least 44 px tall (UXFD-R2 still holds). (auto for CSS, screenshot for clip)
- FDF-7 UXFD3-R5 phone first screen. Done means: the hero line reads exactly "Accessible React Native parts. Ask for one." with the subtitle kept; at 390x844 it is visible without scrolling and not hidden behind cards. (auto for text, screenshot for position)
- FDF-8 P2 items. R6 overlapping part names: at rest no two card titles overlap. R7 laptop: hero keeps a 16 px gutter and the swarm uses at least 80% of the stage width at 1280x800. R8 one Use button only (no duplicate in focus bar and tray). R9 the "Served for you" label is removed or reworded plainly. Done means: each has its own assertion or a named screenshot. (mixed)
- FDF-9 Style B. Done means: cards are opaque (no backdrop-filter, no rgba fill below 0.95 alpha); `backdrop-filter` remains only on the header and the dock; the pink and blue background glow blobs are removed. (auto)
- FDF-10 Honest copy. Done means: the page does not contain "Sixteen" or "16 of"; the hero, the canvas aria-label and the About text state the count from the generated list (the same number as FDF-1), say previews are drawn for some parts and name-only for the rest, and keep "Sample assistant: keyword matches, not AI." (auto)
- FDF-11 Phone check. Done means: a Playwright script saves screenshots at 390x844 (swarm, focused card, List view, Show all drawer, dock with a long reply) and the engineer and ux-reviewer both read them; the same four views at 1280x800. Screenshots stay out of the repo unless small. (manual plus a script that exits non-zero on a console error)

- FDF-12 One shared list. Both doors read the same generated data (FDF-1): name, one-line description, group, import line, has-preview flag. Done means: the machine has no hand-typed part array (the mock's 16-item `P` and `KW` arrays go); one generated constant feeds the swarm, the machine, the drawer, List view and the reply lookup; a test adds a fake part to the list and finds it in all five places. Keyword replies map to names from that list only. (auto)
- FDF-13 The chooser. Done means: a labelled switch in the header ("3D swarm" and "Vending machine", real buttons with `aria-pressed`, 44 px targets, visible text not icon-only) changes the door without reload; the choice is saved in `localStorage` under one key and read on load; storage that throws (private mode) falls back to the default without an error. First-visit default is the swarm only when WebGL works and `prefers-reduced-motion` is not set; otherwise the machine (accessible door) is the default, and List view stays available in both. A saved choice wins over the default except that no-WebGL never opens the swarm. Switching keeps the focused part and the chat dock text. No network and no cookies. (auto for storage and default logic with a stubbed `matchMedia` and WebGL probe, manual for focus carry-over)
- FDF-14 Machine at the same legibility. Done means: slot name at least 16 px and description at least 14 px, the mock's 10 and 11 px slot text is gone; slot text and result text are at least 4.5:1 on their fills (computed from the colour constants like FDF-3); description colour `#DDE8E1` or lighter where on dark; no coordinate codes such as "A1" as the only label (the mock's code stays decorative, `aria-hidden`); the shelf shows the 16 previewed parts, and the same "Show all" drawer (FDF-2) reaches the rest, so the mock's placeholder text for "all parts" is replaced by the real drawer. (auto)
- FDF-15 Machine targets and keyboard. Done means: every slot, the Vend button, the chooser and "Show all" are real `<button>`s at least 44 by 44 px (the mock's 36 px "Show all" button grows) with a visible focus ring at 3:1; Tab reaches slots in reading order, Enter or Space vends, Escape closes the drawer, and arrow keys move between slots (grid, wraps off); while vending, `aria-live` announces "Moving", "Got <name>" and "Delivered", and a second vend is ignored, not queued; the result panel (name, description, import line with a Copy button as in FD-6) takes focus after delivery. Given reduced motion, then the claw does not animate (instant move, under 100 ms) and the result still appears. (auto for roles, sizes and keys, manual for focus)
- FDF-16 Machine on a phone. Done means: at 390x844 the machine, tray and result panel need no horizontal scroll, the result panel sits below the tray and is in view after a vend (scrollIntoView, not clipped), and a part name of 18 characters does not overflow its slot (wraps, no ellipsis that hides the name). Playwright screenshots cover this (FDF-11 gets the machine views). (auto for scrollWidth, screenshot)
- FDF-17 Chooser tests. Done means: new tests in `tests/site-front-door.test.ts` (or a sibling file) cover FDF-12 to FDF-16 plus: FD-3 still holds for each door (reduced motion and no-WebGL show the machine or List view), FD-7 labelled buttons across both doors, FD-5 no product words in the machine copy, and "Generic archetype only: no brand, logo or trade dress" stays in the machine's footer note. Playwright runs the chooser at 390x844 and 1280x800 with and without `reducedMotion`. (auto)

## Existing tests to change on purpose (not weaken)

- FD-4 "exactly 16 listed": becomes "every listed name is a real export, no duplicates, count equals the generated list", and a second case requires the 16 previewed names to be a subset of it.
- FD-11 UXFD-R4 card title at least 60 px and description at least 26 px: update to the new sizes (description at least 30 px, FDF-3); the title floor stays 60 or rises.
- FD-11 UXFD-R5 swarm offset, UXFD-R8 (Clear button in tray, `#log` max-height 48px): rewrite only if the dock change in FDF-6 moves them; say why in the PR.
- FD-10 UXFD-R1 (React Native in hero and header) and UXFD-R7 (keyword-matching caption): keep; FDF-7 and FDF-10 must pass them unchanged.
- FD-3, FD-5, FD-6, FD-7, FD-9, FD-12: keep as they are, but FD-3 and FD-7 are extended to the machine (FDF-17). FD-3's "List view fallback" stays a separate third path.

## Order and hand-offs

1. qa-tdd writes red tests for FDF-1, 3, 4, 5, 6, 7, 9, 10, 12 to 17 and the FD-4 rewrite (1.5 sessions).
2. engineer builds FDF-1, 2, 3, 9, 10, 12 (generator, drawer, cards), then FDF-4..8 (2 sessions), then FDF-13 to FDF-16 (machine door and chooser, 1.5 sessions).
3. qa-tdd runs all suites 3x; ux-reviewer and privacy-security run (no skipping); positioning checks the hero and About copy.
4. Merged is not deployed: a merge changes the live page, so it waits for Chase's go with open PRs listed in merge order; HANDOFF.md says when the republish is owed and records the live check.

```spec
verdict: ready
bet: A recruiter on a phone sees the real size of the library and can read every card; it worked when 390x844 screenshots show no clipped text and the page lists every export once
step: M1.1 | Red tests for generated list, legibility, list view, dock, copy | tests fail for the right reason | 1 session
step: M1.2 | Generator, name-only cards, Show all drawer, style B, honest copy | FDF-1 FDF-2 FDF-3 FDF-9 FDF-10 green | 1 session
step: M1.3 | Phone fixes R1 R3 R4 R5 and P2 R6 to R9 | FDF-4 to FDF-8 green, screenshots read | 1 session
step: M1.4 | Machine door, chooser, shared list wiring | FDF-12 to FDF-16 green, screenshots read | 1.5 sessions
step: M1.5 | All suites 3x, ux-reviewer, privacy-security, positioning, then Chase's go to merge | no P0 or P1 open | 0.5 session
criterion: FDF-1 | auto | Given the exports in src/native/index.ts, then the page lists each part once and a removed export fails the test (about 70 entries, one entry per export)
criterion: FDF-2 | auto | Given the drawer is open, when "but" is typed, then Button is listed and "zzz" shows "No parts match"
criterion: FDF-3 | auto | Given the card colours and fade code, then description contrast is at least 4.5:1, description colour is "#DDE8E1" or lighter and canvas text is at least 30 px
criterion: FDF-4 | auto | Given List view is on, then #back, #use and #focusbar are display none and top padding is at least 56 px
criterion: FDF-5 | manual | Given a focused card at 390x844 -> the back button does not overlap the description and "4 of 4" is absent
criterion: FDF-6 | manual | Given a 400 character reply at 390x844 -> the last line is visible and chips scroll in one row
criterion: FDF-7 | auto | Given the page text, then the hero reads "Accessible React Native parts. Ask for one."
criterion: FDF-8 | manual | Given 1280x800 and 390x844 screenshots -> no card titles overlap, one Use button, no "Served for you"
criterion: FDF-9 | auto | Given the page CSS, then backdrop-filter appears only on header and dock and no card fill has alpha below 0.95
criterion: FDF-10 | auto | Given the page, then "Sixteen" is absent and the stated count equals the generated list length
criterion: FDF-12 | auto | Given a fake part added to the generated list, then it appears in the swarm, the machine, the drawer, List view and the reply lookup (5 of 5)
criterion: FDF-13 | auto | Given no saved choice and prefers-reduced-motion set, then the machine opens; given a saved choice of "swarm" and no WebGL, then the machine opens and a throwing localStorage gives no error
criterion: FDF-14 | auto | Given the machine styles, then slot text is at least 16 px, description at least 14 px and every text and fill pair is at least 4.5:1
criterion: FDF-15 | auto | Given the machine, then every control is a button of at least 44 px, Enter on a slot vends it and a second vend during motion is ignored
criterion: FDF-16 | manual | Given 390x844 -> the machine has no horizontal scroll and the result panel is in view after a vend
criterion: FDF-17 | auto | Given reduced motion and no WebGL runs, then each door passes FD-3 and FD-7 and the machine copy has 0 product words
criterion: FDF-11 | manual | Given the Playwright run -> screenshots of five views at 390x844 exist and the console has 0 errors
cut: Brand colour change | open question for Chase, not part of this finish
cut: Rubric as studio rule | needs Chase's go and a study citation first
cut: Hand-drawn previews for all parts | name-only cards are honest and cheaper
risk: The two doors drift apart or show different parts | FDF-12
risk: Chooser traps a no-WebGL or reduced-motion visitor in the swarm | FDF-13
risk: Generated list drifts from exports | FDF-1
risk: Old FD-4 and FD-11 assertions block the build | M1.1
risk: Phone text still clipped despite passing CSS checks | FDF-11
decision: Card style pick (A, B or C) | B, opaque cards with glass only on header and dock
decision: Default door for visitors with motion and WebGL | swarm, with the machine one tap away
decision: Keep emerald brand colour | keep for now, decide after this finish
handoff: qa-tdd | failing tests for FDF-1, 3, 4, 7, 9, 10 and the FD-4 rewrite | red for the right reason
handoff: engineer | build M1.2 and M1.3 | FDF tests green 3x
handoff: ux-reviewer | review screenshots from FDF-11 for both doors and the chooser | no P0 or P1
handoff: privacy-security | check no network, no product words, CSP kept | no P0 or P1
handoff: positioning | hero and About copy | claims match FDF-10
lane: ui
touches: live
```
