# qa-tdd 2026-12-08: review round 1 red tests (agent-native CLI)

Wrote tests/cli/review-round1.test.ts: one or more failing tests for each of UXR-R1..R8 and PS-R1..R4 (PS-R5, PS-R6 are P3 and not cheap, left out). Red: 28 failed, 2 passed (guards: a normal `dir` still works; llms.txt snippet already matches AGENT.md). No cli code changed.
Not covered: UXR-R3 live client folder (needs a real client), UXR-R7(c) the TTY hint (needs a pty), PS-R5, PS-R6.

```agentrun
date: 2026-12-08
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for review round 1 (UXR-R1..R8, PS-R1..R4)
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-guard | ok | only-tests
tool: agent-memory | ok | not run, no prior findings relevant to a fresh review round
verdict: red
findings: 0
p0: 0
artifact: tests/cli/review-round1.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
