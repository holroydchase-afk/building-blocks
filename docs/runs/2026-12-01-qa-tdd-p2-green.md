# qa-tdd run, 2026-12-01: component gaps P2 (Textarea, Progress, Toast), green 3x

Red first: 217 new tests failed because the three components were not exported (commit [qa:pre]). Green after the build: 223 new tests pass (217 plus 6 for UX-R1); the full suite is 4196 tests, 3 runs.

QA-R2 | P1 | Toast, Textarea | iPhone VoiceOver ignores live regions, so toast and limit words were silent; found by ux-reviewer (UX-R1); red test commit then fix, both 3x green | src/native/__tests__/toast.test.tsx

QA-R1 | P2 | textarea.test.tsx | the first red tests assumed fontScale 1, but the jest default is 2; the test was wrong, not the component. Fixed the test (mocks fontScale 1, a separate 200 percent test stays); no assertion weakened | src/native/__tests__/textarea.test.tsx

```qa
verdict: green
suite: jest | npx jest --ci | 4196/0 4196/0 4196/0
suite: typecheck | npx tsc --noEmit | 1/0 1/0 1/0
suite: lint | npx eslint . | 1/0 1/0 1/0
QA-R2 | P1 | Toast, Textarea | VoiceOver ignores live regions (UX-R1); red test then fix | src/native/__tests__/toast.test.tsx
QA-R1 | P2 | textarea.test.tsx | red tests assumed fontScale 1 (jest default is 2); test fixed, nothing weakened | src/native/__tests__/textarea.test.tsx
```

```agentrun
date: 2026-12-01
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests then green 3x for P2 Textarea, Progress, Toast (CG-4, CG-7, CG-6)
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-run3 jest 4196/0 x3; typecheck and lint 3x clean; check-private and check-agents ok
verdict: green
findings: 2
p0: 0
artifact: docs/runs/2026-12-01-qa-tdd-p2-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
