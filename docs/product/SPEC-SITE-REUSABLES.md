# SPEC-SITE-REUSABLES: four component pages that match React Native Reusables

Go (Chase, Dec 3, 11:39 PM ET): run it overnight, pixel-perfect to React Native Reusables (and Untitled UI), black and white, one site-wide light/dark switch, no themes or Easy view on the site. Authority: `docs/feedback/site-plan.md` plan v4, "Tonight" list. Feedback: `docs/feedback/site-feedback.md` F1 to F16, B1, B2.
Goal fit: Chase rates the site 5/10 and components 4/10 (Dec 3); this lifts the four pages he will judge next to Reusables. Signal: Chase says "ship it" or names one fix per page, from side-by-side shots.
Call: reuse Storybook first; a new docs framework only if the measured spike (SITE-7) says it is closer, with the architect's sign-off. No new runtime dependency in `src/`.
Stop point: four pages (Button, Checkbox, Accordion, Toast) deployed, night log ends "four pages deployed, awaiting Chase". Not tonight: rollout to ~70 components, removing themes or Easy view from the library, the fruit-palettes move, the CLAUDE.md accessibility rule rewrite, Platform picker and QR (F14), dependabot PRs.
Hard rules that bind: public repo (reference screenshots stay outside it), no product words in `src/` or stories, no network or telemetry, tokens stay pure data, merge with a merge commit, no npm publish or tag.

Order change from plan v4 (staff-pm): Track B slots (PR 5) move ahead of the three pages (PR 6), because a black and white preview needs the `palette` slot; the plan had them after. Each PR lands its failing test first.

Pixel targets are approximate, measured on Chase's Reusables shots at about 1886 x 858 CSS px, light mode; tolerance +-8 px unless stated. Measure with the browser's computed box, not the screenshot.

## PR 1: Track A, toolbar and stories (library unchanged)
- SITE-1 (auto) `.storybook/preview.tsx` `globalTypes` has exactly one key, `mode`, with items "Light" and "Dark". Given the current file (theme, mode, easy, contrast, os), then the test fails with 4 extra keys. I chose to drop contrast and platform from the toolbar too: Reusables shows only the mode switch; the phone's Increase Contrast stays in the library.
- SITE-2 (auto) In built `storybook-static/index.json`, entries whose name matches `/easy ?view/i` -> 0. Given one EasyView story left, then it fails naming that story id.
- SITE-3 (auto) Library untouched in PR 1: `THEME_NAMES.length` -> 10, `@holroyd/building-blocks/easy-view` still resolves, and `git diff main -- src/native/tokens.ts src/native/theme.ts src/native/ThemeProvider.tsx` is empty.

## PR 2: checks first
- SITE-4 (auto) Docs-page-renders-code check: for each docs entry of Button, Checkbox, Accordion, Toast in the built site, the rendered page has at least 1 code block whose text is non-empty and contains `<`. Given a fixture docs page with no code, then the check exits 1 naming the page. Given an empty `index.json`, then it exits 1 with "0 docs pages", never passes quietly.
- SITE-5 (auto) Side-by-side script `scripts/site-shots.mjs <page> <ref.png> <out-dir>` writes one PNG, ours left and the reference right, ours captured at the reference's width and height. Given 4 pages and one missing reference, then 3 PNGs are written and it exits 1 naming the missing file (one bad item does not stop the rest).
- SITE-6 (auto) Reference shots never enter the repo: the script refuses an `<out-dir>` inside the repo (exit 1), and `scripts/check-private.mjs` fails on any committed `ref-*.png`.

## PR 3: architect spike on Button (base for every page)
- SITE-7 (manual, architect) A decision record in `docs/eng/` compares (a) Storybook with a custom docs page and sidebar and (b) a separate static docs site that renders our stories, with a SITE-5 side-by-side of Button for each and the measured gap on SITE-11 to SITE-13 numbers. Picks the closer base; (b) needs a one-line dependency reason. Default if (b) does not render Button within 1 session: pick (a) and record why.
- SITE-8 (auto) The chosen build serves under `/building-blocks/`: built `index.html` exists and every asset URL in it starts with `/building-blocks/` or is relative. Given an absolute `/assets/` URL, then it fails.

