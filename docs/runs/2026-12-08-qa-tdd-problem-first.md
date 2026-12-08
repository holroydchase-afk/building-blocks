# qa-tdd, problem-first rule, red run (Dec 8)

QA-R1 | P2 | cli/problem-first.mjs needsProblem | heuristic only; no real-model eval transcript, long and non-English asks untested | tests/cli/problem-first.test.ts

```agentrun
date: 2026-12-08
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the problem-first rule (PF-1..PF-6)
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | not run, scripts/agent-memory.mjs not needed for a new rule
tool: Bash | ok | ran jest on tests/cli/problem-first.test.ts: 19 failed, 1 passed
verdict: red
findings: 1
p0: 0
artifact: tests/cli/problem-first.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
