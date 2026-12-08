# qa-tdd run, platform hardening (2026-11-28)

QA-R1 | P2 | src/platform/secureSession.ts safe() | item names with `_` or odd characters change key name (bb_k_my_key to bb_k_my__key), so a session saved by the previous build cannot be opened after upgrade (signed out once); spec silent | src/platform/__tests__/hardeningGaps.test.ts (it.failing)

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: verify open-P2 hardening change on the platform layer
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | checked secureSession key collision and queue, no matches
tool: Bash | ok | typecheck, strict lint, npm test 3x via qa-run3
verdict: green
findings: 1
p0: 0
artifact: src/platform/__tests__/hardeningGaps.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
