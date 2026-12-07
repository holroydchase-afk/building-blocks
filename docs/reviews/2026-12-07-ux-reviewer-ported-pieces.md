# ux-reviewer: five ported pieces (2026-12-07)

Hi, I'm the ux-reviewer. I looked at PinPad, RangeBar, StepScale, FactorMeter and StatusAction: `src/native/components/*.tsx`, their stories, `docs/components/*.md` and `docs/product/SPEC-PORTED-PIECES.md`. Branch claude/project-thread-15wi76. Code-and-docs review: nothing was rendered (no device, no Storybook build), so every size and contrast below is read from code and tokens, not measured on screen; confirm on a phone. Personas: the least tech-savvy user (a grandparent or a crew member on a cheap phone) and the harshest critic ("did your nephew make this?").

Hard rules checked: CLEAN-1 pass (gaps come from SPACE.xs/sm/md/lg only), CLEAN-2 pass (one family through Txt, no mono), CLEAN-3 pass (ink and muted neutrals, accent only on the selected StepScale row and neutral StatusAction, safe only on start), CLEAN-4 pass (one left edge per list, number right of label in FactorMeter), CLEAN-5 pass (same label, error, disabled and ring helpers across the five), CONTRAST-1 not verifiable (token maths is in the 40-combo tests, not run here), CONTRAST-2 not verifiable (same reason; code chooses fill by contrast() against the track), CONTRAST-3 pass (words, shapes and numbers carry every state), DARK-1 not verifiable (system setting), DARK-4 not verifiable (palette is not in this diff), DARK-5 pass (no shadows; edges and fills only)