## PR 4: shared generated page template
- SITE-9 (auto) The generated Button page has h2 headings in this order -> "Preview", "Installation", "Usage", "API Reference". Given a component with 0 documented props, then no "API Reference" heading (3 headings).
- SITE-10 (auto) Installation shows the one shared install line from `docs/GETTING-STARTED.md` (string-equal); Usage code equals the first story's source (string-equal). No hand-written prose per component.
- SITE-11 (auto) Menu: built index shows top groups "Getting started", "Blocks", "Components" in that order, one entry per component, 0 visible child entries named Light, Dark or Easy View.
- SITE-12 (auto) Layout at 1886 x 858, approximate: left menu 255 px wide; page title 30 px font, weight 600 or more; content column about 796 px wide; preview box at least 450 px tall, 1 px border, radius 8 px; preview content centred with at least 32 px on every side; top bar 48 px tall.
- SITE-13 (auto) Contents rail: headings Preview, Installation, Usage on the right starting about 1620 px from the left, with a 1 px vertical line. Scrolling "Usage" to the top -> active item text "Usage"; scrolling back to top -> "Preview". Given a page with 2 headings, then the rail lists 2.
- SITE-14 (auto) One switch: choosing Dark sets the mode on the docs root and every preview on the page at once; page background computed colour -> `rgb(0, 0, 0)` within 12 per channel, title text near white. Light -> page near white.
- SITE-15 (auto) Black and white: on all four pages in both modes, every chrome colour has equal R, G, B within 6 (greys only); `#0B7A4B` appears 0 times. Stale and updated in this PR: `tests/storybookTheme.test.ts` SB-1..SB-4 (emerald) and the HANDOFF "Storybook chrome themed" line.

## PR 5: Track B, additive slots (moved ahead of the pages)
- SITE-16 (auto) `ThemeProvider` with no `palette` and no `preset` gives today's tokens: the seed and semantic goldens are byte-equal, the 40-set contrast matrix still runs 40 sets.
- SITE-17 (auto) `palette` slot: given a black and white palette, then `useTheme().c.bg` -> `#000000` in dark and `#FFFFFF` in light, and text on page reaches 4.5:1 in all 4 sets (light, dark, normal, high contrast). Given a partial palette, then it falls back to the default, like an invalid preset.
- SITE-18 (auto) `preset` slot: no preset -> `minTarget` 44; `EASY_VIEW_PRESET` -> 48. The deprecated `easyView` shim and every existing export still resolve; 0 exports removed (export list diff against main is additions only).

## PR 6: Checkbox, Accordion, Toast, Button live examples; B1
- SITE-19 (auto) Each of the four previews holds one live example with at most one trigger. Button: one example, click calls its handler once.
- SITE-20 (auto) Checkbox: click the box -> `aria-checked` goes "false" to "true"; click again -> "false".
- SITE-21 (auto) Accordion: three items, first open; click the second -> second expanded, first collapsed; click it twice -> collapsed.
- SITE-22 (auto) B2 Toast: one trigger "Show toast". Click 3 times -> 3 toasts announced; dismiss the first, click again -> a new toast shows. Given the old story with several triggers, then the second trigger's click shows nothing (red for the right reason).
- SITE-23 (auto) B1 VerifyCode: with a pinned fake clock and `resendSeconds` 30, the x and width of the text before and after the number are identical (0 px shift) at 30, 10, 9 and 0 s. Given proportional digits, then the 10 to 9 step shifts and the test fails.

## PR 7: Hearth intake
- SITE-24 (manual) `docs/feedback/hearth-intake-site-split.md` holds the issue text: what will change later (`THEME_NAMES`, `paletteFor`, `./easy-view`), that nothing changes for Hearth until it bumps its pin, that no tag is cut tonight, and that tonight added only slots. No product words leak into `src/`. Chief of staff files it on Hearth with the `intake` label.

## Release and done
Three states, each recorded in HANDOFF: merged (PR merged, CI green), deployed (Pages run for that merge succeeded), checked (live page opened).
- SITE-25 (manual) After the last deploy, the four live pages at `/building-blocks/` open in both modes; at 390 px wide there is no sideways scroll. HANDOFF says "deployed" only after the Pages run, "checked" only after this.
- Rollback: a revert PR of the bad merge; Pages redeploys from main.
- Stale after this: HANDOFF status block and the Storybook lines, `docs/feedback/site-plan.md` status line, `docs/feedback/site-feedback.md` statuses (F2, F5, F9 to F13, F16, B1, B2 to `go` or `done`), README screenshots if any, `docs/GETTING-STARTED.md` mentions of the toolbar, `llms.txt` if a page title changes.

