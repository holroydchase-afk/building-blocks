# qa-tdd, 2026-12-01: component-packet.mjs, failing tests first (CP-1..CP-40)

Gap: docs/v1-to-v2-cycle.md "Gaps" item 1, a pairwise packet builder for non-run units. Modelled on studio-agents `tools/mvp-eval.mjs`. Tests: `scripts/tests/component-packet.test.mjs` (node --test, 53 test cases, CP-15 is a table of 14 leak cases). Wired as `npm run test:scripts`, and `npm test` now runs jest then that. Tool not implemented.

Red result: 53 of 53 fail with `Cannot find module scripts/component-packet.mjs` (exit 1 instead of the spec's 0 or 2). That is the right reason. Tests that expect a refusal fail only because the tool is missing, so the engineer must watch for a tool that exits 2 for everything.

Covers: pack layout and byte-copy, opaque ids, seeded deterministic X/Y, key beside packets, missing arm, missing file, shot-set mismatch, all-skipped, stray units and extra files, symlinks (file, shot, unit dir, arm dir, units file), secrets (no echo), 14 leak variants (v1, V2, semver, sonnet, opus, before, after, old, new, full and short sha, case, fullwidth), whole-word guard, atomic refusal, --both-orders, no overwrite, usage errors, path climb, no model/network/process; tally Better/Worse/No difference/Not proven (N<6, p>=0.05), exact p, ties dropped, grader line count, key mapping, bad input, both-orders round trip.

Boundaries covered: N 0, 5, 6; 6 to 0; 5 to 1; 8 to 2; 9 to 1; all ties; equal wins. Not covered: PNG metadata, files over a size cap, non-UTF-8 text, huge unit counts, Windows paths.

Tools: agent-guard kill ok (scripts/agent-guard.mjs; `tools/` does not exist in this repo). agent-memory: no matches.

## Findings (spec left open; assumptions are written at the top of the test file)
QA-R1 | P2 | spec, units file | The units file format and the arm dir name are not stated; assumed `id | split | scope` with a `component:` prefix stripped | scripts/tests/component-packet.test.mjs
QA-R2 | P1 | spec, missing arm and shot mismatch | Spec says "refuses ... reported". Assumed skip-and-name with exit 0 for those two, exit 2 and nothing written for symlink, secret, leak. Chase or engineer to confirm | scripts/tests/component-packet.test.mjs
QA-R3 | P1 | spec, tally N and verdicts | "No difference" is never defined next to "Not proven when N<6 or p>=0.05". Assumed N counts decisive pairs (ties dropped), equal wins at N>=6 is No difference | scripts/tests/component-packet.test.mjs
QA-R4 | P2 | spec, leak words | "old", "new", "before", "after" are common in real prop docs and will refuse legitimate text; the author must reword both arms. Assumed whole words only, case and fullwidth folded | scripts/tests/component-packet.test.mjs
QA-R5 | P2 | spec, images | PNG pixels and metadata (text chunks, version in screenshots) are not scanned; a screenshot of a version label would leak. Not tested | none
QA-R6 | P2 | repo wiring | jest cannot run node:test files; added `test:scripts` and chained it into `npm test`, which CI runs | package.json

```qa
verdict: red
red: 53 of 53 component-packet tests fail first because scripts/component-packet.mjs does not exist (exit 1, module not found); the tool is deliberately not built yet
suite: component-packet | npm run test:scripts | 0/53
QA-R1 | P2 | spec, units file | units file format and arm dir naming not stated; assumed id, split, scope columns with the component: prefix stripped | scripts/tests/component-packet.test.mjs
QA-R2 | P1 | spec, missing arm and shot mismatch | "refuses, reported" is ambiguous; assumed skip, name, exit 0 for these and exit 2 with nothing written for symlink, secret and leak | scripts/tests/component-packet.test.mjs
QA-R3 | P1 | spec, tally verdicts | No difference is undefined next to Not proven; assumed N counts decisive pairs and equal wins at N>=6 is No difference | scripts/tests/component-packet.test.mjs
QA-R4 | P2 | spec, leak words | old, new, before and after will refuse ordinary prop docs, so authors must reword both arms | scripts/tests/component-packet.test.mjs
QA-R5 | P2 | spec, screenshots | PNG pixels and metadata are not scanned for version text or labels | none
QA-R6 | P2 | repo wiring | jest cannot run node:test files; test:scripts added and chained into npm test | package.json
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for scripts/component-packet.mjs (pack and tally), CP-1..CP-40
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | failed | only-tests flagged package.json (test wiring) and the untracked docs/cycles files that predate this run
tool: agent-memory | ok | searched packet pairwise blind, no matches
verdict: red
findings: 6
p0: 0
artifact: scripts/tests/component-packet.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
