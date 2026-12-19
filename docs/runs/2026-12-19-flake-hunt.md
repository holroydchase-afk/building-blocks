# Flake hunt, 10 full jest runs (Dec 19, queue item abundance-town#383)

Why: QA-R1 from Dec 6 saw 2 jest failures in 1 of 8 full runs, and the test names were never captured. `scripts/flake-hunt.mjs` now runs the suite N times with `--json --outputFile`, keeps every run's JSON, and tables every failing test by file and full name (FLAKE-1..FLAKE-8 in `scripts/tests/flake-hunt.test.mjs`, fake runner, no real jest in the test).

Where it ran: a local 10x run on a shared, heavily loaded 4-core Linux cloud machine (Node 22, jest 30.5, default workers), not Mac CI: Building Blocks has no self-hosted Mac CI and its GitHub-hosted checks are blocked by billing. Other workers' jest runs shared the machine the whole time. The 1-minute load average, sampled every 30 s over the hunt (22:32 to 22:56 UTC, 48 samples), was mean 9.75, min 5.96, max 15.72 on 4 cores, so the suite ran at roughly 1.5x to 4x oversubscription. Run times swung from 102 s to 209 s with that load.

Command:

    node scripts/flake-hunt.mjs --runs 10 --out <log dir> --report <log dir>/hunt-report.md

## Result: none found

Runs: 10. Runs with a failure: 0 of 10. Runs that wrote no results: 0.

No failing tests in 10 runs.

| Run | Passed | Failed | Total | Seconds | Load (1 min) at start |
|---|---|---|---|---|---|
| 1 | 14467 | 0 | 14468 | 101.7 | 9.70 |
| 2 | 14467 | 0 | 14468 | 143.4 | 6.28 |
| 3 | 14467 | 0 | 14468 | 133.7 | 8.90 |
| 4 | 14467 | 0 | 14468 | 103.4 | 7.41 |
| 5 | 14467 | 0 | 14468 | 177.3 | 7.67 |
| 6 | 14467 | 0 | 14468 | 163.2 | 10.24 |
| 7 | 14467 | 0 | 14468 | 209.3 | 9.81 |
| 8 | 14467 | 0 | 14468 | 150.5 | 16.33 |
| 9 | 14467 | 0 | 14468 | 109.5 | 10.98 |
| 10 | 14467 | 0 | 14468 | 146.3 | 9.13 |

297 suites each run. The one test that is neither passed nor failed is the `it.todo` CF-25 (manual VoiceOver/TalkBack check in `src/native/__tests__/combobox.test.tsx`), the same in every run. One more full run before the hunt (load about 4 to 11) also passed: 181 s, exit 0.

## Targeted runs of the two suspects

Other workers on Dec 19 saw timing failures under load in `tests/cli/manifest.test.ts` (AN-21, a 5 s jest timeout) and `src/upload/__tests__/queue.test.ts` (CL-113, "condition never became true"). Ten more runs of only those two files, on the same loaded machine right after the hunt:

    node scripts/flake-hunt.mjs --runs 10 --out <log dir> -- tests/cli/manifest.test.ts src/upload/__tests__/queue.test.ts

Result: 65 passed, 0 failed in each of 10 runs (4.9 s to 6.2 s each). Neither reproduced, so neither was changed: a fix needs a failing test first, and a longer timeout alone would hide the cause. Notes for whoever catches one:

- AN-21's third test plants a package copy, then starts three node child processes (the `--help` check, the `registry` command and the MCP server, via `requireCommand`, `run` and `tool` in `tests/cli/helpers.ts` and `mcp-helpers.ts`) under jest's default 5 s per-test timeout; under heavy load three cold node starts plus a registry build can pass 5 s. That is real process work, not a fake timer.
- CL-113's tests wait with `until()` from `src/upload/testing/clock.ts`, which gives up after a fixed number of `setImmediate` ticks (5000), not after a time. It can only run out if the queue waits on something outside the tick loop (real I/O or a real timer) for longer than those ticks take.

## What this does not show

Ten clean runs make a failure rate like Dec 6's (1 in 8 runs) unlikely here but do not rule it out: if the true rate were 1 in 8, ten clean runs would still happen about 26% of the time (0.875^10). The Dec 6 failures may also have come from code that has since changed. Run the hunt on any new red run (`--from <dir>` re-reads saved runs) so the names are captured next time.
