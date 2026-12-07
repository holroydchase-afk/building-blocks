# qa-tdd 2026-12-07: ported pieces PP-1..PP-5 (PinPad, RangeBar, StepScale, FactorMeter, StatusAction), post-build

Start commit 2572b9b (engineer build, 16f387a..2572b9b); red commits b4464e2..c3c6cf9 `[qa:pre]`-equivalent `[qa:red PP-n]`.
Verdict: RED. Three red tests were test bugs and are fixed; the full suite is still red for 5 reasons that are the build's.

Test bugs, verified by reproducing and reading the components (the engineer's claim held for all three):
- QA-R1 PinPad PP-1.6: JSON.stringify of the dots props threw on React's circular `_owner`. Test now skips React internals
  and repeats and also checks no digit in children/label/value strings. Component untouched (no digit reaches the dots).
- QA-R2 StepScale PP-3.6 and QA-R3 StatusAction PP-5.7: the host View gets the resolved style, so the style function was
  never seen. Tests now read the Pressable (UNSAFE_getAllByProps, as CS-1 does). While there: the PP-5.7 busy/disabled and
  no-transform assertions had been passing vacuously for the same reason; they now check the real Pressable and still pass.
  PP-3.6 gained the disabled direction.
Commits: `[qa:fix QA-R1]`, `[qa:fix QA-R2]`, `[qa:fix QA-R3]`; each touches one test file only.

Full suite (`npm test` = `jest --ci && npm run test:scripts`) 3 runs:
- jest: 3/3 identical, 4 failed, 11676 passed, 1 todo (253 suites, 249 pass). Not flaky.
- typecheck: clean. lint: clean.
- test:scripts (run once, after jest short-circuits `npm test`): 288 pass, 1 fail, 2 todo.

Remaining red, all caused by the build (existing tests, not edited):
QA-R4 P1 src/native/index.ts (StatusAction exported before Stepper; alphabetical order broken): combobox CF-23, inputGroup CF-23, foundation CG-0.4.
QA-R5 P2 src/native/stories/StatusAction.stories.tsx:10 `fontSize: 28` literal: parityScans TYPE-5 (use a named text style).
QA-R6 P2 scripts/tests/site-pages-derived.test.mjs SITE-26 expects 65 pages, real repo now has 70 (five new components): the
count is a spec number; needs a staff-pm/engineer call to update, not changed by qa.

Not tested: a real device, web-platform runs of the five pieces.
