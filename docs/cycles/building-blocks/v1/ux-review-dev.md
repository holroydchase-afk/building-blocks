# Building Blocks v1, dev units: reviewer score (cycle building-blocks-1, step 2)

Build: origin/main 8b242d8. Evidence read: `/tmp/claude-0/cycle/v1/<Unit>/{shots,props.md,docs.md}` for dev units only.
Held-out units: I did not open or view their shots or docs. One pixel-count script (colour count per PNG, nothing viewed) globbed every folder, held-out included, so I could see whether the capture worked; no held-out unit is scored or described here.

## Verdict: Needs changes (not scorable from this evidence)
Every screenshot for the 34 dev units with an output folder is one flat white colour: 204 files, phone-320, phone-390 and laptop-1280, light and dark, 1 colour each. I opened Button phone-320 light and dark and saw a blank white page, dark identical to light. A dark story that renders white is either a capture failure or a real render failure; the shots cannot say which. Nothing about size, label, contrast, dark mode, fit or clipping can be observed, so no unit gets a number. A score from docs alone would be a guess dressed as a measurement. Seven dev units have no output folder at all: AddTile, AvatarTile, DateStamp, MenuLine, chat, create-app, tokens-themes.

## Score table (0 to 10 only for observed evidence)
| Unit | Shots viewed | Score | Note |
|---|---|---|---|
| 34 units with folders (Accordion, AppTabBar, Avatar, BackButton, Badge, Banner, BottomSheet, Button, Card, Choice, DatePicker, Divider, ErrorState, FAB, IconButton, ImageTile, ImageViewer, Link, ListRow, Loading, Menu, MenuRow, Modal, Notice, Progress, Rating, Row, Screen, SearchField, Slider, Spinner, Stepper, Toast, Txt) | blank (Button opened; the rest verified blank by pixel count) | not scored | UX-R1 |
| AddTile, AvatarTile, DateStamp, MenuLine, chat, create-app, tokens-themes | none exist | not scored | UX-R2 |

## Findings
- UX-R1 observed (Button phone-320 light and dark opened; the other 33 dev units' shots are single-colour by pixel count): shots are blank, so the rubric lines 1 to 4 and 7 cannot be scored from pictures.
- UX-R2 observed: seven dev units have no capture.
- UX-R3 inferred: older-kit docs say 48 pt while rubric line 1 says `theme.minTarget` (44). Docs for Button (3 mentions), BackButton, BottomSheet, ErrorState, ImageTile, ListRow, Notice, SearchField still say 48. Matches CYCLE ranked risk 1. Docs only; the code reads `MIN_TARGET` in `kit.tsx`.
- UX-R4 inferred: `props.md` says "see docs.md" for 17 units (BackButton, BottomSheet, Button, Card, Choice, ErrorState, IconButton, ImageTile, ListRow, Loading, MenuRow, Notice, Row, Screen, SearchField, Toast, Txt are all "see docs.md"), while the other units list typed props. Inconsistent prop docs.
- No product words (Hearth, family, grandparent) found in the dev units' docs.md.

## Top 10 across units, by what a person hits first
1. UX-R1 P1 blank screenshots, light and dark (capture or render defect; first thing any reviewer or visitor to the catalog hits).
2. UX-R2 P1 seven dev units uncaptured, including tokens-themes, chat, create-app.
3. UX-R3 P2 44 vs 48 target regime in docs (Button, BackButton, ListRow, SearchField first).
4. UX-R4 P2 props.md not generated for 17 units.
5 to 10: none that I can honestly rank. Anything about contrast, clipping or dark mode would be invented; they need the capture fixed first.

Hard rules checked: CLEAN-1 not verifiable (blank shots), CLEAN-2 not verifiable (blank shots), CLEAN-3 not verifiable (blank shots), CLEAN-4 not verifiable (blank shots), CLEAN-5 not verifiable (blank shots), DARK-1 not verifiable (needs code or system setting; dark shot is blank white), DARK-4 fail (UX-R1: the dark shot is pure white, not dark grey), baseline 44 pt targets not verifiable (UX-R3 inferred, docs say 48), labels not verifiable, contrast 4.5:1 not verifiable, phone-width fit not verifiable, clipped text not verifiable.

```findings
verdict: Needs changes
score: 0/10
UX-R1 | P1 | G7+DARK-4 | all 34 dev units, 320/390/1280 light+dark (Button phone-320 opened) | Every screenshot is one flat white colour and dark equals light, so nothing can be scored. Score 0 means not scorable, not bad. | Re-capture after the story has rendered (wait for load, check the dark theme is applied), fail the capture step on any image with fewer than 3 colours, then re-run this review
UX-R2 | P1 | T1 | AddTile, AvatarTile, DateStamp, MenuLine, chat, create-app, tokens-themes | Seven dev units have no output folder, so they get no review. | Capture these seven (chat as screens, create-app as generated output, tokens-themes as a swatch story)
UX-R3 | P2 | G8 | docs.md for Button, BackButton, BottomSheet, ErrorState, ImageTile, ListRow, Notice, SearchField (inferred, docs only) | Docs promise a 48 pt target while the rubric baseline is 44 (theme.minTarget); two regimes. | Change docs to "at least theme.minTarget (44 pt)" and have kit.tsx read theme.minTarget instead of MIN_TARGET
UX-R4 | P2 | G12 | props.md for BackButton, BottomSheet, Button, Card, Choice, ErrorState, IconButton, ImageTile, ListRow, Loading, MenuRow, Notice, Row, Screen, SearchField, Toast, Txt (inferred) | props.md just says "see docs.md" while the other units list typed props. | Generate props.md for these from the types, same format as Accordion
```
