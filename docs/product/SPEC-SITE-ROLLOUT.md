# SPEC-SITE-ROLLOUT: the Reusables-style docs site for every component

Go (Chase, Dec 6): roll the generated site (`site/`, `scripts/site-pages.mjs`; four pages today: Button, Checkbox, Accordion, Toast) out to every component. Feedback to respect (`docs/feedback/site-feedback.md`): menu = high-level groups, one line per component; on-page rail with active marker; black and white; home page frozen (no copy changes to the intro).
Goal fit: the site is how Chase and recruiters judge the library; four pages of 65 is a demo, not a catalog. Signal: Chase opens three pages he picks and names at most one fix.
Call: reuse. The generator, `site-code-check` and the `BB_SITE_ALL` switch exist; no new dependency, no per-component prose (SITE-9 to SITE-11 still bind).
Measured (BB_SITE_ALL build of 65, 3 s, Playwright at 390 x 844): 61 render fine. Failing: AlertDialog, BottomSheet, Modal (first story is an open overlay, so the preview is empty) and KeyboardAvoidingForm (scroll width 440 vs 390).
Not now: Blocks (SettingsList, SignInForm, SignInScreen, UserMenu, VerifyCode, ChatScreen; no docs page, stay Storybook links), icon letters on web (expo-symbols stub, known UX-R1 P2, noted only), removing themes or Easy view (Track B), category grouping of the menu, npm publish or tag.
Stale after this: SITE-11 "one entry per component" now means 65 not 4; HANDOFF site lines; `docs/feedback/site-plan.md` status; `llms.txt` if titles change; README site mention if any.

## PR 1: derived page list and the render check (tests first)
- SITE-26 (auto) Page list is derived: a component is a page iff it has exactly one Native stories file and a `docs/components/<Name>.md`. Given a fixture with 3 components (one with 2 stories files, one with no docs page), then pages -> 1. Real repo -> 65. `SITE_PAGES` stays exactly the four pinned live-example pages and no longer gates the build.
- SITE-27 (auto) `scripts/site-render-check.mjs <built-site>` opens every page at 390 x 844 in light and dark, prints one line per page (`ok|FAIL <slug> <reason>`), exits 1 on any page error or console error, empty preview (0 visible px or no child), no code on the Code tab, or `scrollWidth` > 390. Given 0 pages, then exit 1 with "0 pages". Given a fixture of 4 pages (ok, console error, empty preview, 440 px wide), then 3 FAIL lines naming each reason, exit 1; one bad page does not stop the rest.
- SITE-28 (auto) Fixture tests beside `scripts/tests/site-code-check*.test.mjs`, named `site-render-check*.test.mjs`, cover SITE-27 and are red before the script exists.
- SITE-43 (auto) Phone budget: at 390 x 844 the preview is at most 1 screen (844 px) tall on every page, else the sweep prints FAIL; the Button page is at most 3 screens tall.
- SITE-29 (auto) Built site with all 65 -> 65 pages at `components/<slug>/`, no slug twice, 65 menu links resolving (0 dead).

## PR 2: the four fixes (one test each, red first)
- SITE-30 (auto) AlertDialog: Given the first story, then the preview shows exactly one trigger button and no open dialog; click it -> dialog opens; other stories unchanged.
- SITE-31 (auto) BottomSheet: same shape; trigger opens the sheet, preview non-empty before the click.
- SITE-32 (auto) Modal: same shape as SITE-30.
- SITE-33 (auto) KeyboardAvoidingForm at 390 px -> `scrollWidth` 390 (was 440); the story Frame is capped to its container, and Storybook stories keep their width.
- SITE-34 (auto) Whole sweep: site-render-check over all 65 -> 65 `ok` lines, exit 0, in light and dark.

## PR 3: menu
- SITE-35 (auto) Menu: Components lists 65 entries, flat and alphabetical, one line each; "Getting started" and "Blocks" groups stay as today. Given two names that differ only in case, then order is case-insensitive and stable.
- SITE-36 (auto) Search: typing "check" -> menu shows Checkbox only; clearing -> 65; "zzz" -> an empty-state line, not a blank menu.
- SITE-37 (auto) On-page rail keeps the active marker on all pages: given a page with 2 headings, then the rail lists 2.
- SITE-38 (auto) Home page: the intro text is byte-equal to main's (frozen); the only home change is the count/list if derived.
- SITE-39 (auto) Black and white: every chrome colour has equal R, G, B within 6 on all 65 pages (extends SITE-15).

