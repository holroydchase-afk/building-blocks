# qa-tdd run, 2026-12-06: CL-1..CL-5 red

Start commit 7563347. Test file scripts/tests/lean-core-wave1.test.mjs, committed [qa:pre] 8040b86. 13 tests, 10 red, 3 green guards.

QA-R1 | P2 | docs/product/SPEC-LEAN-CORE-WAVE1.md | spec says 136 md run logs but the tree at 7563347 holds 132 (and 140 png); CL-1 floor is set to 132 | scripts/tests/lean-core-wave1.test.mjs
QA-R2 | P2 | CL-4 | gen-llms writes only llms.txt; AGENT.md is not generated, so its half of the criterion is a text check; both CL-4 tests pass before the removal (guards, not red) | scripts/tests/lean-core-wave1.test.mjs
QA-R3 | P2 | CL-2 | the two agent-memory/agent-scorecard fixture tests fail on a missing docs/runs/README.md (ENOENT), a right reason but not a pretty message | scripts/tests/lean-core-wave1.test.mjs

```agentrun
date: 2026-12-06
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for CL-1 to CL-5 (lean-core wave 1, PR A)
tool: agent-memory | ok | searched lean core docs runs png
tool: agent-guard | ok | kill qa-tdd, exit 0
tool: agent-guard | failed | only-tests tripped on the uncommitted SPEC-LEAN-CORE-WAVE1.md, not my change
tool: Bash | ok | node --test on the new file, 10 red 3 green
verdict: red
findings: 3
p0: 0
artifact: scripts/tests/lean-core-wave1.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
