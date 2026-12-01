# Building Blocks v1, dev units: reviewer score (cycle building-blocks-1, step 2, redone on the fixed capture)

Build: origin/main 8b242d8. Evidence: `/tmp/claude-0/cycle/v1/<Unit>/{shots,props.md,docs.md}`. I viewed phone-320 and phone-390, light and dark, for every dev unit that has a folder (34), as one montage per unit. Laptop-1280 shots were not opened (pixel-count only, content matches the phone layout). Contrast is judged by eye, not measured. Held-out units: I did not open their shots or docs. The earlier record was written against blank shots and is replaced; UX-R1 and UX-R2 are superseded by the capture fix, UX-R3 and UX-R4 are kept as issued.

Agent guard: `node scripts/agent-guard.mjs kill ux-reviewer` was blocked by the permission system, so it is recorded as not run (`tool: agent-guard | not run | kill ux-reviewer denied`).

## Verdict: Needs changes (mean of unit scores 6.7, reported as 7/10; three P1s)
- Least tech-savvy user: icons that show a letter (H, M, S, R) instead of a picture, and "Close" or "OK" buttons that look like plain text in light mode, would each make the first tap a guess.
- Harshest critic: "Did the buttons forget their paint? And why is the tab bar spelling H, M, P?"
- Seven dev units (AddTile, AvatarTile, DateStamp, MenuLine, chat, create-app, tokens-themes) still have no output folder; not scored.

## Score table (observed evidence only; inferred findings never counted)
| Unit | Score | Verdict | Why (finding) |
|---|---|---|---|
| Accordion | 7 | Needs changes | body text 2 px left of header text (UX-R12) |
| AppTabBar | 5 | Needs changes | letters as icons (UX-R5) |
| Avatar | 8 | Ready | none |
| BackButton | 8 | Ready | none |
| Badge | 8 | Ready | none |
| Banner | 5 | Needs changes | action buttons lose their shape (UX-R6) |
| BottomSheet | 6 | Needs changes | letters as icons (UX-R5) |
| Button | 7 | Needs changes | dark Delete turns pastel pink (UX-R14) |
| Card | 8 | Ready | none |
| Choice | 4 | Needs changes | letter "R" as radio mark, switch thumb vanishes in dark (UX-R5, UX-R7) |
| DatePicker | 8 | Ready | none |
| Divider | 6 | Needs changes | rows touch the rule (UX-R12) |
| ErrorState | 8 | Ready | none |
| FAB | 7 | Needs changes | story says bottom edge, button sits mid-screen (UX-R13) |
| IconButton | 8 | Ready | none |
| ImageTile | 5 | Needs changes | clipped "image" text on every tile (UX-R9) |
| ImageViewer | 6 | Needs changes | only the opener is shown (UX-R13) |
| Link | 8 | Ready | none |
| ListRow | 6 | Needs changes | letter "C" as icon (UX-R5) |
| Loading | 6 | Needs changes | spinner arc faint (UX-R10) |
| Menu | 5 | Needs changes | closed state only, letter "M" icon (UX-R5, UX-R13) |
| MenuRow | 6 | Needs changes | letters as icons (UX-R5) |
| Modal | 7 | Needs changes | heavy white ring around the dialog (UX-R11) |
| Notice | 6 | Needs changes | OK button loses its shape (UX-R6) |
| Progress | 8 | Ready | none |
| Rating | 6 | Needs changes | 10 dots wrap, one orphan (UX-R8) |
| Row | 7 | Needs changes | nothing visible to judge beyond three words |
| Screen | 8 | Ready | none |
| SearchField | 6 | Needs changes | letter "S" as icon (UX-R5) |
| Slider | 8 | Ready | none |
| Spinner | 6 | Needs changes | faint track and no gap between samples (UX-R10, UX-R12) |
| Stepper | 8 | Ready | none |
| Toast | 5 | Needs changes | only trigger buttons shown, toast never seen (UX-R13) |
| Txt | 8 | Ready | none |

Not scored: AddTile, AvatarTile, DateStamp, MenuLine, chat, create-app, tokens-themes (no folder).

