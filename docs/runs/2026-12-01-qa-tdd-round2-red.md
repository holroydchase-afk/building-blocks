# qa-tdd, cycle building-blocks v1, review round 2 (red, pre-fix)

Branch claude/project-thread-51l710 (no other branch made), merged origin/main by fast-forward (4fb00f4 to 2901bc4). Start commit `4fb00f4fe1e70acfff3badf77557684293435f7e`. Nothing committed or pushed, as asked. Files added or changed (tests only): `src/native/__tests__/cycleRound2.test.tsx`, `src/native/__tests__/cycleRound2Source.test.ts`, `scripts/tests/component-capture.test.mjs` (CC-32 appended). No product file touched; `agent-guard only-tests --base 4fb00f4` exits 0. Typecheck and eslint clean on the new files.

Memory: `tool: agent-memory | ok | looked up target and contrast`; nothing relevant beyond round 1 (QA-R2 avatar high-contrast note).

## Confirmed vs already fine
- ARC-R1 CONFIRMED (risk 1). 45 of 71 behavioural tests and 3 of 50 source scans are red. Method: render each kit control under a theme with `minTarget` 44 and again with 60; a size that came from the theme grows by 16. Fixed sizes seen: Button, BackButton, Chip, SearchField, AlertDialog buttons, ErrorState retry, EmptyState button, BottomSheet Close, Notice OK all 48 -> 48; IconButton and MenuRow 60 -> 60; Choice 56 -> 56; Field input 56 -> 56; chat Composer input 48 -> 48. At the baseline these are 48 (not the 44 the rubric says). Source scan finds `MIN_TARGET` in `src/native/kit.tsx` (import plus about 14 uses) and `src/chat/Composer.tsx`, the 44 literal in `kit.tsx` (`headerBar minHeight: 44`) and `Avatar.tsx` (`md: 44`), and `easyView ? 60` numbers in kit. `theme.minTarget` is 44 even with Easy view on, so there is no preset to supply 48 (CLAUDE.md says components take sizes from the preset): red. DateStamp `stamp` 44 is exempted as a decorative shape, not a control.
- ARC-R1 already fine: all `src/native/components/*` and `_internal` read `theme.minTarget`; AddTile (64 fixed, deliberately bigger); every kit control is at least 48 with Easy view on (green guards, they will keep passing).
- UX-R10 CONFIRMED in code: Spinner and Loading arcs are fine at 3:1 (accent and muted on the page, all 40 combos) but there is no track element of our own; react-native-web draws the track as the arc colour at 20 percent, which cannot reach 3:1. The test asks for an element with testID `<id>-track` (Spinner) or `loading-track` (Loading) at 3:1. 80 red. This names a hook; the engineer may rename it if the test is updated in the same review.
- UX-R12 CONFIRMED: Divider has no margin (2 red), Spinner no bottom margin (2 red), Accordion header on web adds the 2 pt transparent focus-ring border and the body does not (web red, phone green: only the web build has the 2 px shift).
- UX-R13 CONFIRMED: Toast, ImageViewer and Menu stories have no `Open` export (3 red); FAB story frame is a fixed 420 tall, not the 700 phone, so the FAB sits at the frame bottom mid-screen (red). FAB itself is `bottom: 0` as documented: that part is fine.
- QA-R2 (cycle ID) CONFIRMED: Off thumb vs Off track is 2.72 to 2.92:1 in 9 of 40 theme/mode combos for both Switch and Choice kind=switch (the light ones; dark is fine).
- QA-R3 (cycle ID) already fine: Accordion, KeyboardAvoidingForm, PasswordField, PullToRefresh, Textarea text and placeholder colours are 4.5:1 in all 40 combos. Skeleton draws no text, so its test holds trivially (bars are decorative and hidden). Progress, Spinner, StickySectionList have no tappable control of their own, so their target tests hold trivially (labelled as such). Kept as green regression guards.
- UX-R3 CONFIRMED: Button, BackButton, BottomSheet, ErrorState, ImageTile, ListRow, Notice, SearchField docs all say 48 and none says 44 (8 red).
- CAP-R1: the capture tool resolves a story only when a title ends in the unit name. AddCard, AddTile, AvatarTile, DateStamp are in `Native/Tiles`; MenuLine has no story of its own (5 red). Chat: the unit `chat` is not mapped to the title `Chat/ChatScreen`, CC-32 red (the second CC-32, that other units do not map to it, is green).
- UX-R15 already fine in code: Rating mark, Slider area and Stepper step all use `minHeight`/`minWidth: minTarget`; 120 tests green. Not a finding. Visible shapes are small, the hit area is not.

## Not covered
Real layout (jest has no layout, so the 2 px shift and the FAB position are asserted from style values only); the visual contrast of the Spinner arc as drawn by a phone; Menu and ImageViewer Open stories are asserted by rendering, not by a screenshot; Field input minHeight 56 is flagged by the "follows minTarget" rule, which is a judgement (a fix of minTarget + 12 passes); no device; no Easy view run for UX-R10, R12. Boundaries: minTarget 44 and 60 only (not 0, negative or NaN: not a user input).

