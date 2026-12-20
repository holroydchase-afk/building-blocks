# qa-tdd 2026-12-20: post-build review of the flake hunt (PR 201, branch duet/i383-flake-hunt, queue item abundance-town#383)

Start commit 2582a89. Reviewed all five branch commits, including 4730c25 (FLAKE-4b red) and 2582a89 (backslash escape fix for the CodeQL finding).
Red first: edfe483 fails at import (scripts/flake-hunt.mjs not found), so red for the right reason; 4730c25 run against the 4730c25 script fails only FLAKE-4b (row printed `ends with \` unescaped), the other 8 pass. Both checked in /tmp copies of the files at those commits.
Post-build def2349 `[qa:post]` FLAKE-P1..P7: bad counts (negative, fractional, NaN, empty, missing value), cut-short run JSON, run order past 9, duplicate failures in one run, long and multi-line names, fullName fallback, files outside the root. All pass.
Bugs, each red then fixed in a commit that touches no test file: BUG-1 stale run JSON in a reused --out folder read as a fresh run after a jest crash (fix 41c3ae9); BUG-2 --from an empty folder said "No failing tests" and exited 0 (fix 2cf65e8); BUG-3 a cut-short meta file aborted --from for every run (fix 03e2c71); BUG-4 a run where jest found no tests (a mistyped path; this repo's jest exits 0 then) said "No failing tests" and exited 0 (fix 85ece65). BUG-4 was found by a real-jest smoke of the CLI, not by reading.
Real-jest smoke: 2 runs of tests/cli/bin.test.ts wrote run JSON, meta and logs and re-read with --from. Targeted hunt with the tool, 10 runs of tests/cli/manifest.test.ts and src/upload/__tests__/queue.test.ts at load about 24 on 4 cores: CL-113 "killed mid-batch and reopened" failed in run 7 and the tool named it (QA-R5).
Suites: jest 14466/1, 14467/0, 14467/0 (flaky, run 1 failure not named by qa-run3; likely CL-113), test:scripts 300/0 x3, flake-hunt file 20/0 x3, typecheck and lint clean. agent-guard only-tests trips on scripts/flake-hunt.mjs as expected for a run with tagged fixes; qa-cycle verify --base 2582a89 passes. scripts/ copies of all helpers existed; tools/ and docs/product/SPEC-QA-CYCLE.md do not exist in this repo.

QA-R1 | P1 | scripts/flake-hunt.mjs hunt | a reused --out folder let a crashed jest run be read from the last hunt's run-NN.json as a clean run (fixed BUG-1) | scripts/tests/flake-hunt.test.mjs
QA-R2 | P1 | scripts/flake-hunt.mjs main/renderReport | --from an empty or wrong folder printed "No failing tests in 0 runs" and exited 0 (fixed BUG-2) | scripts/tests/flake-hunt.test.mjs
QA-R3 | P2 | scripts/flake-hunt.mjs readRun | a cut-short run-NN.meta.json stopped --from reading every run (fixed BUG-3) | scripts/tests/flake-hunt.test.mjs
QA-R4 | P1 | scripts/flake-hunt.mjs main/renderReport | a jest run that found no tests was reported clean with exit 0 (fixed BUG-4) | scripts/tests/flake-hunt.test.mjs
QA-R5 | P2 | src/upload/__tests__/queue.test.ts CL-113 | flaky under load: failed 1 of 10 targeted runs with "condition never became true", then a require after teardown from the expo-crypto mock; queue work outlives the tick-bounded until() | src/upload/__tests__/queue.test.ts
QA-R6 | P2 | scripts/flake-hunt.mjs renderReport | a parsed run with a non-zero jest exit and no failing test is shown clean; spec silent | none
QA-R7 | P2 | scripts/flake-hunt.mjs main | --from a missing folder dies with a raw readdir stack (exit non-zero) | none

```agentrun
date: 2026-12-20
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: post-build review of PR 201 flake-hunt script (FLAKE-1..FLAKE-8, FLAKE-4b), boundaries, empty and error states
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched flake hunt report escape; no past finding covers it
tool: Bash | ok | red commits checked from /tmp copies; jest, test:scripts and flake-hunt tests 3x with qa-run3; real-jest CLI smoke and a 10x targeted hunt
tool: qa-cycle | ok | verify --base 2582a89 passed (post 7, BUG-1..BUG-4 red then fixed)
tool: agent-guard | failed | only-tests trips on scripts/flake-hunt.mjs, expected for tagged fixes; verify used instead
verdict: flaky
findings: 7
p0: 0
artifact: scripts/tests/flake-hunt.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
