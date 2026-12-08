# qa-tdd green record: SPEC-COMPOUND-FIELDS (whole PR, UXR fixes included), 2026-12-03

Branch local-compound-fields, origin/main merged. Nothing committed by qa-tdd.

## What the tests cover
- `inputGroup.test.tsx`, `buttonGroup.test.tsx`, `combobox.test.tsx`: CF-1..CF-24, CF-26, CF-27 automated; CF-25 is an `it.todo` (manual, owed).
- `compoundFieldsReview.test.tsx`: UXR-1 (selected focused ButtonGroup item rings with focusRingOnAccent, 3:1, 40 sets), UXR-2 (iOS announceForAccessibility once per change of count, not on web or Android), UXR-9 and UXR-9b (singular "1 result", default "No results").

## Test fixes along the way (tests only)
- CF-14 " RE " expects Red and Green (plus " ED " and "GREEN" cases); CF-17 drops the stray typeWeb('x'); CF-22 asserts accessibilityState.selected; unused import removed.
- QA-R7: CF-15 spec wording bug, assertion now singular ("1 result").
- UXR-2 spec leak: the announce spy is now cleared in afterEach (restoreAllMocks plus clearAllMocks), so the custom-words test cannot leak calls into the next two.
- SEM-10 and SEM-15 goldens copied from the PR #102 branch (not regenerated); they disappear from this diff when #102 merges.
- This file and the red records use repo-relative paths only (check-private clean).

## Runs
- `npx jest --ci` x3: 202 suites, 9207 passed, 1 todo, 0 failed, identical each run (see qa block).
- typecheck clean, lint clean, `node scripts/check-private.mjs` clean.
- CA-4 (flagged once earlier): did not reproduce in 5 solo reruns or any full run; stays QA-R6, unexplained.
- Owed: CF-25 and AC-UX6 on a real iPhone (VoiceOver) and Android phone (TalkBack). No doc may claim device proof until then.

```qa
verdict: green
suite: jest-full | npx jest --ci | 9207/0 9207/0 9207/0
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
QA-R1 | P2 | SPEC CF-16 | first ArrowDown must open the list (pinned) | src/native/__tests__/combobox.test.tsx
QA-R2 | P2 | SPEC CF-6 | right-to-left placement not observable in jest, only logical styles tested | src/native/__tests__/inputGroup.test.tsx
QA-R3 | P2 | SPEC CF-22 | option role is not an RN role; web option and phone radio pinned | src/native/__tests__/combobox.test.tsx
QA-R5 | P2 | CF-23 | dependency pin and sorted-index check depend on current package.json and index | src/native/__tests__/inputGroup.test.tsx
QA-R6 | P2 | tests/create-app/generated.test.tsx CA-4 | failed once in the engineer's full run; not reproduced since, cause unknown | none
QA-R7 | P2 | SPEC CF-15 | spec said "1 results"; singular now tested, spec wording still to amend | src/native/__tests__/combobox.test.tsx
```
