Red tests CS2-36 (QA-R11 Stepper web focus ring, BUG-11) and CS2-27 (UX-R3 focused error Field, BUG-12) in `src/native/__tests__/statesFollowupsE.test.tsx`. 47 tests: 4 red, 43 green (guards: ios, no-error Field, 40 contrast sets). Start commit 4361b9f. No follow-up ID existed for QA-R11, so CS2-36 was the next free one after CS2-35.

Rule chosen for UX-R3: a focused error Field on web keeps its 2 wide danger edge and adds an outer 2px boxShadow in extras.focusRing; at rest no shadow.

Not covered: real browser look, phone, screen reader; Stepper current/upcoming steps (not focusable).

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for CS2-36 Stepper focus ring and CS2-27 focused error Field
tool: agent-memory | ok | checked Stepper focus and Field error past findings
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | ok | only-tests
tool: Bash | ok | ran statesFollowupsE.test.tsx once, 4 red
verdict: red
findings: 2
p0: 0
artifact: src/native/__tests__/statesFollowupsE.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