## Findings
- UX-R1: superseded by the capture fix (shots now render, light and dark differ). Not a finding any more.
- UX-R2: superseded by the capture fix for the 34 units that now have shots. The seven units above still lack a folder; they are tracked in the cycle card, not rescored here.
- UX-R3 inferred, kept as issued: docs say 48 pt for Button, BackButton, BottomSheet, ErrorState, ImageTile, ListRow, Notice, SearchField while the rubric baseline is 44 (`theme.minTarget`).
- UX-R4 inferred, kept as issued: props.md just says "see docs.md" for 17 units while others list typed props.
- UX-R5 observed (AppTabBar, SearchField, Choice, MenuRow, ListRow, BottomSheet, Menu, phone-320 and phone-390, both modes): icons draw as a single letter, such as H, M, P under the tab bar, S in the search field, R as the radio mark, C, L, H in the rows, A in the sheet. If this is the real render, a person sees wrong icons. If it is the web capture missing an icon font, the stories still ship misleading proof. The icon-only back chevron, plus and close do render.
- UX-R6 observed (Banner, Notice, phone-320 and 390, light): action buttons (Close, OK, Manage storage, Try again) take a tint almost the same as the card, so in light they read as plain text; in dark, "Manage storage" and "Try again" get a black pill while "Close" gets none. Banner actions also start about 19 px right of the message text.
- UX-R7 observed (Choice switch, dark, 320 and 390): the thumb is near-black on a near-black page, so the "On" switch reads as a half-filled bar; thumb against track is under 3:1.
- UX-R8 observed (Rating "Out of ten", 320 and 390): 10 dots wrap onto a second row (7 + 3 at 320, 9 + 1 at 390). Dots are about 28 px apart as drawn.
- UX-R9 observed (ImageTile, all shots): each tile shows the word "image" at its top-left, cut at the left edge, in the same colour in light and dark.
- UX-R10 observed (Loading, Spinner, dark and light): the spinner arc is a thin mid-grey and the track almost matches the page, under 3:1 for a graphic; in the Spinner story the light track is pale pink.
- UX-R11 observed (Modal, BottomSheet scrim): the dialog has a bright 2 px white outline in both modes on top of its own border; the light scrim is a flat mid-grey and the dark scrim is near pure black (DARK-4 is about surfaces, this is the dimmer).
- UX-R12 observed (Divider, Accordion, Spinner): Divider rows "Above" and "Between" sit on the rule with no gap; Accordion body text starts about 2 px left of the header text; Spinner's "Loading messages" touches the "Saving" row.
- UX-R13 observed (Toast, ImageViewer, Menu, FAB): the stories show only the opener (buttons) so the toast, viewer and menu are never seen; the FAB story says it "floats at the bottom edge" yet it sits mid-screen at 700 px.
- UX-R14 observed (Button, dark): the destructive Delete turns a pale pink with dark text, while light stays solid red with white text; in dark it looks like a different, softer action than Save.
- UX-R15 inferred (never above P2): Rating dots, Slider thumbs and Stepper dots look about 26-32 px; the 44 pt hit area may still be met by padding. Confirm with a measurement.

## Top 10 across units, by what a person hits first
1. UX-R5 P1 letters instead of icons in seven units (tab bar, search, rows, sheet, radios).
2. UX-R6 P1 Banner and Notice buttons look like plain text in light mode.
3. UX-R7 P1 Choice switch thumb vanishes in dark.
4. UX-R14 P2 Button: dark Delete looks softer than Save.
5. UX-R8 P2 Rating wraps and leaves an orphan dot.
6. UX-R9 P2 ImageTile shows clipped "image" text.
7. UX-R11 P2 Modal ring and scrims.
8. UX-R10 P2 faint spinners.
9. UX-R13 P2 overlay stories show no overlay.
10. UX-R12 P2 spacing and alignment nits in Divider, Accordion, Spinner.

