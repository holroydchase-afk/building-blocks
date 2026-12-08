# qa-tdd, cycle building-blocks v1, review round 1 (red, pre-fix)

Not a git checkout here, so no start commit and no `[qa:pre]` tags; the guard calls (`kill qa-tdd`, `only-tests`, `cost`) were refused by the permission classifier and are recorded as not run. Files added (tests only): `src/native/__tests__/uxReview1.test.tsx`, `src/chat/__tests__/review2.test.tsx`. No product file touched.

Memory: `tool: agent-memory | not run | permission denied`.

## Confirmed vs skipped
- UX-R5 SKIPPED: letters as icons come from `.storybook/expo-symbols-web.tsx` (capture/web stub); components pass real icons. Not a component defect. (Suggest a story check that fails when an icon renders as text; that is a storybook-tooling task.)
- UX-R6 CONFIRMED: Button secondary fill (`c.fill`) vs the soft box fill is 1.0 to 1.2:1; quiet Close is fully transparent. Banner and Notice, all 40 theme/mode combos red. Alignment half (19 px) not testable in jest (no layout); it follows from the quiet button's 18 px padding and is covered once buttons have a shape.
- UX-R7 CONFIRMED: Switch `thumbColor=c.surface` and Choice `activeThumbColor=c.surface`; in dark the thumb vs page is 1.1:1. 20 of 40 combos red per component (every dark one).
- UX-R8 CONFIRMED: Rating row is `flexWrap: wrap` with 44 pt marks, 10 marks cannot fit 288 pt; red for 10 marks (tappable and read-only), 5 marks green as control.
- UX-R9 CONFIRMED as STORY defect only: `ImageTile.stories.tsx` draws `<Text>Image</Text>` inside each tile; ImageTile itself draws no text. Test greps the story.
- UX-R11 CONFIRMED in code, not seen: the dialog is a focused `tabIndex -1` View on web with no `outlineStyle: none`, so the browser draws its own ring over the border; scrim is 0.4 light and 0.6 dark (all 18 dark combos red). The first half is inferred from code, the engineer should check it in the web capture.
- UX-R14 CONFIRMED: dark `danger` is `#F2B8B5` (pale pink, lighter than primary), 18 of 20 dark combos red.
- Issue #76 items 1 to 5 all confirmed in code: scroll always `scrollToEnd`; SimpleForm has no defaultValue or required:false; InfoCard word fixed; ChatScreen does not forward `emptyTitle`/`emptyLine` (MessageList already has them); ChoiceButtons always tinted.

## Not covered
UX-R10, R12, R13, R15 (not in scope of this round). Thumb vs OFF track in light is 2.9:1 in avocado light; not tested (beyond the finding), filed as QA-R2. Boundaries: Rating 5 and 10 marks only (not 0, 1, 11 or max 100); scroll test only at one viewport and one tall and one short message; no Easy view run; no small-screen layout (jest cannot lay out); no device.

## Red result (1 run each; green 3x comes after the fix)
uxReview1: 145 failed, 64 passed of 209. review2: 11 failed, 2 passed of 13 (the 2 passes are no-regression controls). Whole repo: 157 failed, 7575 passed; the only other red suite is `tests/create-app/repo.test.ts` CA-16, pre-existing (check-private flags `docs/cycles/building-blocks/v1/raw/product-words.txt:145`), QA-R1. lint 0 errors (no warnings after fix), typecheck clean.

```qa
verdict: red
red: 156 new tests fail for the stated reasons: Banner/Notice buttons 1.0 to 1.2:1 against their box (UX-R6); dark switch thumb 1.1:1 against the page (UX-R7); 10 Rating marks wrap (UX-R8); story draws the word Image (UX-R9); dark scrim 0.6 and no web outline reset on Modal (UX-R11); dark danger fill lighter than primary (UX-R14); /chat always scrollToEnd, SimpleForm ignores defaultValue and required:false, InfoCard word fixed, ChatScreen drops emptyTitle, no quiet choice (issue 76 items 1 to 5)
suite: native-ux-review1 | npx jest src/native/__tests__/uxReview1.test.tsx | 209/145
suite: chat-review2 | npx jest src/chat/__tests__/review2.test.tsx | 13/11
QA-R1 | P2 | tests/create-app/repo.test.ts CA-16 | check-private fails on docs/cycles/building-blocks/v1/raw/product-words.txt:145 (a home path), so the repo suite is red before this work | tests/create-app/repo.test.ts
QA-R2 | P2 | Switch (light, off state) | thumb vs OFF track is 2.9:1 in avocado light, under the 3:1 non-text bar; not asserted because it is beyond UX-R7 | none
QA-R3 | P1 | Banner and Notice buttons | UX-R6: action and Close have no visible shape at 3:1 in any theme or mode | src/native/__tests__/uxReview1.test.tsx
QA-R4 | P1 | Switch and Choice kind=switch, dark | UX-R7: the thumb is near-black on a near-black page (1.1:1) | src/native/__tests__/uxReview1.test.tsx
QA-R5 | P1 | chat MessageList | issue 76 item 1: a tall new message is scrolled to its end, hiding its start | src/chat/__tests__/review2.test.tsx
QA-R6 | P1 | chat SimpleForm | issue 76 item 2: no defaultValue, every field required | src/chat/__tests__/review2.test.tsx
QA-R7 | P2 | Rating, ImageTile story, Modal, Button, chat InfoCard, ChatScreen, ChoiceButtons | UX-R8, R9, R11, R14 and issue 76 items 3 to 5 as listed above | src/native/__tests__/uxReview1.test.tsx
```
