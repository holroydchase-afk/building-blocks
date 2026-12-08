# qa-tdd red record 2: ux-reviewer findings, 2026-12-03

Tests only; no implementation, nothing committed. New file `src/native/__tests__/compoundFieldsReview.test.tsx`; one assertion edited in `combobox.test.tsx` (CF-15).

## Red (`npx jest src/native/__tests__/compoundFieldsReview src/native/__tests__/combobox`: 45 failed, 81 passed, 1 todo)
- UXR-1 (40 failures, one per theme set): selected focused ButtonGroup item has outlineColor extras.focusRing (e.g. #AD371D) where focusRingOnAccent (#FFFFFF / #000000) is expected. Also asserts focusRingOnAccent has 3:1 against c.accent in every set, and that a non-selected focused item keeps extras.focusRing.
- UXR-2 (2 failures): iOS announceForAccessibility is never called (Array [] vs ["2 results", "1 result", "No results"]; custom resultsLabel/emptyText likewise). Already green as guards: no call on web or Android, no call while closed.
- UXR-9 (2 failures + the edited CF-15): count reads "1 results"; wanted "1 result". UXR-9b (emptyText default "No results", ButtonGroup 0 items renders nothing) passes today and guards the default.

## QA-R7 | P2 | SPEC CF-15 | "1 results" is a wording bug in the spec; the CF-15 assertion is now singular ("2 results", "1 result", "1 result"; unchanged count still says nothing new). Spec should be amended.

## Contract notes
- Opening the phone sheet may or may not announce the starting count; the test clears the spy after opening and only counts changes after that.
- UXR-9b: ButtonGroup has no emptyText prop, so only Combobox is tested; ux-reviewer's longer "No results. Try a different word." is NOT pinned (coordinator keeps "No results").