lint-ok: SL-7 no claim changes; README and GETTING-STARTED appear only in the stale list, and SITE-10 ties the install line to GETTING-STARTED string-equal.

```spec
verdict: ready
bet: Chase judges four pages side by side with Reusables in the morning; it worked when he says ship it or names at most one fix per page
step: M1.1 | Track A toolbar and stories | SITE-1 to SITE-3 green | 0.5 session
step: M1.2 | Docs code check and side-by-side script | SITE-4 to SITE-6 green | 1 session
step: M1.3 | Architect spike on Button, pick a base | SITE-7 recorded, SITE-8 green | 1 session
step: M1.4 | Generated page template, menu, rail, mode switch | SITE-9 to SITE-15 green | 1.5 session
step: M1.5 | Track B palette and preset slots, additive | SITE-16 to SITE-18 green | 1 session
step: M1.6 | Four live examples, B1 and B2 | SITE-19 to SITE-23 green | 1 session
step: M1.7 | Hearth intake text, deploy and live check | SITE-24 filed, SITE-25 checked | 0.5 session
criterion: SITE-1 | auto | Given the current preview file, then globalTypes keys -> 1 ("mode")
criterion: SITE-2 | auto | Built index entries named Easy View -> 0
criterion: SITE-3 | auto | THEME_NAMES length -> 10 and core theme files unchanged
criterion: SITE-4 | auto | Given a docs page with no code, then the check exits 1
criterion: SITE-5 | auto | Given 4 pages and one missing reference, then 3 images written and exit 1
criterion: SITE-6 | auto | Given an output folder inside the repo, then the script exits 1
criterion: SITE-7 | manual | Given (b) not rendering Button after 1 session, then the record picks "a"
criterion: SITE-8 | auto | Given an absolute "/assets/" URL in the built page, then the check fails
criterion: SITE-9 | auto | Button page headings -> "Preview", "Installation", "Usage", "API Reference"
criterion: SITE-10 | auto | Usage code equals the first story source, string-equal -> 1 match
criterion: SITE-11 | auto | Menu groups -> 3 and child entries named Light or Dark -> 0
criterion: SITE-12 | auto | At 1886 wide, menu width -> 255 px within 8 and title -> 30 px
criterion: SITE-13 | auto | Scroll Usage to top, then the active rail item -> "Usage"
criterion: SITE-14 | auto | Choose Dark, then page background -> "rgb(0, 0, 0)" within 12
criterion: SITE-15 | auto | Emerald accent count on the four pages -> 0
criterion: SITE-16 | auto | No palette or preset, then goldens byte-equal and matrix sets -> 40
criterion: SITE-17 | auto | Black and white palette in dark, then page colour -> "#000000"
criterion: SITE-18 | auto | No preset -> minTarget 44; Easy view preset -> 48; exports removed -> 0
criterion: SITE-19 | auto | Each preview, then triggers per example -> at most 1
criterion: SITE-20 | auto | Click the checkbox, then aria-checked -> "true"
criterion: SITE-21 | auto | Click the second item, then expanded items -> 1
criterion: SITE-22 | auto | Click the toast trigger 3 times, then toasts shown -> 3
criterion: SITE-23 | auto | Pinned clock from 10 to 9 seconds, then text shift -> 0 px
criterion: SITE-24 | manual | Intake text names THEME_NAMES, paletteFor and "./easy-view" -> filed with label "intake"
criterion: SITE-25 | manual | Live pages at 390 px wide, then sideways scroll -> 0
cut: Rollout to all 70 components | waits for Chase's eye on four pages
cut: Removing themes and Easy view from the library | Track B is additive tonight
cut: Fruit-palettes move and CLAUDE.md rule rewrite | after the pages are approved
cut: Platform picker and phone QR | F14 deferred in plan v4
cut: Promo card and sales bars | F15, not wanted
risk: Spike on two bases eats the night | M1.3
risk: Hearth breaks on a later bump | SITE-18
risk: Pixel match judged by eye only | SITE-12
handoff: architect | spike on Button, pick the base | SITE-7 recorded
handoff: qa-tdd | failing tests per PR, then all suites 3x | each PR red then green 3x
handoff: engineer | build each PR after its tests are red | its SITE criteria green
handoff: ux-reviewer | four pages beside the Reusables shots | no P0 or P1
lane: ui
touches: live
```