## Existing tests that will go red when ARC-R1 is fixed (not edited here)
`src/native/__tests__/kitMore.test.tsx` CL-21 (BackButton at least MIN_TARGET), `src/chat/__tests__/react.test.tsx` CH-21 (at least MIN_TARGET), `src/chat/__tests__/review1.test.tsx` UX-R1 (at least 48). They encode the old regime; the engineer updates them to `theme.minTarget` in the fix commit and says so.

## Red result (1 run each; green 3x comes after the fix)
cycleRound2.test.tsx plus cycleRound2Source.test.ts: 168 failed, 616 passed of 784 (a second run gave the same counts). component-capture.test.mjs: 32 passed, 1 failed (CC-32 chat). Whole repo not rerun in this step.

Guards: `tool: agent-guard | ok | kill qa-tdd (exit 0)`; `tool: agent-guard | ok | only-tests --base 4fb00f4 (exit 0)`; `tool: agent-guard | ok | cost (exit 0, cost 0 because the harness showed none, escalated: yes)`.

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: cycle review round 2, failing tests for ARC-R1, UX-R3, UX-R10, UX-R12, UX-R13, UX-R15, QA-R2, QA-R3, CAP-R1
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | ok | only-tests --base 4fb00f4
tool: agent-memory | ok | target and contrast lookups
verdict: red
findings: 9
p0: 0
artifact: src/native/__tests__/cycleRound2.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

```qa
verdict: red
red: 168 new tests fail for the stated reasons: kit controls and chat Composer size from MIN_TARGET 48 (Button, BackButton, Chip, SearchField, AlertDialog, ErrorState, Notice OK, Composer input) or fixed 56 and 60 (Choice, MenuRow, IconButton, Field) instead of theme.minTarget 44, 44 literal in kit.tsx and Avatar.tsx, theme.minTarget stays 44 in Easy view (ARC-R1); no own spinner track element (UX-R10); Divider and Spinner have no margin, Accordion web header is 2 pt inset (UX-R12); no Open story for Toast, ImageViewer, Menu and a 420 pt FAB frame (UX-R13); Off thumb 2.72 to 2.92:1 in 9 light combos (QA-R2); 8 docs say 48 (UX-R3); 5 units have no resolvable story and chat is not mapped (CAP-R1, CC-32)
suite: native-cycle-round2 | npx jest --ci src/native/__tests__/cycleRound2.test.tsx src/native/__tests__/cycleRound2Source.test.ts | 784/168
suite: capture-scripts | node --test scripts/tests/component-capture.test.mjs | 33/1
QA-R1 | P1 | src/native/kit.tsx, src/chat/Composer.tsx, Avatar.tsx, theme.ts | two target regimes: kit and Composer use MIN_TARGET 48 and fixed 56/60 while the baseline is theme.minTarget 44; theme.minTarget is 44 in Easy view too (ARC-R1) | src/native/__tests__/cycleRound2.test.tsx
QA-R2 | P2 | Spinner, Loading | arc is fine, but the track is the arc at 20 percent on web and cannot reach 3:1; needs its own track element (UX-R10) | src/native/__tests__/cycleRound2.test.tsx
QA-R3 | P2 | Divider, Spinner, Accordion | rows touch the rule and the spinner; on web the Accordion body starts 2 pt left of the header text (UX-R12) | src/native/__tests__/cycleRound2.test.tsx
QA-R4 | P2 | Toast, ImageViewer, Menu, FAB stories | no Open story so the overlay is never captured; FAB frame is 420 pt, not the screen (UX-R13) | src/native/__tests__/cycleRound2.test.tsx
QA-R5 | P2 | Switch, Choice kind=switch (light) | Off thumb vs Off track 2.72 to 2.92:1 in 9 of 40 theme/mode combos, under 3:1 (cycle QA-R2) | src/native/__tests__/cycleRound2.test.tsx
QA-R6 | P2 | docs/components for 8 pages | Button, BackButton, BottomSheet, ErrorState, ImageTile, ListRow, Notice, SearchField say 48 pt, baseline is 44 (UX-R3) | src/native/__tests__/cycleRound2Source.test.ts
QA-R7 | P2 | stories and scripts/component-capture.mjs | AddCard, AddTile, AvatarTile, DateStamp, MenuLine have no story the capture tool resolves, and unit chat is not mapped to Chat/ChatScreen (CAP-R1) | scripts/tests/component-capture.test.mjs
QA-R8 | P2 | kitMore CL-21, chat react CH-21, chat review1 UX-R1 | these existing tests assert the 48 floor and will fail when ARC-R1 is fixed; the fix commit must update them and say so | none
QA-R9 | P2 | Skeleton, Progress, Spinner, StickySectionList | QA-R3 contrast and target tests hold trivially (no text or no tappable control), so they prove only that nothing was added; confirm on device | src/native/__tests__/cycleRound2.test.tsx
```
