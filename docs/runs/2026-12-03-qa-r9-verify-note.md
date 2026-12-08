# QA-R9 note: why `qa-cycle verify` stays red for the PR 101 range

Date: 2026-12-03. Written in SPEC-COMPONENT-STATES-2 (CS2-20, CS2-21). Docs only.

## What the tool says

`node scripts/qa-cycle.mjs verify --base <merge base of PR 101>` exits 1 on four commits that PR 101 merged:

- `6e03f0a` "[qa:fix CS-S1] Pressed opacity helper, one web focus ring and state coverage map" touched `foundation.test.tsx`.
- `792dfc5` "[qa:fix CS-S1] Coverage map and test name Toast provider, not a Toast export" touched `statesPressedFocus.test.tsx`.
- `4123fe4` "[qa:fix CS-S4] Test lookup: the Show button is named Show Secret" touched `statesDisabledMore.test.tsx`.
- `2884acd` "[qa:fix QA-R6] useErrorLink reads the theme's os (not Platform.OS) for the web aria-describedby link" has no earlier red commit with the same id.

(These are the commits behind QA-R5 and QA-R9 in `2026-12-03-qa-tdd-states-stack.md` and `2026-12-03-qa-tdd-pr101-gate.md`.)

## What they were

The three test edits were test bugs, not a fix bent to fit a test: a Toast export name that does not exist (the provider is `ToastProvider`), a Show button whose accessible name is "Show Secret", and a literal 0.7 assertion. The QA-R6 fix had its red test inside a combined edge-test commit. The edits were made in the same commits as the fixes instead of in separate test commits, which is what the tool objects to.

## What was decided

- No history was rewritten. PR 101 is merged and its branch stays as is.
- No waiver flag was added. `qa-cycle` is synced from studio-agents, so a local flag would drift.
- The new rule is enforced for the new work instead: the follow-up PRs (105, 106, 107 and this one) each ran red, fix and green as separate commits, and the fix commits touch no test file.

## Result

For the range after PR 101 (`--base 9733fa6`, the merge of PR 101) `node scripts/qa-cycle.mjs verify` exits 0 when this note was written. For the PR 101 range itself it still exits 1, for the four commits above, and will keep doing so.
