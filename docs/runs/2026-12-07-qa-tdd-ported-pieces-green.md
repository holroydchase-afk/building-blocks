# qa-tdd 2026-12-07: ported pieces PP-1..PP-5 (PinPad, RangeBar, StepScale, FactorMeter, StatusAction), post-build

Start commit 2572b9b (engineer build, 16f387a..2572b9b); red commits b4464e2..c3c6cf9 `[qa:red PP-n]`.
Final run on HEAD 911949b. Verdict: GREEN.

History: the first pass was red. Three red tests were test bugs (QA-R1 PinPad PP-1.6 circular JSON, QA-R2 StepScale PP-3.6
and QA-R3 StatusAction PP-5.7 host-View style), fixed in `[qa:fix QA-R1..R3]`, one test file each. The three build-caused
reds (QA-R4 StatusAction export order, QA-R5 StatusAction story `fontSize: 28`, QA-R6 SITE-26 page count 65 vs 70) were
fixed afterwards by the engineer and are no longer red on HEAD.

Final runs (`npm test` = `jest --ci && npm run test:scripts`), 3 in a row, identical:
- jest: 253/253 suites, 11680 passed, 1 todo, 0 failed (x3).
- test:scripts: 289 pass, 0 fail (x3).
- typecheck: clean. lint: clean. `node scripts/gen-llms.mjs --check`: up to date.
- No flakiness: all three runs matched.

Not tested: a real device, web-platform runs of the five pieces.
