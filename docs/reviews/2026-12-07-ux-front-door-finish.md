# UX review: swarm front door finish (Dec 7)

Reviewer: ux-reviewer (showcase mode). Page: `site/public/front-door/index.html` (uncommitted build). Against `docs/product/SPEC-FRONT-DOOR-FINISH.md` and the Dec 6 handoff (UXFD3-R1..R9).
Method: served the folder, Chromium (swiftshader), my own settled shots (7 s after load) at 390x844 and 1280x800: swarm, focused card, Show all drawer, List view, served dock after "I need a sign-in form". Contrast computed from the colour constants in the page. No console errors, no horizontal scroll at either size, no control under 44 px (measured). `ux-rules.mjs` was not run (page is one file with a canvas; the checks above were done by hand with Playwright). Shots: scratchpad `ux/*.png`.

## Verdict: not ready. Two P1s, then it is a strong "fire" candidate.

The Dec 6 P1s are fixed and verified (list overlap, back button, 4 of 4 gone, readable text, hero line, honest count). The swarm now reads as a real library. What blocks it: the chooser offers a door that does not exist yet, and card names still collide at rest.

Scores. Visual craft 7/10 (was 6): one accent, opaque cards, blobs gone, one h1-sized element, honest copy, real previews. Not 8 because 48 of 64 cards are the same dashed placeholder and names collide. "Reads as human-made" about 6/10 (was 4). The 10-check rubric text is not in the repo, so I scored the tells the Dec 6 review listed, 0-2 each: emerald plus glow 1 (one soft green radial remains), glass on every element 2 (only header and dock), pink/blue blobs 2, pills everywhere 0 (header, chips, tray all pills), type pairing 0 (Inter plus mono only), hero copy 2, real content 2, honest labels 2, fallbacks 2, "one thing only this product has" 1 (the swarm that serves real parts; the sameness of name-only cards dilutes it). Total 14/20 (was 10/20). Caveat: it measures default-ness, not authorship.

## Chase's question: clutter or fire?

Fire, with one fix. At 390 and 1280 the swarm reads as a library you can fly through: dark opaque cards, one green accent, the 16 drawn previews (Button, Choice, Notice, Bottom sheet) glow as landmarks among quieter name cards. 64 cards do not read as clutter because they sit in a loose shell with depth, not a grid. What turns it from fire to noise: (a) cards overlap so names are cut (UXFD4-R2), (b) three quarters of the cards share one dashed "No preview drawn" box (UXFD4-R3), (c) on a laptop the shell drifts right and clips (UXFD4-R4).

## Measured

| Item | Value | Verdict |
|---|---|---|
| Card description #DDE8E1 on card fill #141815 | 14.3:1 | pass (needs 4.5) |
| Card title #eef2ef on #141815 | 15.9:1 | pass |
| Card stroke #8d9a92 on #141815 | 6.1:1 | pass (needs 3) |
| Muted text #a9b3ac on page, dock and disabled button | 9.1, 8.0, 7.7:1 | pass |
| White on emerald #0B7A4B (Ask, Use) | 5.4:1 | pass |
| Tap targets, both sizes | all 44 px or more | pass |
| Horizontal scroll | 0 | pass |
| List view top padding, first card clear of header | 56 px; first card 245 vs header bottom 166 | R1 fixed |
| Focus view back button vs description | back 176-220, name 230-256, desc 260-277 | R3 fixed, no overlap |
| Card text as rendered at rest, 390 wide (cards about 50-75 css px wide of a 512 px canvas) | title about 6-8 px, description about 3-4 px | see R2 |
| Focused card at 390 (card about 151 px wide) | title about 18 px, description about 9 px | ok, heading above repeats it |

## Spec check

FDF-3 contrast passes; far cards shrink, text is not faded. FDF-4 passes. FDF-5 passes. FDF-6: dock chips sit on one scrolling row, a 3-line reply shows (400-char reply not tested by me). FDF-7: hero reads exactly "Accessible React Native parts. Ask for one." and is clear of the cards at 390. FDF-8: R6 fails (below), R7 fails (below), R8 passes (one Use button), R9 passes. FDF-9 passes (opaque cards, glass only on header and dock). FDF-10: count "64" in hero and canvas label, "No preview drawn" is honest. FDF-2: "zzz" shows "No parts match", Escape and filtering work. FDF-13 chooser: machine button disabled, so only half built.

## Findings

