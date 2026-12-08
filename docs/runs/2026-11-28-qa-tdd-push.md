## Green run (post-build, PR 2)

QA-R1 | P2 | docs/product/SPEC-SMALL-HELPERS.md SH-9 | spec silent on an empty-string projectId; test assumes it counts as none | src/platform/__tests__/push.test.ts
QA-R2 | P2 | src/platform/push.ts listenForArrivals | spec silent: a throw from addNotification*Listener propagates to the caller (register/pushStatus swallow, this does not) | none
QA-R3 | P2 | src/platform/__tests__/push.test.ts | 4 test bugs (not product): notice() default turned undefined date into 1000; SH-12 import tests pulled haptics->expo->expo-asset->expo-constants (verified from the stack); product-word self-check matched its own title; fixed test-only in the [qa:fix] commit, criteria unchanged | src/platform/__tests__/push.test.ts

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green run for SH-9..SH-12, 4 test-bug fixes, post-build tests
tool: agent-memory | ok | searched push notice date, only QA-R1 known
tool: agent-guard | ok | kill qa-tdd not tripped
tool: Bash | ok | node scripts/qa-run3.mjs jest 3x green
verdict: green
findings: 3
p0: 0
artifact: src/platform/__tests__/push.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