Hard rules checked: CLEAN-1 fail (UX-R12), CLEAN-2 pass (one sans family in every shot), CLEAN-3 pass (one terracotta accent in light, salmon in dark, warm neutrals, green and red only for status), CLEAN-4 fail (UX-R6, UX-R12), CLEAN-5 fail (UX-R6, UX-R14), DARK-1 not verifiable (needs code or system setting), DARK-2 pass (dark surfaces are tinted greys, not inverted white), DARK-4 pass (page dark grey about #131210, text off-white; scrim near black noted in UX-R11), DARK-5 pass (cards sit a step lighter than the page with no shadow), DARK-6 pass (accent lightens to salmon on dark), DARK-7 not verifiable (no Increase Contrast capture), DARK-8 not verifiable (no theme switch in these shots), CONTRAST-1 pass (by eye, not measured), CONTRAST-2 fail (UX-R7, UX-R10), CONTRAST-3 pass (stepper and rating show state by shape and text, not colour alone)

```findings
verdict: Needs changes
score: 7/10
UX-R5 | P1 | V9 | AppTabBar, SearchField, Choice, MenuRow, ListRow, BottomSheet, Menu, 320/390 both modes | Icons draw as one letter (H, M, P, S, R, C, L, A) instead of a picture; may be a missing icon font in capture but the stories ship it | Load the icon set in the capture and add a story check that fails when an icon renders as text
UX-R6 | P1 | V7+CLEAN-5 | Banner, Notice, 320/390 light | Action buttons (Close, OK, Manage storage, Try again) have almost no fill in light, a black pill on some and none on others in dark, and Banner actions sit 19 px right of the text | One quiet-button style with a visible fill or outline at 3:1 against the card, same in both modes, aligned to the message text
UX-R7 | P1 | CONTRAST-2 | Choice switch, dark, 320/390 | Thumb is near-black on a near-black page, so the On switch looks half-filled | Light thumb (off-white) in dark, 3:1 against the track
UX-R8 | P2 | V8 | Rating Out of ten, 320/390 | 10 dots wrap onto a second row and leave 1 to 3 orphans | Shrink the gap or scroll one row, never wrap; keep each dot target at theme.minTarget
UX-R9 | P2 | V10 | ImageTile, all shots | The word image shows clipped at the top-left of every tile | Remove the placeholder text from the story or centre it, and hide it from view
UX-R10 | P2 | CONTRAST-2 | Loading, Spinner, light and dark | Spinner arc and track are faint (under 3:1), light track pale pink | Arc at the accent colour, track at 3:1 to the page
UX-R11 | P2 | V5 | Modal, BottomSheet, both modes | Bright 2 px white ring on the dialog on top of its border; light scrim flat grey, dark scrim near pure black | One border or shadow, scrim at 40 to 50 percent of the page ink
UX-R12 | P2 | CLEAN-1+CLEAN-4 | Divider, Accordion, Spinner stories | Divider rows touch the rule; Accordion body 2 px left of header text; Spinner label touches next row | 8 px gap around the rule, one text left edge, 16 px between samples
UX-R13 | P2 | G6 | Toast, ImageViewer, Menu, FAB stories | Only the opener is shown, so the toast, viewer and open menu are never captured; FAB sits mid-screen though the copy says bottom edge | Add an open-state story for each and pin the FAB to the story bottom
UX-R14 | P2 | V6 | Button, dark | Delete turns pale pink with dark text and looks softer than Save, unlike light | Keep a solid danger fill in dark with 4.5:1 text, same weight as Save
UX-R15 | P2 | G8 | Rating dots, Slider thumb, Stepper dots (inferred, not measured) | Visible shapes look 26 to 32 px; hit area may be under 44 pt | Measure the touch area and pad to theme.minTarget
UX-R3 | P2 | G8 | docs.md for Button, BackButton, BottomSheet, ErrorState, ImageTile, ListRow, Notice, SearchField (inferred, docs only) | Docs promise 48 pt while the rubric baseline is 44 | Say at least theme.minTarget (44 pt) and have kit.tsx read theme.minTarget instead of MIN_TARGET
UX-R4 | P2 | G12 | props.md for 17 units (inferred) | props.md says see docs.md while other units list typed props | Generate props.md from the types, same format as Accordion
```