## Verdict: Ready, 8/10 (bar is 8)
- Least tech-savvy user: every control has a drawn word (digits, Delete, step labels, the button's own label), keys draw 56 and the hero button 160, none is icon-only, and state never rides on colour alone.
- Harshest critic: "Fine. A keypad, a ladder, some bars. Nothing shouts. The black Stop circle is a bit heavy."
- Not duplicates: each is clearly distinct from its nearest sibling, and SPEC-PORTED-PIECES "Why none is a duplicate" says so in one line each. Agreed.
- No product words found in the five docs or stories ("kWh", "the day", "PIN" are generic examples).

## Findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXPP-R1 | P2 | G4+G12 | PinPad, RangeBar (`label` not drawn) vs StepScale, FactorMeter (`label` drawn) | One prop name means two things. The stories pass "Empty", "Full", "Energy used", but none of it shows on screen, so a RangeBar reads as a bare "61" with no name and the story page cannot tell its six pads apart. | In both docs, add a Do: "Draw your own visible heading next to it; `label` is spoken only." In the two stories, wrap each in a caption `Txt`. |
| UXPP-R2 | P2 | V8+W3 | PinPad `secure={false}`, `DOT` 24 | The dot is a fixed 24x24 and holds a footnote digit that scales with text size; at 200 percent the digit outgrows the dot and clips. | Use `minWidth` and `minHeight` of `DOT` instead of `width` and `height`, as the keys already do. |
| UXPP-R3 | P2 | V8+W3 | StepScale badge, `BADGE` 32 | Same fixed square holds a scaling number; "10" at large text clips. | `minWidth` and `minHeight` of `BADGE`. |
| UXPP-R4 | P2 | V7 | StepScale disabled and selected | The selected badge and edge stay `c.accent` while the row fill and ink go to the disabled look, so a disabled scale still has a bright accent row and the number sits on accent in `disabledInk`. | When `mode` is `disabled`, draw badge fill, edge and check in `extras.disabledInk` / `extras.disabledFill`; keep the check and 2 wide edge so the selection is still readable. |
| UXPP-R5 | P2 | V7+V10 | StepScale selected label | Selected label goes bold (`fontWeight 700`), which widens the text and can re-wrap it when pressed; the row jumps. | Keep one weight and rely on check, badge and edge (docs promise those too), or reserve the bold width. If bold stays, say so in the story. |
| UXPP-R6 | P2 | G5 | StepScale `readOnly` | The group has role radiogroup but its rows are plain accessible Views with no radio role, so a reader announces a group of unlabelled non-radios. | In `readOnly` drop the group role (or give rows role `text` with "selected" in the name). |
| UXPP-R7 | P2 | V10 | StatusAction, SPEC PP-5.9 and docs ("the circle grows to fit") | `minWidth`/`minHeight` 160 with `borderRadius` 80: when a long label or large text grows one side it becomes a pill, not a circle, and the text meets the curved corners. | Keep it round with `aspectRatio: 1` and a `minWidth` that grows, or say in the docs that at large text it becomes a pill. Confirm on a phone at the largest text. |
| UXPP-R8 | P2 | G5 | StatusAction and PinPad web `onKeyDown` | Other Pressables in the kit (Button) do not add an Enter/Space handler; react-native-web's Pressable may already press on those keys, so `onPress` could fire twice. Not run here. | Confirm in a browser with one test: Enter fires `onPress` once. If it doubles, drop the extra handler. |
| UXPP-R9 | P2 | G10 | PinPad Delete key | On the web, pressing Delete down to empty disables the key that has focus, and focus is lost. Also all 11 keys are tab stops while the docs and PP-1.11 call the arrows "roving focus". | After the last delete, move focus to key 0; make one key the tab stop as StepScale does. |
| UXPP-R10 | P2 | V8 | RangeBar docs | A value outside the span is clamped to the dot at an end but the words say the real number ("5" over a dot on "10"). A reader may think the estimate is 10. | Add to the docs: "A value outside the span sits on the nearest end; say so in `valueText` (for example 'below 10')." |
| UXPP-R11 | P2 | G9 | FactorMeter rows | Role progressbar says "progress bar" to a screen reader, but a score is not progress. The kit has no meter role in RN. | Keep it, and add one docs line: "Read aloud as a progress bar; the words say 'n of N'." |

## Cut list
Nothing to cut: each piece is small, reuses the kit's press, focus and text helpers, and the five do not overlap. Only a docs sentence or two each (R1, R10, R11).

## Evidence
Read in code: all five components, `statusLook`, `pinMath`, `factorMath`, the five docs and ten stories. Measured: nothing on screen. Inferred: sizes (56, 160, 32, 24), 320 pt fit (3 x 56 plus two 16 gaps is 200), contrasts. Confirm on a phone: PinPad at the largest text and VoiceOver reading the dots row, StatusAction shape at large text, Enter/Space on web.

## Acceptance criteria
- AC-UXPP1: Given PinPad `secure` false at 200 percent text, When 4 digits are typed, Then every digit is fully visible in its dot (auto, R2).
- AC-UXPP2: Given StepScale with 10 or more steps at 200 percent text, Then no badge number clips (auto, R3).
- AC-UXPP3: Given StepScale disabled with a value, Then no accent colour is drawn and the check is still there (auto, R4).
- AC-UXPP4: Given StatusAction on web, When Enter is pressed once, Then `onPress` is called once (auto, R8).
- AC-UXPP5: Given a phone at the largest text, When the StatusAction label is "Clock out of the job", Then it is not clipped and looks intended (manual, confirm on device, R7).

```findings
verdict: Ready
score: 8/10
UXPP-R1 | P2 | G4+G12 | PinPad and RangeBar docs and stories | label is spoken only, so stories and sample RangeBar show no name | Add a Do line to both docs and a visible caption in the stories
UXPP-R2 | P2 | V8+W3 | PinPad secure=false dot | Fixed 24x24 dot clips a scaled digit | Use minWidth and minHeight of DOT
UXPP-R3 | P2 | V8+W3 | StepScale badge | Fixed 32x32 badge clips a scaled number | Use minWidth and minHeight of BADGE
UXPP-R4 | P2 | V7 | StepScale disabled and selected | Accent badge and edge stay bright when disabled | Draw them in disabledInk and disabledFill, keep check and 2 wide edge
UXPP-R5 | P2 | V7+V10 | StepScale selected label | Bold on select re-wraps text and shifts the row | Keep one weight or reserve the width
UXPP-R6 | P2 | G5 | StepScale readOnly | Radiogroup role over non-radio rows | Drop the group role or give rows a text role with selected in the name
UXPP-R7 | P2 | V10 | StatusAction at large text | Circle becomes a pill and docs say it stays a circle | aspectRatio 1 or reword docs; confirm on device
UXPP-R8 | P2 | G5 | StatusAction and PinPad web key handler | Possible double press on Enter or Space with the Pressable's own handling | Test Enter fires onPress once; drop the extra handler if it doubles
UXPP-R9 | P2 | G10 | PinPad Delete key web | Focus lost when Delete disables; all keys are tab stops | Move focus to 0 after the last delete; one tab stop
UXPP-R10 | P2 | V8 | RangeBar docs | Out-of-span value looks like it is at the end | Doc line: say it in valueText
UXPP-R11 | P2 | G9 | FactorMeter progressbar role | A score is read as a progress bar | Docs line saying how it is read aloud
```