### UXFD4-R1 (P1) The chooser sells a door that is not there
Rule: showcase review "nothing reads as unfinished", D6, G6. Evidence: header at both sizes shows a dashed, disabled "Vending machine" button with the loose words "Coming soon" beside it (`#vm-why`; `machine.html` does not exist, `MACHINE_READY` is false). Chase's ask this session was "give the user a choice"; today the choice is one option and a promise. A recruiter sees an unfinished control on the first screen of the main page.
Fix: either build `machine.html` (FDF-12..16, the spec's M1.4) before this ships, or until then hide the whole chooser (`.seg`, `#vm-why`, `#sw-why`) and show it only when `MACHINE_READY`. Do not ship a disabled button with "Coming soon". When both exist, keep the two-button switch (it is clear: filled green = current, text labels, 44 px) and put the status word inside the button's accessible name, not as a floating span.
Test: with `MACHINE_READY=false`, `#door-machine` is absent or `hidden`, and the page contains no "Coming soon".

### UXFD4-R2 (P1) Overlapping cards cut names at rest (UXFD3-R6 not fixed; FDF-8 requires none)
Rule: FDF-8 R6, V8, G13. Evidence at 390 (2x crop of the swarm): "asswordField" (P hidden), "onButton" (I hidden), "mptyState", "lect", "Chip" clipped at the left edge, "Accordion" clipped at the right edge; at 1280 "Button" and "Accordion" are cut by the viewport edge and several back cards show only an edge. Persona (a recruiter hunting for a part by name on a phone) cannot read the name of about a third of the visible cards, and names of rear cards render at 6-8 px.
Fix: (1) at rest, when two card quads overlap, sort by depth and fade only the card body, never the title, or push the rear card down a layer by a few px of Z and shrink it further so its title is not the thing covered; simplest: reduce shell `radius` jitter `(.9+((k*37)%10)/50)` to a fixed radius and spread by Fibonacci so neighbours differ by more than a card width. (2) Clamp the shell so no card centre sits within one card half-width of the stage edge (stops "Accordion" cut). (3) Treat the rear half of the shell as texture: do not render titles on cards behind the focal plane; the Show all drawer and List view are the readable path, and say so in the hero line (it does).
Test: at rest, project each card's title rect; no two titles of cards with z in the front half intersect; no front-half card extends past the stage edge.

### UXFD4-R3 (P2) 48 of 64 cards are the same dashed box
Rule: V9 (template tell), V10 signature. Evidence: swarm and focus view: "No preview drawn for this part yet" repeated on 75% of cards; in List view on 1280 the name-only cards (AddCard, AddTile, FAB, Link, Menu) are tall empty rectangles next to drawn previews. It is honest (spec cut: "name-only cards are honest and cheaper") but it makes the swarm look half-built.
Fix: replace the dashed placeholder with a generated plate that is still not a fake preview: the part name in large type (about 64 px on the 512 canvas) on a tinted group colour (Actions, Inputs, Feedback, Layout, Display, Navigation each get one of 4 neutral-green tints) and the group label small underneath; drop the words "No preview drawn" from the card, and say once in the About text and Show all header that "16 parts have drawn previews, the rest are name-only". This also lifts at-rest legibility, since the name becomes the biggest thing on the card. Chase's call if he prefers the placeholder text; it is the honest default.

### UXFD4-R4 (P2) Laptop swarm is off-centre and misses the 80% width rule (UXFD3-R7)
Rule: FDF-8 R7, V1. Evidence at 1280x800, three shots 5 s apart: the shell spans about x 330 to 1280 and clips on the right, leaving about 330 px empty on the left (below the hero) and a card cut at the right edge in 2 of 3 shots. Cards centred to the stage but offset by hero shift; extent about 70-75%, not 80%.
Fix: centre the shell on the stage (remove the leftward bias in `homes()` or `spreadX` offset) and let it use `spreadX` up to 2.6 so extent is at least 80% of 1280 with at least 40 px margin each side. Add a Playwright assertion on projected min and max card x.

### UXFD4-R5 (P2) The same title and description are shown twice
Rule: G12. Evidence: focused card at 390 shows "Slider / Pick a number..." as a heading and again inside the card; List view cards with previews (Button, IconButton, MenuRow) show name and description inside the picture, then again under it.
Fix: List view: for previewed parts show the picture and one text block only (crop the baked title and description off the preview image, or hide the text under it). Focus view: keep the heading (it is the readable one) and let the card be the picture.

### UXFD4-R6 (P2) Served dock: first line clipped, and the dock owns 40% of a phone
Rule: V8, G10. Evidence 390x844 after a sign-in ask: the log's first line reads "Iry one of the asks below" (top half of the letters cut) and the dock (tray with 4 chips, Copy import, Clear, reply, input, caption, About) starts at y about 487 of 844, so the cards get under half the screen. At rest the dock takes about 26%.
Fix: the tray chips are the picked parts; collapse them to one scroll row like the suggestion chips and put "Copy import" and "Clear" on the same row; start the log scrolled to the newest answer with 4 px top padding so no line is clipped; once an answer exists, drop the "Try one of the asks below" line.

### UXFD4-R7 (P2) Show all list order is not alphabetical
Rule: V8, D6. Evidence: the drawer lists "Badge" before "BackButton", "Choice" before "DateStamp" then "EmptyState" (ok) but "Row" after "Mosaic"/"Notice" skip many letters only because the first screen shows 22 of 64. The Badge/BackButton swap shows the sort is by file name, not by display name.
Fix: sort the generated list by `localeCompare` on the shown name (case-insensitive), and add a test.

### UXFD4-R8 (P3) Small polish
(a) "Docs" sits as a pill peer of the chooser and filters; make it a plain link at the right end so the header has two groups: where am I (chooser) and tools (List view, Show all). (b) Mono names in the "Picked" tray are fine (code names), but "Picked:" at 12 px muted is the smallest text on the page that carries meaning; raise it to 13 px. (c) One soft emerald radial remains in the page background; keep it, it is the single atmosphere, but do not add more glow if the vending machine reuses the page. (d) The chooser has no keyboard help for arrows, fine for two buttons.

## Things that are right and should not be touched
- One accent, used for current state and the two primary actions.
- Opaque cards at 14:1 for description, with the glass limited to the two bars.
- The hero is one clear sentence, with the honest "64 parts" and "keyword matches, not AI" caption kept.
- Show all: labelled search, empty state, Escape returns focus.
- The 16 drawn previews. They are the signature; protect them and do not fake the rest.

## Not tested by me (confirm on a real phone)
Touch drag versus page scroll in the swarm, keyboard height covering the dock input (D1), a 400-character reply (FDF-6), reduced-motion and no-WebGL paths, light mode (the page is dark only).

## Fix order
1. UXFD4-R1 (hide the chooser or build the machine), 2. UXFD4-R2 (collisions and edge clamp), then R4, R3, R6, R5, R7, R8.