## Release and done
Three states, each in HANDOFF as in SITE-25: merged (CI green), deployed (the `pages.yml` run for that merge succeeded), checked (live pages opened).
- SITE-40 (manual) Chase's go before the merge (merge to `main` redeploys the live site). Open PRs listed in merge order: PR 1, 2, 3. Rollback = a revert PR of the bad merge; Pages redeploys.
- SITE-41 (manual) After deploy, 5 live pages (Button, AlertDialog, Modal, KeyboardAvoidingForm, one more) open in both modes at 390 px -> 0 sideways scroll, preview visible, console clean; HANDOFF says "checked" only after this.
- SITE-42 (auto) HANDOFF.md names the three states and the exact next step (handoff-check green).

lint-ok: SL-7 no copy claims change; stale docs are listed above and updated by PR 3.

```spec
verdict: ready
bet: Chase browses the live catalog and judges it by three pages he picks; it worked when he names at most one fix and all 65 pages pass the sweep
step: M2.1 | Derived page list and render check with fixture tests | SITE-26 to SITE-29 green | 1 session
step: M2.2 | Fix AlertDialog, BottomSheet, Modal, KeyboardAvoidingForm | SITE-30 to SITE-34 green | 1 session
step: M2.3 | Menu list and search, rail, stale docs, HANDOFF | SITE-35 to SITE-39 and SITE-42 green | 1 session
step: M2.4 | Chase's go, merge, deploy, live check | SITE-40 and SITE-41 recorded | 0.5 session
criterion: SITE-26 | auto | Given 3 fixture components, one with 2 stories files and one with no docs page, then pages -> 1; real repo -> 65
criterion: SITE-27 | auto | Given 4 fixture pages with 3 faulty, then 3 FAIL lines and exit 1; given 0 pages, then exit 1 with "0 pages"
criterion: SITE-28 | auto | Given no render-check script yet, then the fixture tests -> 4 red, each for the missing script
criterion: SITE-29 | auto | Built site -> 65 pages and 0 dead menu links
criterion: SITE-43 | auto | Given a preview taller than 844 px at 390 wide, then the sweep -> FAIL; Button page -> at most 3 screens
criterion: SITE-30 | auto | AlertDialog first story, then 1 trigger and 0 open dialogs; click -> dialog opens
criterion: SITE-31 | auto | BottomSheet first story, then 1 trigger; click -> sheet opens
criterion: SITE-32 | auto | Modal first story, then 1 trigger; click -> modal opens
criterion: SITE-33 | auto | KeyboardAvoidingForm at 390 px, then scrollWidth -> 390
criterion: SITE-34 | auto | Sweep over all 65 in light and dark -> 65 "ok" lines, exit 0
criterion: SITE-35 | auto | Components menu -> 65 flat alphabetical entries
criterion: SITE-36 | auto | Search "check" -> 1 entry "Checkbox"; "zzz" -> empty-state line
criterion: SITE-37 | auto | Page with 2 headings, then rail items -> 2
criterion: SITE-38 | auto | Home intro text byte-equal to main -> 1 match
criterion: SITE-39 | auto | Chrome colours on 65 pages in both modes, then non-grey colours -> 0
criterion: SITE-40 | manual | Chase says go, then merge in order PR 1, 2, 3 -> 3 merged
criterion: SITE-41 | manual | Live pages at 390 px in both modes, then sideways scroll -> 0
criterion: SITE-42 | auto | HANDOFF lists merged, deployed, checked -> 3 states
cut: Blocks pages | no docs page; stay Storybook links
cut: Category grouping of the menu | decision to review; alphabetical flat now, grouping is a later ask
cut: Icon letters on web | known UX-R1 P2, noted only
cut: Themes and Easy view removal | Track B stays out
cut: npm publish or tag | needs Chase's go, not part of the site
risk: A new component page renders blank or wide after the sweep passed once | SITE-34
risk: Live site breaks on merge | SITE-40
risk: Menu of 65 is slow or unreadable on a phone | SITE-41
decision: Menu stays flat alphabetical under Components, search filters it; group by category later? | Keep flat now, group when Chase asks
handoff: qa-tdd | failing fixture tests for SITE-26 to SITE-33, then all suites 3x | red for the right reason, then green 3x
handoff: engineer | derive pages, write the sweep, fix four stories | SITE-26 to SITE-39 green
handoff: ux-reviewer | five pages at 390 px light and dark | no P0 or P1
lane: ui
touches: live
```
