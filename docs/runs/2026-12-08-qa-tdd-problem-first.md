# qa-tdd, problem-first rule, red run (Dec 8)

QA-R1 | P2 | cli/problem-first.mjs needsProblem | heuristic only; no real-model eval transcript, long and non-English asks untested | tests/cli/problem-first.test.ts

## Update, positioning review (POS-R1..R3, P1), [qa:red PF-7]

Test change for review: PF-6 now skips SPDX-License-Identifier and Copyright header lines (the standard header names the author). Added PF-7, red for the right reason (copy not yet changed): RULE_TEXT lacks sassy, never rude, do not refuse or lecture and the "just want to explore" escape while staying under 400 chars; RETORT_EXAMPLES[0] lacks the polar bear and "I'm in"; retort 3 still says "before the horse". Each retort must still end in the exact question. PF-3 bounds unchanged. Result: 3 failed (PF-7), 20 passed. No product code changed.


## Green 3x on engineer commit 7215967

All suites green, 3 runs each, no flakes, no new findings (QA-R1 stays open, P2).

```qa
verdict: green
suite: jest | npx jest --ci | 12228/0 12228/0 12228/0
suite: scripts | npm run test:scripts | 292/0 292/0 292/0
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
suite: gen-llms | node scripts/gen-llms.mjs --check | 1/0 1/0 1/0
QA-R1 | P2 | cli/problem-first.mjs needsProblem | heuristic only; no real-model eval transcript, long and non-English asks untested | tests/cli/problem-first.test.ts
```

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
